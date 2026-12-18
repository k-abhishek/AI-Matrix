import React, { useEffect, useRef } from 'react';
import { I18nProvider as LinguiI18nProvider } from '@lingui/react';
import {
  activateLocale,
  applyDocumentLocaleAttributes,
  detectBrowserLocale,
  hasPersistedLocale,
  i18n,
} from './index';
import { useUserStore } from '../store/userStore';

// Ensure Lingui has an initial active locale synchronously during first render / SSR / tests
if (!i18n.locale) {
  i18n.load('en-US', {});
  i18n.activate('en-US');
}

export interface I18nProviderProps {
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({ children }) => {
  const locale = useUserStore((state) => state.settings.locale);
  const setLocale = useUserStore((state) => state.setLocale);
  const initializedRef = useRef(false);

  // Detect browser preferred language on first visit if no preference is persisted
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (!hasPersistedLocale()) {
      const detected = detectBrowserLocale();
      if (detected !== locale) {
        setLocale(detected);
      }
    }
  }, [locale, setLocale]);

  useEffect(() => {
    let cancelled = false;
    applyDocumentLocaleAttributes(locale);

    activateLocale(locale).catch((err) => {
      if (!cancelled) {
        console.error('Failed to activate locale:', locale, err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [locale]);

  return <LinguiI18nProvider i18n={i18n}>{children}</LinguiI18nProvider>;
};

export default I18nProvider;
