import type { LinguiConfig } from '@lingui/conf';
import { formatter } from '@lingui/format-json';
import { CATALOG_LOCALES, SOURCE_LOCALE } from './src/i18n/locales';

const config: LinguiConfig = {
  locales: CATALOG_LOCALES,
  sourceLocale: SOURCE_LOCALE,
  fallbackLocales: {
    default: SOURCE_LOCALE,
  },
  orderBy: 'messageId',
  catalogs: [
    {
      path: '<rootDir>/src/locales/{locale}/messages',
      include: ['<rootDir>/src'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/src/test/**'],
    },
  ],
  format: formatter({
    style: 'lingui',
    origins: true,
    lineNumbers: false,
    indentation: 2,
  }),
};

export default config;
