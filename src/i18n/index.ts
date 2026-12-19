import { i18n, type Messages } from '@lingui/core';
import {
  DEFAULT_LOCALE,
  ENABLED_LOCALES,
  SOURCE_LOCALE,
  getCatalogLocale,
  getLocaleConfig,
  getLocaleDirection,
} from './locales';

type CatalogEntry = {
  translation?: string;
  message?: string;
  obsolete?: boolean;
};

type RawJsonCatalog = Record<string, CatalogEntry | string>;

const compiledCatalogModules = import.meta.glob<{ messages: Messages }>(
  '../locales/*/messages.js',
);
const jsonCatalogModules = import.meta.glob<{ default: RawJsonCatalog }>(
  '../locales/*/messages.json',
);

function normalizeJsonCatalog(raw: RawJsonCatalog): Messages {
  const messages: Messages = {};
  for (const [id, entry] of Object.entries(raw)) {
    if (typeof entry === 'string') {
      if (entry) messages[id] = entry;
      continue;
    }
    if (entry.obsolete) continue;
    const value = entry.translation || entry.message;
    if (value) {
      messages[id] = value;
    }
  }
  return messages;
}

async function importCatalogMessages(catalogLocale: string): Promise<Messages> {
  const compiledKey = `../locales/${catalogLocale}/messages.js`;
  const compiledLoader = compiledCatalogModules[compiledKey];
  if (compiledLoader) {
    try {
      const mod = await compiledLoader();
      if (mod?.messages) {
        return mod.messages;
      }
    } catch {
      // Fall back to raw JSON catalog if compiled module fails
    }
  }

  const jsonKey = `../locales/${catalogLocale}/messages.json`;
  const jsonLoader = jsonCatalogModules[jsonKey];
  if (jsonLoader) {
    const mod = await jsonLoader();
    return normalizeJsonCatalog(mod?.default ?? mod ?? {});
  }

  return {};
}

let cachedSourceMessages: Messages | null = null;

async function getSourceFallbackMessages(): Promise<Messages> {
  if (!cachedSourceMessages) {
    cachedSourceMessages = await importCatalogMessages(SOURCE_LOCALE);
  }
  return cachedSourceMessages;
}

/**
 * Detects the best matching enabled locale from the browser's language preferences.
 */
export function detectBrowserLocale(): string {
  if (typeof navigator === 'undefined') {
    return DEFAULT_LOCALE;
  }

  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];

  for (const candidate of candidates) {
    const lower = candidate.toLowerCase();
    const exact = ENABLED_LOCALES.find((l) => l.code.toLowerCase() === lower);
    if (exact) return exact.code;

    const base = lower.split('-')[0];
    const baseMatch = ENABLED_LOCALES.find(
      (l) =>
        l.code.toLowerCase().startsWith(`${base}-`) ||
        l.catalogLocale.toLowerCase() === base,
    );
    if (baseMatch) return baseMatch.code;
  }

  return DEFAULT_LOCALE;
}

/**
 * Checks whether a persisted user locale already exists in storage.
 */
export function hasPersistedLocale(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const raw = window.localStorage.getItem('matrix-user-storage');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { state?: { settings?: { locale?: string } } };
    return Boolean(parsed?.state?.settings?.locale);
  } catch {
    return false;
  }
}

/**
 * Synchronizes document lang and dir attributes for LTR/RTL support.
 */
export function applyDocumentLocaleAttributes(localeCode: string): void {
  if (typeof document === 'undefined') return;
  const config = getLocaleConfig(localeCode);
  document.documentElement.lang = config.code;
  document.documentElement.dir = getLocaleDirection(config.code);
}

/**
 * Lazy-loads the target locale catalog with English fallback and activates Lingui.
 */
export async function activateLocale(localeCode: string): Promise<string> {
  const config = getLocaleConfig(localeCode);
  const catalogLocale = getCatalogLocale(config.code);

  const sourceMessages = await getSourceFallbackMessages();
  const localeMessages =
    catalogLocale === SOURCE_LOCALE
      ? sourceMessages
      : await importCatalogMessages(catalogLocale);

  // Merge English fallback for any untranslated keys in non-source catalogs
  const mergedMessages: Messages =
    catalogLocale === SOURCE_LOCALE
      ? sourceMessages
      : { ...sourceMessages, ...localeMessages };

  i18n.load(config.code, mergedMessages);
  i18n.activate(config.code);
  applyDocumentLocaleAttributes(config.code);

  return config.code;
}

export { i18n };
export * from './locales';

// Ensure Lingui always has a default active locale even before React mounts
if (!i18n.locale) {
  i18n.load(DEFAULT_LOCALE, {});
  i18n.activate(DEFAULT_LOCALE);
}
