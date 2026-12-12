import type { NotificationEventLog as DbNotificationEventLog } from '../../../../libs/db/types';
import { query, queryOne } from '../../../../libs/db';

import { NOTIFICATION_EVENT_LOG_COLUMNS } from 'libs/db/columns';
type NotificationEventLog = DbNotificationEventLog;

async function create(params: Omit<NotificationEventLog, 'notificationEventLogId' | 'createdAt'>): Promise<NotificationEventLog | null> {
  return queryOne<DbNotificationEventLog>(
    `INSERT INTO "notificationEventLog" ("notificationId", "deliveryLogId", "userId", "userType", "eventType", "eventData", "createdAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      params.notificationId || null,
      params.deliveryLogId || null,
      params.userId || null,
      params.userType || null,
      params.eventType,
      params.eventData
        ? JSON.stringify(params.eventData)
        : (params as Record<string, unknown>).payload
          ? JSON.stringify((params as Record<string, unknown>).payload)
          : null,
      new Date(),
    ],
  );
}

async function findUnprocessed(limit = 100): Promise<NotificationEventLog[]> {
  return (
    (await query<DbNotificationEventLog[]>(
      `SELECT ${NOTIFICATION_EVENT_LOG_COLUMNS} FROM "notificationEventLog" ORDER BY "createdAt" ASC LIMIT $1`,
      [limit],
    )) || []
  );
}

async function markProcessed(notificationEventLogId: string): Promise<void> {
  await query(`UPDATE "notificationEventLog" SET "eventType" = $1 WHERE "notificationEventLogId" = $2`, [
    'processed',
    notificationEventLogId,
  ]);
}

export default { create, findUnprocessed, markProcessed };
