/**
 * Consolidated Token Repository
 *
 * Merges: identityRefreshTokenRepo, identityTokenBlacklistRepo
 * Implements: TokenRepository domain port
 */

import { query, queryOne } from '../../../../libs/db';
import { epochSentinelToken, recordRevokedAccessToken, recordTokensRevokedBefore, sha256Token } from '../../../../libs/tokenBlacklist';
import { IdentityRefreshTokens, IdentityTokenBlacklist } from '../../../../libs/db/types';
import { TokenRepository, RefreshTokenInfo, TokenBlacklistInfo } from '../../domain/repositories/TokenRepository';
import { FailedToCreateRefreshTokenError, FailedToCreateBlacklistEntryError } from '../../domain/errors/IdentityErrors';
import type {
  IdentityRefreshTokens as DbIdentityRefreshTokens,
  IdentityTokenBlacklist as DbIdentityTokenBlacklist,
} from '../../../../libs/db/types';

import { IDENTITY_REFRESH_TOKENS_COLUMNS, IDENTITY_TOKEN_BLACKLIST_COLUMNS } from 'libs/db/columns';
export class TokenRepositoryImpl implements TokenRepository {
  // ==========================================================================
  // Refresh Tokens
  // ==========================================================================

  async createRefreshToken(params: {
    token: string;
    userType: string;
    userId: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  }): Promise<RefreshTokenInfo> {
    const now = new Date();
    const record = await queryOne<DbIdentityRefreshTokens>(
      `INSERT INTO "identityRefreshTokens" (
        "token", "userType", "userId", "isRevoked", "expiresAt", "createdAt", "updatedAt", "userAgent", "ipAddress"
      ) VALUES ($1, $2, $3, false, $4, $5, $5, $6, $7)
      RETURNING *`,
      [
        sha256Token(params.token),
        params.userType,
        params.userId,
        params.expiresAt,
        now,
        params.userAgent ?? null,
        params.ipAddress ?? null,
      ],
    );

    if (!record) {
      throw new FailedToCreateRefreshTokenError();
    }

    return this.mapToRefreshTokenInfo(record);
  }

  async findRefreshToken(token: string): Promise<RefreshTokenInfo | null> {
    const record = await queryOne<DbIdentityRefreshTokens>(
      `SELECT ${IDENTITY_REFRESH_TOKENS_COLUMNS} FROM "identityRefreshTokens" WHERE "token" IN ($1, $3) AND "isRevoked" = false AND "expiresAt" > $2`,
      [token, new Date(), sha256Token(token)],
    );

    return record ? this.mapToRefreshTokenInfo(record) : null;
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await queryOne<{ authRefreshTokenId: string }>(
      `UPDATE "identityRefreshTokens"
       SET "isRevoked" = true, "updatedAt" = $1
       WHERE "token" IN ($2, $3) AND "isRevoked" = false
       RETURNING "authRefreshTokenId"`,
      [new Date(), token, sha256Token(token)],
    );
  }

  async revokeAllForUser(userId: string): Promise<number> {
    return this.revokeAllForUserWithType(userId);
  }

  async revokeAllForUserWithType(userId: string, userType?: string): Promise<number> {
    let whereClause = `WHERE "userId" = $2 AND "isRevoked" = false`;
    const params: unknown[] = [new Date(), userId];
    if (userType) {
      whereClause += ` AND "userType" = $3`;
      params.push(userType);
    }

    await queryOne<{ rowCount: number }>(
      `UPDATE "identityRefreshTokens"
       SET "isRevoked" = true, "updatedAt" = $1
       ${whereClause}
       RETURNING "authRefreshTokenId"`,
      params,
    );

    let countQuery = `SELECT "authRefreshTokenId" FROM "identityRefreshTokens" WHERE "userId" = $1 AND "isRevoked" = true`;
    const countParams: unknown[] = [userId];
    if (userType) {
      countQuery += ` AND "userType" = $2`;
      countParams.push(userType);
    }

    const tokens = await query<DbIdentityRefreshTokens[]>(countQuery, countParams);

    // Access-token epoch: every token issued before now is revoked, even ones
    // this replica never saw. Sentinel rows keep the epoch durable for the
    // non-distributed PG fallback; the cache write makes it hot-path cheap.
    const epoch = new Date();
    for (const type of userType ? [userType] : ['customer', 'organization', 'admin']) {
      await queryOne<{ authTokenBlacklistId: string }>(
        `INSERT INTO "identityTokenBlacklist" (
          "token", "userType", "userId", "expiresAt", "invalidatedAt", "reason", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, 'revoke_all', $6, $6)
        RETURNING "authTokenBlacklistId"`,
        [epochSentinelToken(type, userId), type, userId, new Date(epoch.getTime() + 7 * 86400000), epoch, epoch],
      );
      recordTokensRevokedBefore(type, userId, epoch.getTime());
    }

    return tokens ? tokens.length : 0;
  }

  // ==========================================================================
  // Token Blacklist
  // ==========================================================================

  async blacklistToken(params: {
    token: string;
    userId: string;
    userType: string;
    reason?: string;
    expiresAt?: Date;
  }): Promise<TokenBlacklistInfo> {
    const now = new Date();
    const expiresAt = params.expiresAt || new Date(Date.now() + 86400000);

    const record = await queryOne<DbIdentityTokenBlacklist>(
      `INSERT INTO "identityTokenBlacklist" (
        "token", "userType", "userId", "expiresAt", "invalidatedAt", "reason", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [sha256Token(params.token), params.userType, params.userId, expiresAt, now, params.reason ?? 'logout', now, now],
    );

    if (!record) {
      throw new FailedToCreateBlacklistEntryError();
    }

    // Mirror the revocation into the jti cache so the authenticated hot path
    // can check revocation without a Postgres query (PERF-01).
    recordRevokedAccessToken(params.token);

    return this.mapToBlacklistInfo(record);
  }

  async isBlacklisted(token: string): Promise<boolean> {
    const result = await queryOne<DbIdentityTokenBlacklist>(
      `SELECT ${IDENTITY_TOKEN_BLACKLIST_COLUMNS} FROM "identityTokenBlacklist" WHERE "token" IN ($1, $3) AND "expiresAt" > $2`,
      [token, new Date(), sha256Token(token)],
    );

    return !!result;
  }

  async cleanExpiredBlacklist(): Promise<number> {
    const result = await query<DbIdentityTokenBlacklist[]>(
      `DELETE FROM "identityTokenBlacklist"
       WHERE "expiresAt" < $1
       RETURNING "authTokenBlacklistId"`,
      [new Date()],
    );

    return result ? result.length : 0;
  }

  // ==========================================================================
  // Extended methods (used by controllers directly)
  // ==========================================================================

  async findRefreshTokensForUser(userId: string, userType: string): Promise<IdentityRefreshTokens[]> {
    return (
      (await query<DbIdentityRefreshTokens[]>(
        `SELECT ${IDENTITY_REFRESH_TOKENS_COLUMNS} FROM "identityRefreshTokens" WHERE "userId" = $1 AND "userType" = $2
         ORDER BY "createdAt" DESC`,
        [userId, userType],
      )) || []
    );
  }

  async markRefreshTokenUsed(token: string, usedAt: Date = new Date()): Promise<boolean> {
    const result = await queryOne<{ authRefreshTokenId: string }>(
      `UPDATE "identityRefreshTokens"
       SET "lastUsedAt" = $1, "updatedAt" = $1
       WHERE "token" IN ($2, $3) AND "isRevoked" = false
       RETURNING "authRefreshTokenId"`,
      [usedAt, token, sha256Token(token)],
    );

    return !!result;
  }

  async cleanupExpiredRefreshTokens(now: Date = new Date()): Promise<number> {
    const result = await query<DbIdentityRefreshTokens[]>(
      `DELETE FROM "identityRefreshTokens"
       WHERE "expiresAt" < $1
       RETURNING "authRefreshTokenId"`,
      [now],
    );

    return result ? result.length : 0;
  }

  async findBlacklistForUser(userId: string, userType: string): Promise<IdentityTokenBlacklist[]> {
    return (
      (await query<DbIdentityTokenBlacklist[]>(
        `SELECT ${IDENTITY_TOKEN_BLACKLIST_COLUMNS} FROM "identityTokenBlacklist" WHERE "userId" = $1 AND "userType" = $2
         ORDER BY "invalidatedAt" DESC`,
        [userId, userType],
      )) || []
    );
  }

  // ==========================================================================
  // Mappers
  // ==========================================================================

  private mapToRefreshTokenInfo(record: IdentityRefreshTokens): RefreshTokenInfo {
    return {
      token: record.token,
      userType: record.userType,
      userId: record.userId,
      isRevoked: record.isRevoked,
      expiresAt: record.expiresAt,
      userAgent: record.userAgent ?? null,
      ipAddress: record.ipAddress ?? null,
    };
  }

  private mapToBlacklistInfo(record: IdentityTokenBlacklist): TokenBlacklistInfo {
    return {
      token: record.token,
      userId: record.userId,
      userType: record.userType,
      reason: record.reason ?? undefined,
      expiresAt: record.expiresAt,
    };
  }
}

export default new TokenRepositoryImpl();
