/**
 * Shared request-input validation (READ-01 / PERF-03).
 *
 * Zod is the schema engine — declare a schema per endpoint payload and call
 * `parseBody`/`parseQuery` at controller boundaries. `parsePagination` is the
 * global limit/offset clamp every list endpoint must use.
 */

import { z } from 'zod';
import { jsonResponse } from '../apiResponse';
import type { HttpNext, HttpRequest, HttpResponse } from '../http';

export { z };

/** Global pagination bounds (PERF-03): `limit` is always clamped to [1, 100]. */
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

const makePaginationSchema = (defaultLimit: number) =>
  z.object({
    limit: z.coerce.number().int().min(1).max(MAX_LIMIT).catch(defaultLimit).default(defaultLimit),
    offset: z.coerce.number().int().min(0).catch(0).default(0),
  });

export interface Pagination {
  limit: number;
  offset: number;
}

/**
 * Normalize `limit`/`offset` from query params or GraphQL args.
 * Non-numeric, negative, or over-max values fall back to bounds instead of
 * letting `limit=1000000` dump a table into memory. `defaultLimit` preserves
 * each endpoint's existing fallback (default 20).
 */
export const parsePagination = (input: { limit?: unknown; offset?: unknown }, defaultLimit: number = DEFAULT_LIMIT): Pagination =>
  makePaginationSchema(defaultLimit).parse({ limit: input?.limit, offset: input?.offset });

/**
 * Parse a request body/query against a schema. Returns the typed value on
 * success, or null + collected issue messages on failure — callers decide the
 * HTTP mapping (400 response, GraphQL error, etc).
 */
export const safeValidate = <T>(schema: z.ZodType<T>, data: unknown): { value?: T; issues?: string[] } => {
  const result = schema.safeParse(data);
  if (result.success) return { value: result.data };
  return { issues: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`) };
};

export interface RequestSchemas {
  body?: z.ZodType<unknown>;
  query?: z.ZodType<unknown>;
  params?: z.ZodType<unknown>;
}

/**
 * Express middleware: validate `req.body` / `req.query` / `req.params` against
 * the given schemas. On success the parsed (coerced, defaulted) values replace
 * the raw request parts, so downstream handlers see typed input. On failure a
 * 400 `{ success: false, message, issues }` envelope is returned — matching
 * the controller error style — with one `path: message` entry per issue.
 */
export const validateRequest = (schemas: RequestSchemas) => {
  return function validate(req: HttpRequest, res: HttpResponse, next: HttpNext): void {
    const parts = [
      ['body', schemas.body, req.body],
      ['query', schemas.query, req.query],
      ['params', schemas.params, req.params],
    ] as const;

    for (const [name, schema, data] of parts) {
      if (!schema) continue;
      const { value, issues } = safeValidate(schema, data);
      if (issues) {
        jsonResponse(res, 400, {
          success: false,
          message: `Invalid request ${name}`,
          issues,
        });
        return;
      }
      if (name === 'body') req.body = value;
      else if (name === 'query') Object.defineProperty(req, 'query', { value, configurable: true, enumerable: true, writable: true });
      else req.params = value as typeof req.params;
    }

    next();
  };
};
