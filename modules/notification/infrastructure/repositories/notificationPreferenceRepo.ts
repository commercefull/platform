import type { NotificationPreference as DbNotificationPreference } from '../../../../libs/db/types';
import { query, queryOne } from '../../../../libs/db';

import type {
  NotificationPreference,
  NotificationPreferenceUpsertParams,
} from '../../domain/repositories/NotificationPreferenceRepository';
import { NOTIFICATION_PREFERENCE_COLUMNS } from 'libs/db/columns';
export type { NotificationPreference } from '../../domain/repositories/NotificationPreferenceRepository';

function mapToPreference(row: DbNotificationPreference): NotificationPreference {
  return {
    ...row,
    channelPreferences: (row.channelPreferences ?? {}) as Record<string, boolean>,
    schedulePreferences: (row.schedulePreferences as Record<string, unknown> | null) ?? null,
    metadata: (row.metadata as Record<string, unknown> | null) ?? null,
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
  };
}

async function findByUser(userId: string, userType: string): Promise<NotificationPreference[]> {
  const rows = await query<DbNotificationPreference[]>(
    `SELECT ${NOTIFICATION_PREFERENCE_COLUMNS} FROM "notificationPreference" WHERE "userId" = $1 AND "userType" = $2 ORDER BY "updatedAt" DESC`,
    [userId, userType],
  );
  return (rows || []).map(mapToPreference);
}

async function findById(notificationPreferenceId: string): Promise<NotificationPreference | null> {
  const row = await queryOne<DbNotificationPreference>(
    `SELECT ${NOTIFICATION_PREFERENCE_COLUMNS} FROM "notificationPreference" WHERE "notificationPreferenceId" = $1`,
    [notificationPreferenceId],
  );
  return row ? mapToPreference(row) : null;
}

async function findByUserAndType(userId: string, userType: string, type: string): Promise<NotificationPreference | null> {
  const row = await queryOne<DbNotificationPreference>(
    `SELECT ${NOTIFICATION_PREFERENCE_COLUMNS} FROM "notificationPreference" WHERE "userId" = $1 AND "userType" = $2 AND "type" = $3`,
    [userId, userType, type],
  );
  return row ? mapToPreference(row) : null;
}

async function findAll(): Promise<NotificationPreference[]> {
  return (
    (await query<DbNotificationPreference[]>(
      `SELECT ${NOTIFICATION_PREFERENCE_COLUMNS} FROM "notificationPreference" ORDER BY "updatedAt" DESC`,
    )) || []
  ).map(mapToPreference);
}

async function upsert(params: NotificationPreferenceUpsertParams): Promise<NotificationPreference | null> {
  const now = new Date().toISOString();
  const row = await queryOne<DbNotificationPreference>(
    `INSERT INTO "notificationPreference" ("userId", "userType", "type", "channelPreferences", "isEnabled", "schedulePreferences", "metadata", "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT ("userId", "userType", "type") DO UPDATE SET
       "channelPreferences" = EXCLUDED."channelPreferences",
       "isEnabled" = EXCLUDED."isEnabled",
       "schedulePreferences" = EXCLUDED."schedulePreferences",
       "metadata" = EXCLUDED."metadata",
       "updatedAt" = EXCLUDED."updatedAt"
     RETURNING *`,
    [
      params.userId,
      params.userType,
      params.type,
      JSON.stringify(params.channelPreferences || {}),
      params.isEnabled,
      params.schedulePreferences ? JSON.stringify(params.schedulePreferences) : null,
      params.metadata ? JSON.stringify(params.metadata) : null,
      now,
    ],
  );
  return row ? mapToPreference(row) : null;
}

async function update(
  notificationPreferenceId: string,
  params: Partial<Omit<NotificationPreference, 'notificationPreferenceId' | 'userId' | 'userType' | 'type' | 'updatedAt'>>,
): Promise<NotificationPreference | null> {
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (params.channelPreferences !== undefined) {
    setClauses.push(`"channelPreferences" = $${idx++}`);
    values.push(JSON.stringify(params.channelPreferences));
  }
  if (params.isEnabled !== undefined) {
    setClauses.push(`"isEnabled" = $${idx++}`);
    values.push(params.isEnabled);
  }
  if (params.schedulePreferences !== undefined) {
    setClauses.push(`"schedulePreferences" = $${idx++}`);
    values.push(params.schedulePreferences ? JSON.stringify(params.schedulePreferences) : null);
  }
  if (params.metadata !== undefined) {
    setClauses.push(`"metadata" = $${idx++}`);
    values.push(params.metadata ? JSON.stringify(params.metadata) : null);
  }

  if (setClauses.length === 0) {
    return findById(notificationPreferenceId);
  }

  setClauses.push(`"updatedAt" = $${idx++}`);
  values.push(new Date().toISOString());
  values.push(notificationPreferenceId);

  const row = await queryOne<DbNotificationPreference>(
    `UPDATE "notificationPreference" SET ${setClauses.join(', ')} WHERE "notificationPreferenceId" = $${idx} RETURNING *`,
    values,
  );
  return row ? mapToPreference(row) : null;
}

async function deleteById(notificationPreferenceId: string): Promise<boolean> {
  const result = await queryOne<{ notificationPreferenceId: string }>(
    `DELETE FROM "notificationPreference" WHERE "notificationPreferenceId" = $1 RETURNING "notificationPreferenceId"`,
    [notificationPreferenceId],
  );
  return !!result;
}

async function deleteByUser(userId: string): Promise<void> {
  await query(`DELETE FROM "notificationPreference" WHERE "userId" = $1`, [userId]);
}

async function bulkUpsert(
  userId: string,
  userType: string,
  updates: Array<{
    type: string;
    channelPreferences?: Record<string, boolean>;
    isEnabled?: boolean;
    schedulePreferences?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }>,
): Promise<{ updated: number; created: number }> {
  let updated = 0;
  let created = 0;

  for (const u of updates) {
    const existing = await findByUserAndType(userId, userType, u.type);
    const result = await upsert({
      userId,
      userType,
      type: u.type,
      channelPreferences: u.channelPreferences || {},
      isEnabled: u.isEnabled ?? true,
      schedulePreferences: u.schedulePreferences || null,
      metadata: u.metadata || null,
    });
    if (result) {
      if (existing) updated++;
      else created++;
    }
  }

  return { updated, created };
}

export default {
  findByUser,
  findById,
  findByUserAndType,
  findAll,
  upsert,
  update,
  deleteById,
  deleteByUser,
  bulkUpsert,
};
