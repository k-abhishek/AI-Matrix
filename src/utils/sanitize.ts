import DOMPurify from 'dompurify';

/**
 * Sanitizes plain-text user input by stripping all HTML tags and attributes.
 */
export function sanitizeInput(value: string): string {
  if (typeof value !== 'string') return '';
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  }).trim();
}

/**
 * Sanitizes HTML markup to prevent XSS while preserving safe formatting tags.
 */
export function sanitizeHtml(html: string): string {
  if (typeof html !== 'string') return '';
  return DOMPurify.sanitize(html);
}

/**
 * Recursively sanitizes all string values inside a plain object or array.
 */
export function sanitizeRecord<T>(input: T): T {
  if (typeof input === 'string') {
    return sanitizeInput(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeRecord(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      result[key] = sanitizeRecord(value);
    }
    return result as T;
  }
  return input;
}
