import type { HttpHandler } from './http';

export interface HppOptions {
  /** Parameter names allowed to carry array values. */
  whitelist?: string[];
}

function dedupe(source: Record<string, unknown> | undefined, whitelist: Set<string>): void {
  if (!source || typeof source !== 'object') {
    return;
  }
  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value) && !whitelist.has(key)) {
      source[key] = value[value.length - 1];
    }
  }
}

/**
 * HTTP Parameter Pollution protection — collapses repeated query and
 * urlencoded-body parameters to their last value unless the parameter is
 * whitelisted.
 *
 * The body is only normalized for `application/x-www-form-urlencoded`
 * payloads, where repeated keys genuinely produce arrays. JSON bodies are
 * left untouched: duplicate keys already collapse to the last value during
 * `JSON.parse`, and deduping would corrupt legitimate array fields.
 *
 * Mutates `req.query`/`req.body` in place so it works with Express 5's
 * getter-based `req.query`.
 */
export function hpp(options: HppOptions = {}): HttpHandler {
  const whitelist = new Set(options.whitelist ?? []);
  return (req, _res, next) => {
    dedupe(req.query as Record<string, unknown>, whitelist);
    const contentType = req.headers?.['content-type'];
    if (typeof contentType === 'string' && contentType.includes('application/x-www-form-urlencoded')) {
      dedupe(req.body as Record<string, unknown> | undefined, whitelist);
    }
    next();
  };
}
