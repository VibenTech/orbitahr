/**
 * Email template HTML handling shared by the template routes and the master seed.
 *
 * Template markup is admin-authored, so it is constrained to an allowlist of tags,
 * attributes and inline styles that email clients render and that cannot run code.
 * `sanitizeEmailHtml` is idempotent: sanitizing already-sanitized HTML returns it unchanged,
 * so templates survive repeated saves in the editor.
 */

const ENTITY_DECODE: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

const decodeBasicEntities = (value: string) => value.replace(/&(amp|lt|gt|quot|#39);/g, (_match, entity: string) => ENTITY_DECODE[entity]!);

const ALLOWED_TAGS = new Set(['a', 'b', 'blockquote', 'br', 'caption', 'div', 'em', 'h1', 'h2', 'h3', 'hr', 'i', 'img', 'li', 'ol', 'p', 'span', 'strong', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul']);
const VOID_TAGS = new Set(['br', 'hr', 'img']);
const ALLOWED_ATTRIBUTES = new Set(['href', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan', 'align', 'valign', 'target', 'rel', 'role', 'cellpadding', 'cellspacing', 'border']);
const ALLOWED_STYLE = /^(color|background-color|font-family|font-size|font-weight|font-style|line-height|letter-spacing|text-align|text-decoration|text-transform|vertical-align|white-space|word-break|padding(-top|-right|-bottom|-left)?|margin(-top|-right|-bottom|-left)?|border(-top|-right|-bottom|-left)?|border-radius|border-collapse|width|max-width|min-width|height|display)\s*:\s*[-#(),.%\w\s]+$/i;
const PLACEHOLDER = /^\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}$/;
const SAFE_URL = /^(https:\/\/|mailto:|\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/)/i; // http only for local development
const VARIABLE = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

/** Keep email markup intentionally constrained, including styles, to avoid scriptable content. */
export function sanitizeEmailHtml(input: string): string {
  let html = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|video|audio|svg|math)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|video|audio|svg|math)\b[^>]*\/?>/gi, '');
  html = html.replace(/<\/?([a-z0-9-]+)\b([^>]*)>/gi, (whole, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (whole.startsWith('</')) return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    const attrs: string[] = [];
    for (const match of rawAttrs.matchAll(/([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const name = String(match[1]).toLowerCase();
      const value = decodeBasicEntities(String(match[2] ?? match[3] ?? match[4] ?? '')).trim();
      if (name.startsWith('on') || name === 'srcdoc') continue;
      if (name === 'style') {
        const safeStyles = value.split(';').map((item) => item.trim()).filter((item) => ALLOWED_STYLE.test(item) && !/url\s*\(|expression|javascript/i.test(item));
        if (safeStyles.length) attrs.push(`style="${escapeHtml(safeStyles.join('; '))}"`);
        continue;
      }
      if (!ALLOWED_ATTRIBUTES.has(name)) continue;
      // Links and images must be https, mailto or site-relative. A link may also be exactly
      // one {{variable}}; the URL it expands to is checked again after rendering.
      if ((name === 'href' || name === 'src') && !SAFE_URL.test(value) && !PLACEHOLDER.test(value)) continue;
      attrs.push(`${name}="${escapeHtml(value)}"`);
    }
    if (tag === 'a' && attrs.some((attr) => attr.startsWith('target=')) && !attrs.some((attr) => attr.startsWith('rel='))) attrs.push('rel="noopener noreferrer"');
    return `<${tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}${VOID_TAGS.has(tag) ? ' /' : ''}>`;
  });
  return html;
}

/** Substitute variables into HTML, escaping every value. */
export function renderVariables(value: string, variables: Record<string, string>): string {
  return value.replace(VARIABLE, (_match, key: string) => escapeHtml(variables[key] ?? ''));
}

/** Substitute variables into plain text (subject, preview text, text body). */
export function renderPlainVariables(value: string, variables: Record<string, string>): string {
  return value.replace(VARIABLE, (_match, key: string) => variables[key] ?? '');
}

/**
 * Render a stored template body for sending. The second sanitize pass drops any link whose
 * {{variable}} expanded to something other than an https/mailto URL (e.g. `javascript:`).
 */
export function renderTemplateHtml(htmlBody: string, variables: Record<string, string>): string {
  return sanitizeEmailHtml(renderVariables(sanitizeEmailHtml(htmlBody), variables));
}

/** Every {{variable}} referenced by the given strings. */
export function referencedVariables(...fields: string[]): string[] {
  const keys = new Set<string>();
  for (const field of fields) for (const [, key] of field.matchAll(VARIABLE)) keys.add(key!);
  return [...keys];
}
