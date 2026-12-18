import { i18n } from '@lingui/core';
import { DEFAULT_LOCALE } from './locales';

function resolveActiveLocale(locale?: string): string {
  return locale || i18n.locale || DEFAULT_LOCALE;
}

/**
 * Formats a date/timestamp using the active locale (or an explicit locale).
 */
export function formatDate(
  value: Date | number | string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
  locale?: string,
): string {
  const targetLocale = resolveActiveLocale(locale);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  try {
    return new Intl.DateTimeFormat(targetLocale, options).format(date);
  } catch {
    return date.toLocaleString(DEFAULT_LOCALE, options);
  }
}

/**
 * Formats a numeric value using the active locale (or an explicit locale).
 */
export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  locale?: string,
): string {
  const targetLocale = resolveActiveLocale(locale);
  try {
    return new Intl.NumberFormat(targetLocale, options).format(value);
  } catch {
    return new Intl.NumberFormat(DEFAULT_LOCALE, options).format(value);
  }
}

/**
 * Formats a monetary value in the given currency using the active locale.
 */
export function formatCurrency(
  value: number,
  currency = 'USD',
  options?: Omit<Intl.NumberFormatOptions, 'style' | 'currency'>,
  locale?: string,
): string {
  return formatNumber(
    value,
    {
      style: 'currency',
      currency,
      ...options,
    },
    locale,
  );
}
