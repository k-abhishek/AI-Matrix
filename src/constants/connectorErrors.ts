import { i18n } from '../i18n';

/**
 * Connector error-code → user-friendly message map.
 * Used by the Connect modal and the OAuth return handler.
 * All messages are static strings – never inserted raw from the URL.
 */
export const CONNECTOR_ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR:
    'The information you entered is invalid. Please check each field and try again.',
  INVALID_CREDENTIALS:
    'Authentication failed. Please verify your credentials.',
  BASE_URL_BLOCKED:
    'The base URL provided points to a restricted or private address.',
  BASE_URL_UNREACHABLE:
    'Could not resolve or connect to the provided base URL.',
  OAUTH_NOT_CONFIGURED:
    'OAuth is not configured on the backend. Please use an API Token.',
  DISCOVERY_FAILED:
    'The connection was saved but tool discovery failed. Try syncing tools from the Connections tab.',
  ACCESS_DENIED:
    'Access was denied. Please grant the requested permissions to connect.',
  OAUTH_EXCHANGE_FAILED:
    'Could not complete OAuth token exchange. Please try again.',
  SESSION_EXPIRED:
    'Your OAuth session expired. Please try connecting again.',
  UNKNOWN:
    'An unexpected error occurred. Please try again or contact support.',
};

export type ConnectorErrorCode = keyof typeof CONNECTOR_ERROR_MESSAGES;

/**
 * Returns a localized friendly message for a backend error code.
 * Always returns a safe static string – never echoes raw URL params.
 */
export function getFriendlyErrorMessage(code?: string | null): string {
  switch (code) {
    case 'VALIDATION_ERROR':
      return i18n._({
        id: 'connectors.error.validation',
        message:
          'The information you entered is invalid. Please check each field and try again.',
      });
    case 'INVALID_CREDENTIALS':
      return i18n._({
        id: 'connectors.error.invalidCredentials',
        message: 'Authentication failed. Please verify your credentials.',
      });
    case 'BASE_URL_BLOCKED':
      return i18n._({
        id: 'connectors.error.baseUrlBlocked',
        message:
          'The base URL provided points to a restricted or private address.',
      });
    case 'BASE_URL_UNREACHABLE':
      return i18n._({
        id: 'connectors.error.baseUrlUnreachable',
        message: 'Could not resolve or connect to the provided base URL.',
      });
    case 'OAUTH_NOT_CONFIGURED':
      return i18n._({
        id: 'connectors.error.oauthNotConfigured',
        message:
          'OAuth is not configured on the backend. Please use an API Token.',
      });
    case 'DISCOVERY_FAILED':
      return i18n._({
        id: 'connectors.error.discoveryFailed',
        message:
          'The connection was saved but tool discovery failed. Try syncing tools from the Connections tab.',
      });
    case 'ACCESS_DENIED':
      return i18n._({
        id: 'connectors.error.accessDenied',
        message:
          'Access was denied. Please grant the requested permissions to connect.',
      });
    case 'OAUTH_EXCHANGE_FAILED':
      return i18n._({
        id: 'connectors.error.oauthExchangeFailed',
        message: 'Could not complete OAuth token exchange. Please try again.',
      });
    case 'SESSION_EXPIRED':
      return i18n._({
        id: 'connectors.error.sessionExpired',
        message: 'Your OAuth session expired. Please try connecting again.',
      });
    default:
      return i18n._({
        id: 'connectors.error.unknown',
        message:
          'An unexpected error occurred. Please try again or contact support.',
      });
  }
}

/** Tab identifiers used in the URL ?tab= param */
export type ConnectorTab = 'connectors' | 'connections';
export const DEFAULT_TAB: ConnectorTab = 'connectors';
