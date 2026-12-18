export type LocaleDirection = 'ltr' | 'rtl';

export type LocaleSupportTier =
  | 'complete'
  | 'incomplete'
  | 'pending_review'
  | 'outdated'
  | 'disabled';

export interface LocaleConfig {
  /** BCP-47 locale tag used by Intl APIs and user preference storage (e.g. 'en-US'). */
  code: string;
  /** Catalog directory name under src/locales/ (e.g. 'en' or 'hi-IN'). */
  catalogLocale: string;
  /** Human-readable label shown in language selectors. */
  label: string;
  /** Native language name. */
  nativeName: string;
  /** Short region badge. */
  region: string;
  /** Text direction for documentElement.dir. */
  dir: LocaleDirection;
  /** Whether this is the source language. */
  isSource?: boolean;
  /**
   * Whether incomplete translations are allowed in CI (e.g. in-development locales).
   * Source locale ('en') always requires 100% valid source messages.
   */
  allowIncompleteInCI: boolean;
  /** Whether this locale is enabled in the UI selector. */
  enabled: boolean;
}

export const SOURCE_LOCALE = 'en';
export const DEFAULT_LOCALE = 'en-US';

export const SUPPORTED_LOCALES: LocaleConfig[] = [
  {
    code: 'en-US',
    catalogLocale: 'en',
    label: 'English (United States)',
    nativeName: 'English',
    region: 'US',
    dir: 'ltr',
    isSource: true,
    allowIncompleteInCI: false,
    enabled: true,
  },
  {
    code: 'en-GB',
    catalogLocale: 'en',
    label: 'English (United Kingdom)',
    nativeName: 'English (UK)',
    region: 'UK',
    dir: 'ltr',
    allowIncompleteInCI: false,
    enabled: true,
  },
  {
    code: 'hi-IN',
    catalogLocale: 'hi-IN',
    label: 'हिन्दी (भारत) — Hindi',
    nativeName: 'हिन्दी',
    region: 'IN',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'es-ES',
    catalogLocale: 'es-ES',
    label: 'Español (España) — Spanish',
    nativeName: 'Español',
    region: 'ES',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'fr-FR',
    catalogLocale: 'fr-FR',
    label: 'Français (France) — French',
    nativeName: 'Français',
    region: 'FR',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'de-DE',
    catalogLocale: 'de-DE',
    label: 'Deutsch (Deutschland) — German',
    nativeName: 'Deutsch',
    region: 'DE',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'ja-JP',
    catalogLocale: 'ja-JP',
    label: '日本語 (日本) — Japanese',
    nativeName: '日本語',
    region: 'JP',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'zh-CN',
    catalogLocale: 'zh-CN',
    label: '简体中文 (中国) — Chinese',
    nativeName: '简体中文',
    region: 'CN',
    dir: 'ltr',
    allowIncompleteInCI: true,
    enabled: true,
  },
  {
    code: 'ar-SA',
    catalogLocale: 'ar-SA',
    label: 'العربية (السعودية) — Arabic',
    nativeName: 'العربية',
    region: 'SA',
    dir: 'rtl',
    allowIncompleteInCI: true,
    enabled: true,
  },
];

export const ENABLED_LOCALES: LocaleConfig[] = SUPPORTED_LOCALES.filter(
  (locale) => locale.enabled,
);

/** Unique catalog locale codes used on disk (e.g. ['en', 'hi-IN', ...]). */
export const CATALOG_LOCALES: string[] = Array.from(
  new Set(SUPPORTED_LOCALES.filter((l) => l.enabled).map((l) => l.catalogLocale)),
);

export function getLocaleConfig(localeCode?: string | null): LocaleConfig {
  if (!localeCode) {
    return SUPPORTED_LOCALES[0];
  }
  const exact = SUPPORTED_LOCALES.find(
    (l) => l.code.toLowerCase() === localeCode.toLowerCase(),
  );
  if (exact) return exact;

  const baseLang = localeCode.split('-')[0]?.toLowerCase();
  const byBase = SUPPORTED_LOCALES.find(
    (l) =>
      l.code.toLowerCase().startsWith(`${baseLang}-`) ||
      l.catalogLocale.toLowerCase() === baseLang,
  );
  return byBase ?? SUPPORTED_LOCALES[0];
}

export function getLocaleDirection(localeCode?: string | null): LocaleDirection {
  return getLocaleConfig(localeCode).dir;
}

export function getCatalogLocale(localeCode?: string | null): string {
  return getLocaleConfig(localeCode).catalogLocale;
}
