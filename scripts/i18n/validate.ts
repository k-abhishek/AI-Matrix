import { pathToFileURL } from 'node:url';
import {
  CATALOG_LOCALES,
  SOURCE_LOCALE,
  SUPPORTED_LOCALES,
  extractFromSource,
  extractPlaceholders,
  hashMessage,
  readCatalogFile,
} from './lib';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  locale: string;
  id?: string;
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  issues: ValidationIssue[];
}

export function validateCatalogs(): ValidationReport {
  const issues: ValidationIssue[] = [];
  const extraction = extractFromSource();

  // 1. Duplicate / conflicting source IDs
  for (const conflict of extraction.conflicts) {
    issues.push({
      severity: 'error',
      locale: SOURCE_LOCALE,
      id: conflict.id,
      message: `Duplicate ID "${conflict.id}" has conflicting source messages: ${conflict.messages
        .map((m) => `"${m.message}" (${m.origin})`)
        .join(' vs ')}`,
    });
  }

  // 2. Check every configured catalog locale
  for (const catalogLocale of CATALOG_LOCALES) {
    const localeConfig = SUPPORTED_LOCALES.find((l) => l.catalogLocale === catalogLocale);
    const allowIncomplete = localeConfig?.allowIncompleteInCI ?? true;
    const isSource = catalogLocale === SOURCE_LOCALE;

    const readRes = readCatalogFile(catalogLocale);
    if (!readRes.exists) {
      issues.push({
        severity: 'error',
        locale: catalogLocale,
        message: `Missing catalog file src/locales/${catalogLocale}/messages.json. Run "npm run i18n:sync".`,
      });
      continue;
    }

    if (readRes.hasGitConflict || !readRes.validJson) {
      issues.push({
        severity: 'error',
        locale: catalogLocale,
        message: readRes.error ?? `Invalid catalog for ${catalogLocale}.`,
      });
      continue;
    }

    const catalog = readRes.catalog;

    // Verify all extracted source messages exist in catalog and match sourceHash
    for (const [id, extracted] of extraction.messages.entries()) {
      const entry = catalog[id];
      if (!entry) {
        issues.push({
          severity: 'error',
          locale: catalogLocale,
          id,
          message: `Unsynchronized catalog: missing key "${id}". Run "npm run i18n:sync".`,
        });
        continue;
      }

      if (entry.obsolete) {
        issues.push({
          severity: 'error',
          locale: catalogLocale,
          id,
          message: `Unsynchronized catalog: active key "${id}" is still marked obsolete. Run "npm run i18n:sync".`,
        });
      }

      const expectedHash = hashMessage(extracted.message);
      const actualHash = entry.extra?.sourceHash ?? hashMessage(entry.message ?? '');
      if (actualHash !== expectedHash || entry.message !== extracted.message) {
        issues.push({
          severity: 'error',
          locale: catalogLocale,
          id,
          message: `Unsynchronized catalog: source message changed for "${id}". Run "npm run i18n:sync".`,
        });
      }

      if (isSource && (!entry.translation || entry.translation.trim().length === 0)) {
        issues.push({
          severity: 'error',
          locale: catalogLocale,
          id,
          message: `Missing required source translation for "${id}" in "${SOURCE_LOCALE}".`,
        });
      }

      if (!isSource && (!entry.translation || entry.translation.trim().length === 0)) {
        issues.push({
          severity: allowIncomplete ? 'warning' : 'error',
          locale: catalogLocale,
          id,
          message: `Missing translation for "${id}" in "${catalogLocale}".`,
        });
      }

      // Interpolation placeholder consistency
      if (entry.translation && entry.translation.trim().length > 0) {
        const expectedVars = extractPlaceholders(extracted.message);
        const actualVars = extractPlaceholders(entry.translation);
        if (JSON.stringify(expectedVars) !== JSON.stringify(actualVars)) {
          issues.push({
            severity: 'error',
            locale: catalogLocale,
            id,
            message: `Inconsistent interpolation variables for "${id}" in "${catalogLocale}": expected [${expectedVars.join(
              ', ',
            )}], found [${actualVars.join(', ')}].`,
          });
        }
      }
    }

    // Check for keys in catalog that are not in source and not marked obsolete
    for (const [id, entry] of Object.entries(catalog)) {
      if (!extraction.messages.has(id) && !entry.obsolete) {
        issues.push({
          severity: 'error',
          locale: catalogLocale,
          id,
          message: `Unsynchronized catalog: removed key "${id}" is not marked obsolete. Run "npm run i18n:sync".`,
        });
      }
    }
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  return {
    valid: !hasErrors,
    issues,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = validateCatalogs();
  const errors = report.issues.filter((i) => i.severity === 'error');
  const warnings = report.issues.filter((i) => i.severity === 'warning');

  for (const w of warnings) {
    console.warn(`[WARN] [${w.locale}] ${w.message}`);
  }
  for (const e of errors) {
    console.error(`[ERROR] [${e.locale}] ${e.message}`);
  }

  console.log(
    `Validation finished: ${errors.length} error(s), ${warnings.length} warning(s).`,
  );
  if (!report.valid) {
    process.exit(1);
  }
}
