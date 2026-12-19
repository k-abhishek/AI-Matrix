import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  CATALOG_LOCALES,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  type LocaleConfig,
} from '../../src/i18n/locales';

export const ROOT_DIR = path.resolve(process.cwd());
export const LOCALES_DIR = path.join(ROOT_DIR, 'src', 'locales');
export const DOCS_DIR = path.join(ROOT_DIR, 'docs');

export type EntryStatus =
  | 'translated'
  | 'untranslated'
  | 'pending_review'
  | 'outdated'
  | 'obsolete';

export interface CatalogEntry {
  translation: string;
  message: string;
  origin?: Array<[string] | [string, number]>;
  obsolete?: boolean;
  extra?: {
    sourceHash: string;
    status: EntryStatus;
  };
}

export type CatalogMap = Record<string, CatalogEntry>;

export interface ExtractedMessage {
  id: string;
  message: string;
  origins: string[];
}

export interface DuplicateConflict {
  id: string;
  messages: Array<{ message: string; origin: string }>;
}

export interface ExtractionResult {
  messages: Map<string, ExtractedMessage>;
  conflicts: DuplicateConflict[];
  rawIdsWithoutSemanticKey: Array<{ id: string; origin: string }>;
}

export function hashMessage(message: string): string {
  return crypto.createHash('sha256').update(message, 'utf8').digest('hex').slice(0, 12);
}

export function sortRecordDeterministically<T>(record: Record<string, T>): Record<string, T> {
  const sorted: Record<string, T> = {};
  const keys = Object.keys(record).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const key of keys) {
    sorted[key] = record[key];
  }
  return sorted;
}

export function atomicWriteFileSync(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.tmp-${process.pid}-${Date.now()}`);
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function getCatalogPath(catalogLocale: string): string {
  return path.join(LOCALES_DIR, catalogLocale, 'messages.json');
}

export function hasConflictMarkers(rawContent: string): boolean {
  return /^(<{7}|={7}|>{7})/m.test(rawContent);
}

export function readCatalogFile(catalogLocale: string): {
  exists: boolean;
  validJson: boolean;
  hasGitConflict: boolean;
  catalog: CatalogMap;
  error?: string;
} {
  const filePath = getCatalogPath(catalogLocale);
  if (!fs.existsSync(filePath)) {
    return {
      exists: false,
      validJson: true,
      hasGitConflict: false,
      catalog: {},
    };
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  if (hasConflictMarkers(raw)) {
    return {
      exists: true,
      validJson: false,
      hasGitConflict: true,
      catalog: {},
      error: `Git conflict markers detected in ${path.relative(ROOT_DIR, filePath)}`,
    };
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        exists: true,
        validJson: false,
        hasGitConflict: false,
        catalog: {},
        error: `Catalog ${path.relative(ROOT_DIR, filePath)} must be a JSON object`,
      };
    }
    return {
      exists: true,
      validJson: true,
      hasGitConflict: false,
      catalog: parsed as CatalogMap,
    };
  } catch (err) {
    return {
      exists: true,
      validJson: false,
      hasGitConflict: false,
      catalog: {},
      error: `Invalid JSON in ${path.relative(ROOT_DIR, filePath)}: ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

export function writeCatalogFile(catalogLocale: string, catalog: CatalogMap): void {
  const filePath = getCatalogPath(catalogLocale);
  const sorted = sortRecordDeterministically(catalog);
  atomicWriteFileSync(filePath, `${JSON.stringify(sorted, null, 2)}\n`);
}

/**
 * Extracts ICU/Lingui variable placeholders (e.g. {name}, {count, plural, ...}, <0>...</0>)
 */
export function extractPlaceholders(text: string): string[] {
  const vars = new Set<string>();
  // Match simple {var} and ICU {var, type, ...}
  const braceRegex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:,[^}]*)?\}/g;
  let match: RegExpExecArray | null;
  while ((match = braceRegex.exec(text)) !== null) {
    vars.add(match[1]);
  }
  // Match Lingui rich-text tags like <0>, </0>
  const tagRegex = /<\/?(\d+)>/g;
  while ((match = tagRegex.exec(text)) !== null) {
    vars.add(`<${match[1]}>`);
  }
  return Array.from(vars).sort();
}

export function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'locales' ||
        entry.name === 'test'
      ) {
        continue;
      }
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Runs Lingui CLI extraction to a temporary/en catalog or parses Lingui macro calls
 * directly from TS/TSX source files to detect duplicate IDs and conflicting source messages.
 */
export function extractFromSource(): ExtractionResult {
  const srcDir = path.join(ROOT_DIR, 'src');
  const files = collectSourceFiles(srcDir);

  const messages = new Map<string, ExtractedMessage>();
  const conflictMap = new Map<string, Array<{ message: string; origin: string }>>();
  const rawIdsWithoutSemanticKey: Array<{ id: string; origin: string }> = [];

  const record = (id: string, message: string, relFile: string) => {
    const normalizedMsg = message.replace(/\s+/g, ' ').trim();
    if (!id.includes('.')) {
      rawIdsWithoutSemanticKey.push({ id, origin: relFile });
    }

    const existing = messages.get(id);
    if (existing) {
      if (existing.message !== normalizedMsg) {
        const list = conflictMap.get(id) ?? [{ message: existing.message, origin: existing.origins[0] }];
        list.push({ message: normalizedMsg, origin: relFile });
        conflictMap.set(id, list);
      } else if (!existing.origins.includes(relFile)) {
        existing.origins.push(relFile);
      }
      return;
    }

    messages.set(id, {
      id,
      message: normalizedMsg,
      origins: [relFile],
    });
  };

  // Match <Trans id="...">...</Trans>
  const transRegex = /<Trans\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/Trans>/g;
  // Match t({ id: "...", message: "..." }) or msg({ id: "...", message: "..." })
  const tObjRegex =
    /\b(?:t|msg|defineMessage|_)\s*\(\s*\{[\s\S]*?\bid\s*:\s*["']([^"']+)["'][\s\S]*?\bmessage\s*:\s*(["'`])([\s\S]*?)\2[\s\S]*?\}\s*\)/g;
  // Match plural(count, { ... }) or <Plural id="..." ... />
  const pluralJsxRegex = /<Plural\b[^>]*\bid=["']([^"']+)["'][^>]*\bother=["']([^"']+)["'][^>]*\/?>/g;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const relFile = path.relative(ROOT_DIR, file).replace(/\\/g, '/');

    let match: RegExpExecArray | null;
    while ((match = transRegex.exec(content)) !== null) {
      const id = match[1].trim();
      // Strip JSX expression braces around variables e.g. {name} stays {name}
      const rawBody = match[2].replace(/\s+/g, ' ').trim();
      if (id && rawBody) {
        record(id, rawBody, relFile);
      }
    }

    while ((match = tObjRegex.exec(content)) !== null) {
      const id = match[1].trim();
      const msgText = match[3].replace(/\$\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, '{$1}').trim();
      if (id && msgText) {
        record(id, msgText, relFile);
      }
    }

    while ((match = pluralJsxRegex.exec(content)) !== null) {
      const id = match[1].trim();
      const otherText = match[2].trim();
      if (id && otherText) {
        record(id, otherText, relFile);
      }
    }
  }

  const conflicts: DuplicateConflict[] = [];
  for (const [id, list] of conflictMap.entries()) {
    conflicts.push({ id, messages: list });
  }

  return { messages, conflicts, rawIdsWithoutSemanticKey };
}

export function getFeatureFromId(id: string): string {
  const dotIdx = id.indexOf('.');
  return dotIdx > 0 ? id.slice(0, dotIdx) : 'general';
}

export function getGitInfo(): {
  commitSha: string;
  shortSha: string;
  changedFiles: string[];
  commitSubject: string;
} {
  const safeExec = (cmd: string): string => {
    try {
      return execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return '';
    }
  };

  const commitSha = safeExec('git rev-parse HEAD') || 'unknown';
  const shortSha = commitSha !== 'unknown' ? commitSha.slice(0, 7) : 'unknown';
  const commitSubject = safeExec('git log -1 --pretty=%s') || 'N/A';

  const diffOut = safeExec('git diff --name-only HEAD~1..HEAD');
  const statusOut = safeExec('git status --porcelain');

  const changedSet = new Set<string>();
  if (diffOut) {
    for (const line of diffOut.split(/\r?\n/)) {
      if (line.trim()) changedSet.add(line.trim());
    }
  }
  if (statusOut) {
    for (const line of statusOut.split(/\r?\n/)) {
      const file = line.slice(3).trim();
      if (file) changedSet.add(file);
    }
  }

  return {
    commitSha,
    shortSha,
    changedFiles: Array.from(changedSet).sort(),
    commitSubject,
  };
}

export { CATALOG_LOCALES, SOURCE_LOCALE, SUPPORTED_LOCALES, type LocaleConfig };
