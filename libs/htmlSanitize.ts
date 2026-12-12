/**
 * Minimal HTML-context sanitizers for EJS templates. These do NOT replace
 * output encoding (`<%= %>`) — they handle the few places where templates
 * intentionally emit markup (theme head tags, inline CSS, body attributes)
 * so admin-authored values cannot break out of their context.
 */

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape a string for HTML text/attribute contexts. */
export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, c => HTML_ENTITIES[c]);

/**
 * Neutralize `</style` breakouts before embedding admin-authored CSS inside
 * a `<style>` element. `<style>` is a raw-text element: the parser scans for
 * a literal `</style` (any case, any trailing attrs) and ignores entities —
 * so replacing the sequence with `&lt;/style` leaves harmless inert text
 * while keeping the rest of the CSS intact (including `content:"</p>"`).
 */
export const sanitizeInlineCss = (css: string): string => css.replace(/<\/style/gi, '&lt;/style');

const SAFE_VOID_HEAD_TAG = /^<\s*(meta|link)\b[^<>]*\/?\s*>$/i;
const SAFE_TITLE_HEAD_TAG = /^<\s*title\s*>[^<>]*<\s*\/\s*title\s*>$/i;
const DANGEROUS_HEAD_CONTENT = /\bon\w*\s*=|\bhttp-equiv\s*=|(?:javascript|vbscript|data)\s*:|&#/i;

/**
 * Allowlist for theme `customHeadTags`: only single self-contained metadata
 * tags may be emitted raw into `<head>` — `meta`, `link` (fonts/preconnect),
 * or `title`. Multi-tag payloads, `<base>` (relative URL hijacking),
 * `http-equiv` (meta-refresh / CSP override), event handlers, entity-encoded
 * payloads, and dangerous URL schemes are rejected.
 */
export const isSafeHeadTag = (tag: string): boolean => {
  const trimmed = tag.trim();
  if (!SAFE_VOID_HEAD_TAG.test(trimmed) && !SAFE_TITLE_HEAD_TAG.test(trimmed)) return false;
  return !DANGEROUS_HEAD_CONTENT.test(trimmed);
};

/**
 * Body attributes from theme overrides are emitted as `name="value"` into
 * the `<body>` tag. Restrict names to identifier chars and reject `on*`
 * event handlers so a stored value cannot inject extra attributes.
 */
export const isSafeBodyAttributeName = (name: string): boolean => /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(name) && !/^on/i.test(name);
