import { pathToFileURL } from 'node:url';
import {
  CATALOG_LOCALES,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  extractPlaceholders,
  readCatalogFile,
  writeCatalogFile,
  type CatalogMap,
} from './lib';

interface TranslationItem {
  id: string;
  message: string;
}

interface TranslateStats {
  locale: string;
  translated: number;
  skipped: number;
  failed: number;
}

function buildPrompt(targetLanguage: string, localeCode: string, items: TranslationItem[]): string {
  return [
    `You are a professional software localization engineer.`,
    `Translate the following UI strings from English into ${targetLanguage} (${localeCode}).`,
    `Rules:`,
    `1. Return ONLY a valid JSON object mapping each "id" to its translated string.`,
    `2. Preserve all ICU/Lingui placeholders verbatim (e.g. {localeLabel}, {count}, <0>...</0>). Do NOT translate variable names inside braces.`,
    `3. Keep translations concise, natural, and idiomatic for a modern AI workspace web application.`,
    ``,
    `Input JSON:`,
    JSON.stringify(items, null, 2),
  ].join('\n');
}

function parseJsonResponse(rawText: string): Record<string, string> {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Model response was not a JSON object');
  }
  return parsed as Record<string, string>;
}

async function translateBatchWithGemini(
  apiKey: string,
  targetLanguage: string,
  localeCode: string,
  items: TranslationItem[],
): Promise<Record<string, string>> {
  const model = process.env.GEMINI_TRANSLATE_MODEL || 'gemini-3.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(targetLanguage, localeCode, items) }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API returned empty response');
  }
  return parseJsonResponse(text);
}

async function translateBatchWithOpenAI(
  apiKey: string,
  targetLanguage: string,
  localeCode: string,
  items: TranslationItem[],
): Promise<Record<string, string>> {
  const model = process.env.OPENAI_TRANSLATE_MODEL || 'gpt-4o-mini';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are a precise software localization JSON translator.' },
        { role: 'user', content: buildPrompt(targetLanguage, localeCode, items) },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('OpenAI API returned empty response');
  }
  return parseJsonResponse(text);
}

async function translateBatch(
  targetLanguage: string,
  localeCode: string,
  items: TranslationItem[],
): Promise<Record<string, string>> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return translateBatchWithGemini(geminiKey, targetLanguage, localeCode, items);
  }
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return translateBatchWithOpenAI(openaiKey, targetLanguage, localeCode, items);
  }
  throw new Error('NO_API_KEY');
}

export async function runAutoTranslate(): Promise<TranslateStats[]> {
  const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim());
  if (!hasKey) {
    console.log(
      '[i18n:translate] Neither GEMINI_API_KEY nor OPENAI_API_KEY is set. Skipping automatic translation.',
    );
    return [];
  }

  const stats: TranslateStats[] = [];

  for (const catalogLocale of CATALOG_LOCALES) {
    if (catalogLocale === SOURCE_LOCALE) continue;

    const localeConfig = SUPPORTED_LOCALES.find((l) => l.catalogLocale === catalogLocale);
    const targetLanguage = localeConfig?.nativeName || localeConfig?.label || catalogLocale;

    const readRes = readCatalogFile(catalogLocale);
    if (!readRes.exists || !readRes.validJson || readRes.hasGitConflict) {
      throw new Error(readRes.error ?? `Cannot read catalog for ${catalogLocale}`);
    }

    const catalog: CatalogMap = { ...readRes.catalog };
    const pendingItems: TranslationItem[] = [];

    for (const [id, entry] of Object.entries(catalog)) {
      if (entry.obsolete) continue;
      const status = entry.extra?.status;
      const isMissing = !entry.translation || entry.translation.trim().length === 0;
      if (isMissing || status === 'untranslated' || status === 'outdated') {
        pendingItems.push({ id, message: entry.message });
      }
    }

    const stat: TranslateStats = {
      locale: catalogLocale,
      translated: 0,
      skipped: Object.keys(catalog).length - pendingItems.length,
      failed: 0,
    };

    if (pendingItems.length === 0) {
      stats.push(stat);
      continue;
    }

    // Batch in chunks of 40 to keep prompts reliable
    const BATCH_SIZE = 40;
    for (let i = 0; i < pendingItems.length; i += BATCH_SIZE) {
      const batch = pendingItems.slice(i, i + BATCH_SIZE);
      const translations = await translateBatch(targetLanguage, catalogLocale, batch);

      for (const item of batch) {
        const candidate = translations[item.id];
        if (!candidate || typeof candidate !== 'string' || candidate.trim().length === 0) {
          stat.failed += 1;
          continue;
        }

        // Verify interpolation placeholders match source message before accepting
        const expectedVars = extractPlaceholders(item.message);
        const actualVars = extractPlaceholders(candidate);
        if (JSON.stringify(expectedVars) !== JSON.stringify(actualVars)) {
          console.warn(
            `[i18n:translate] Rejected translation for "${item.id}" in ${catalogLocale}: placeholder mismatch`,
          );
          stat.failed += 1;
          continue;
        }

        const prev = catalog[item.id];
        catalog[item.id] = {
          ...prev,
          translation: candidate.trim(),
          extra: {
            sourceHash: prev.extra?.sourceHash ?? '',
            status: 'translated',
          },
        };
        stat.translated += 1;
      }
    }

    writeCatalogFile(catalogLocale, catalog);
    stats.push(stat);
  }

  return stats;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runAutoTranslate()
    .then((results) => {
      for (const r of results) {
        console.log(
          `[${r.locale}] translated=${r.translated} skipped=${r.skipped} failed=${r.failed}`,
        );
      }
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
