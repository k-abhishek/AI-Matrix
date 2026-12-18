import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Trans } from '@lingui/react/macro';
import { I18nProvider } from '../i18n/I18nProvider';
import { activateLocale, detectBrowserLocale, i18n } from '../i18n';
import { formatCurrency, formatDate, formatNumber } from '../i18n/format';
import { extractPlaceholders, hasConflictMarkers, hashMessage, sortRecordDeterministically } from '../../scripts/i18n/lib';

describe('i18n runtime & utilities', () => {
  beforeEach(async () => {
    await activateLocale('en-US');
  });

  it('activates English and switches to RTL direction for ar-SA', async () => {
    expect(document.documentElement.lang).toBe('en-US');
    expect(document.documentElement.dir).toBe('ltr');

    await activateLocale('ar-SA');
    expect(document.documentElement.lang).toBe('ar-SA');
    expect(document.documentElement.dir).toBe('rtl');
    expect(i18n.locale).toBe('ar-SA');
  });

  it('falls back to English messages when non-source catalog lacks a key', async () => {
    await activateLocale('fr-FR');

    render(
      <I18nProvider>
        <Trans id="nav.home">Home</Trans>
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
    });
  });

  it('detects browser preferred language from navigator.languages', () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'languages');
    Object.defineProperty(window.navigator, 'languages', {
      configurable: true,
      value: ['fr-CA', 'en-US'],
    });

    expect(detectBrowserLocale()).toBe('fr-FR');

    if (original) {
      Object.defineProperty(window.navigator, 'languages', original);
    }
  });

  it('formats dates, numbers, and currencies according to locale', () => {
    const dateStr = formatDate(new Date(2026, 0, 15, 10, 30), { dateStyle: 'medium' }, 'en-US');
    expect(dateStr).toContain('2026');

    const numStr = formatNumber(12345.67, undefined, 'en-US');
    expect(numStr).toBe('12,345.67');

    const curStr = formatCurrency(99.5, 'USD', undefined, 'en-US');
    expect(curStr).toContain('99.50');
  });
});

describe('i18n catalog sync & conflict helpers', () => {
  it('sorts keys deterministically', () => {
    const sorted = sortRecordDeterministically({ z: 1, a: 2, m: 3 });
    expect(Object.keys(sorted)).toEqual(['a', 'm', 'z']);
  });

  it('hashes source messages consistently for change detection', () => {
    const h1 = hashMessage('Welcome to dashboard');
    const h2 = hashMessage('Welcome to dashboard!');
    expect(h1).not.toBe(h2);
  });

  it('extracts ICU/Lingui interpolation placeholders accurately', () => {
    expect(extractPlaceholders('Hello {name}, you have {count} items')).toEqual([
      'count',
      'name',
    ]);
    expect(extractPlaceholders('Click <0>here</0>')).toEqual(['<0>']);
  });

  it('detects Git merge conflict markers in catalog files', () => {
    const conflicted = '{\n<<<<<<< HEAD\n"a": {}\n=======\n"b": {}\n>>>>>>> branch\n}';
    expect(hasConflictMarkers(conflicted)).toBe(true);
    expect(hasConflictMarkers('{"a": {}}')).toBe(false);
  });
});
