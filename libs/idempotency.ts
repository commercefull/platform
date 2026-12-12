/**
 * Generic Idempotency-Key middleware (staff review §7.2).
 *
 * Semantics (mirrors the ACP-scoped middleware in agentic-checkout):
 * - no `Idempotency-Key` header        → pass through (opt-in per client)
 * - key seen, same payload             → replay stored response verbatim
 * - key seen, different payload        → 422
 * - key seen, still in flight          → 409
 * - new key                            → claim (scope, key), run handler,
 *                                        capture + persist the response
 *
 * Scope is `${scope}:${principal}` — the principal is the authenticated org or
 * user id when present, so a key can never collide or replay across tenants.
 */

import { createHash } from 'crypto';
import type { HttpRequest, HttpResponse, HttpNext } from './http';
import { query, queryOne } from './db';
import { setHeader, jsonResponse } from './apiResponse';
import { logger } from './logger';

const TTL_MS = 24 * 60 * 60 * 1000; // 24h
// Sweep expired rows lazily on ~1% of claims — keeps the table bounded without
// a dedicated cron. The expiresAt index keeps both paths cheap.
const CLEANUP_PROBABILITY = 0.01;

interface IdempotencyRow {
  idempotencyKeyId: string;
  scope: string;
  key: string;
  requestHash: string;
  state: string;
  responseStatus: number | null;
  responseBody: unknown;
  expiresAt: Date;
}

function requestHash(req: HttpRequest): string {
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body ?? {});
  return createHash('sha256').update(`${req.method} ${req.path} ${rawBody}`).digest('hex');
}

function principalOf(req: HttpRequest): string {
  const user = (req as HttpRequest & { user?: { organizationId?: string; userId?: string; id?: string; type?: string } }).user;
  return user?.organizationId ?? user?.userId ?? user?.id ?? 'anonymous';
}

async function claim(scope: string, key: string, hash: string, req: HttpRequest): Promise<IdempotencyRow | null> {
  const expiresAt = new Date(Date.now() + TTL_MS);
  return queryOne<IdempotencyRow>(
    `INSERT INTO "idempotencyKey" ("scope", "key", "requestHash", "method", "path", "state", "expiresAt")
     VALUES ($1, $2, $3, $4, $5, 'in_flight', $6)
     ON CONFLICT ("scope", "key") DO NOTHING
     RETURNING *`,
    [scope, key, hash, req.method, req.path, expiresAt],
  );
}

async function findRow(scope: string, key: string): Promise<IdempotencyRow | null> {
  const row = await queryOne<IdempotencyRow>(
    `SELECT "idempotencyKeyId", "scope", "key", "requestHash", "state", "responseStatus", "responseBody", "expiresAt" FROM "idempotencyKey" WHERE "scope" = $1 AND "key" = $2`,
    [scope, key],
  );
  if (row && new Date(row.expiresAt).getTime() <= Date.now()) {
    await query(`DELETE FROM "idempotencyKey" WHERE "idempotencyKeyId" = $1`, [row.idempotencyKeyId]);
    return null;
  }
  return row;
}

function persistResponse(id: string, status: number, body: unknown): void {
  query(`UPDATE "idempotencyKey" SET "state" = 'completed', "responseStatus" = $2, "responseBody" = $3 WHERE "idempotencyKeyId" = $1`, [
    id,
    status,
    JSON.stringify(body ?? null),
  ]).catch(err => logger.error('Failed to persist idempotency record', { error: err }));
}

function maybeSweepExpired(scope: string): void {
  if (Math.random() < CLEANUP_PROBABILITY) {
    query(`DELETE FROM "idempotencyKey" WHERE "scope" = $1 AND "expiresAt" <= now()`, [scope]).catch(err =>
      logger.error('Idempotency sweep failed', { error: err }),
    );
  }
}

function releaseClaim(id: string): void {
  query(`DELETE FROM "idempotencyKey" WHERE "idempotencyKeyId" = $1 AND "state" = 'in_flight'`, [id]).catch(err =>
    logger.error('Failed to release idempotency claim', { error: err }),
  );
}

function attachClaimCapture(res: HttpResponse, row: IdempotencyRow, key: string, scoped: string): void {
  let finalized = false;
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    finalized = true;
    // Never cache 5xx errors — release the claim so the client can safely retry.
    if (res.statusCode >= 500) {
      releaseClaim(row.idempotencyKeyId);
    } else {
      persistResponse(row.idempotencyKeyId, res.statusCode, body);
    }
    return originalJson(body);
  }) as typeof res.json;

  // Release the claim if the handler finishes without calling res.json (e.g.
  // 204 No Content, plain-text response, or aborted stream) so the key does
  // not remain stuck in_flight (409) for 24h.
  if (typeof (res as unknown as { on?: (ev: string, cb: () => void) => void }).on === 'function') {
    (res as unknown as { on: (ev: string, cb: () => void) => void }).on('finish', () => {
      if (!finalized) releaseClaim(row.idempotencyKeyId);
    });
  }

  setHeader(res, 'Idempotency-Key', key);
  maybeSweepExpired(scoped);
}

async function claimOrFind(
  scoped: string,
  key: string,
  hash: string,
  req: HttpRequest,
): Promise<{ claimed: IdempotencyRow | null; row: IdempotencyRow | null }> {
  let claimed = await claim(scoped, key, hash, req);
  let row = claimed ?? (await findRow(scoped, key));

  // If an expired row was just evicted by findRow(), retry claim once so
  // clients reusing an expired key succeed immediately instead of 409.
  if (!claimed && !row) {
    claimed = await claim(scoped, key, hash, req);
    row = claimed ?? (await findRow(scoped, key));
  }
  return { claimed, row };
}

function replayExisting(res: HttpResponse, key: string, hash: string, row: IdempotencyRow | null): void {
  if (!row || row.state === 'in_flight') {
    jsonResponse(res, 409, { success: false, message: 'Request with this Idempotency-Key is in progress' });
    return;
  }
  if (row.requestHash !== hash) {
    jsonResponse(res, 422, { success: false, message: 'Idempotency-Key already used with a different payload' });
    return;
  }
  setHeader(res, 'Idempotent-Replayed', 'true');
  setHeader(res, 'Idempotency-Key', key);
  jsonResponse(res, row.responseStatus ?? 200, row.responseBody ?? {});
}

export function idempotencyMiddleware(scope: string) {
  return async function idempotency(req: HttpRequest, res: HttpResponse, next: HttpNext): Promise<void> {
    try {
      const key = req.headers['idempotency-key'];
      if (!key || typeof key !== 'string') {
        next();
        return;
      }
      if (key.length > 255) {
        jsonResponse(res, 422, { success: false, message: 'Idempotency-Key exceeds 255 characters' });
        return;
      }

      const scoped = `${scope}:${principalOf(req)}`;
      const hash = requestHash(req);
      const { claimed, row } = await claimOrFind(scoped, key, hash, req);

      if (claimed && row) {
        attachClaimCapture(res, row, key, scoped);
        next();
        return;
      }

      replayExisting(res, key, hash, row);
    } catch (err) {
      // Fail open: idempotency is a safety net, not a hard dependency — a DB
      // blip must not take mutating endpoints down.
      logger.error('Idempotency middleware failed', { error: err, scope });
      next();
    }
  };
}
