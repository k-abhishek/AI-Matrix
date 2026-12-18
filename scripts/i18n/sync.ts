import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CATALOG_LOCALES,
  ROOT_DIR,
  SOURCE_LOCALE,
  extractFromSource,
  hashMessage,
  readCatalogFile,
  writeCatalogFile,
  type CatalogEntry,
  type CatalogMap,
} from './lib';

export interface SyncLocaleSummary {
  locale: string;
  added: number;
  updatedSource: number;
  markedOutdated: number;
  markedObsolete: number;
  restored: number;
  preserved: number;
}

export function syncCatalogs(): SyncLocaleSummary[] {
  const extraction = extractFromSource();

  if (extraction.conflicts.length > 0) {
    for (const conflict of extraction.conflicts) {
      console.error(`Conflict for ID "${conflict.id}":`);
      for (const item of conflict.messages) {
        console.error(`  - "${item.message}" in ${item.origin}`);
      }
    }
    throw new Error('Cannot sync catalogs while duplicate ID conflicts exist.');
  }

  const summaries: SyncLocaleSummary[] = [];

  for (const catalogLocale of CATALOG_LOCALES) {
    const readResult = readCatalogFile(catalogLocale);
    if (readResult.hasGitConflict || !readResult.validJson) {
      throw new Error(readResult.error ?? `Failed to read catalog for ${catalogLocale}`);
    }

    const existing = readResult.catalog;
    const next: CatalogMap = {};
    const isSource = catalogLocale === SOURCE_LOCALE;

    const summary: SyncLocaleSummary = {
      locale: catalogLocale,
      added: 0,
      updatedSource: 0,
      markedOutdated: 0,
      markedObsolete: 0,
      restored: 0,
      preserved: 0,
    };

    // 1. Process all active extracted messages
    for (const [id, extracted] of extraction.messages.entries()) {
      const sourceHash = hashMessage(extracted.message);
      const origins = extracted.origins.map((o) => [o] as [string]);
      const prev = existing[id];

      if (!prev) {
        summary.added += 1;
        next[id] = {
          translation: isSource ? extracted.message : '',
          message: extracted.message,
          origin: origins,
          obsolete: false,
          extra: {
            sourceHash,
            status: isSource ? 'translated' : 'untranslated',
          },
        };
        continue;
      }

      const prevHash = prev.extra?.sourceHash ?? hashMessage(prev.message || extracted.message);
      const sourceChanged = prevHash !== sourceHash;
      const wasObsolete = Boolean(prev.obsolete);
      if (wasObsolete) summary.restored += 1;

      if (isSource) {
        if (sourceChanged) summary.updatedSource += 1;
        else summary.preserved += 1;

        next[id] = {
          translation: extracted.message,
          message: extracted.message,
          origin: origins,
          obsolete: false,
          extra: {
            sourceHash,
            status: 'translated',
          },
        };
        continue;
      }

      // Non-source locale: NEVER overwrite existing translation
      const hasTranslation = Boolean(prev.translation && prev.translation.trim().length > 0);
      let nextStatus = prev.extra?.status ?? (hasTranslation ? 'translated' : 'untranslated');
      if (nextStatus === 'obsolete') {
        nextStatus = hasTranslation ? 'translated' : 'untranslated';
      }

      if (sourceChanged) {
        summary.updatedSource += 1;
        if (hasTranslation) {
          nextStatus = 'outdated';
          summary.markedOutdated += 1;
        } else {
          nextStatus = 'untranslated';
        }
      } else {
        summary.preserved += 1;
      }

      next[id] = {
        translation: prev.translation ?? '',
        message: extracted.message,
        origin: origins,
        obsolete: false,
        extra: {
          sourceHash,
          status: nextStatus,
        },
      };
    }

    // 2. Preserve removed messages as obsolete instead of deleting them
    for (const [id, prev] of Object.entries(existing)) {
      if (next[id]) continue;
      summary.markedObsolete += 1;
      const entry: CatalogEntry = {
        translation: prev.translation ?? '',
        message: prev.message ?? '',
        origin: prev.origin,
        obsolete: true,
        extra: {
          sourceHash: prev.extra?.sourceHash ?? hashMessage(prev.message ?? ''),
          status: 'obsolete',
        },
      };
      next[id] = entry;
    }

    writeCatalogFile(catalogLocale, next);
    summaries.push(summary);
  }

  return summaries;
}

function startWatchMode(): void {
  const srcDir = path.join(ROOT_DIR, 'src');
  console.log(`Watching ${srcDir} for i18n message changes... (Ctrl+C to stop)`);

  // Run initial sync
  syncCatalogs();

  let timer: NodeJS.Timeout | null = null;
  fs.watch(srcDir, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;
    const normalized = filename.replace(/\\/g, '/');
    if (
      normalized.startsWith('locales/') ||
      normalized.startsWith('test/') ||
      !/\.(ts|tsx)$/.test(normalized)
    ) {
      return;
    }

    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const results = syncCatalogs();
        const totalAdded = results.reduce((acc, r) => acc + r.added, 0);
        const totalOutdated = results.reduce((acc, r) => acc + r.markedOutdated, 0);
        console.log(
          `[i18n:watch] Synced ${results.length} catalog(s) (${totalAdded} added, ${totalOutdated} outdated) after ${normalized}`,
        );
      } catch (err) {
        console.error('[i18n:watch] Sync failed:', err instanceof Error ? err.message : String(err));
      }
    }, 350);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.includes('--watch')) {
      startWatchMode();
    } else {
      const summaries = syncCatalogs();
      for (const s of summaries) {
        console.log(
          `[${s.locale}] added=${s.added} updatedSource=${s.updatedSource} outdated=${s.markedOutdated} obsolete=${s.markedObsolete} preserved=${s.preserved}`,
        );
      }
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
