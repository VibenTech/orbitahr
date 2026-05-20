/**
 * Escape HTML entities in user-supplied free text before persistence (stored XSS mitigation).
 * Matches behaviour used in `email-templates/helpers.ts`.
 */
export function escapeFreeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Safe for express-validator: leaves non-strings unchanged. */
export function escapeFreeTextOptional(value: unknown): unknown {
  if (value == null || typeof value !== 'string') return value;
  return escapeFreeText(value);
}
