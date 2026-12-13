import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreateNotificationDeliveryLogError } from '../../domain/errors/NotificationErrors';
import type { NotificationDeliveryLog as DbNotificationDeliveryLog } from '../../../../libs/db/types';

type NotificationChannel = 'email' | 'sms' | 'in_app' | 'push';
type NotificationType = 'orderStatus' | 'promotion' | 'accountAlert';
type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'bounced' | 'blocked';
type UserType = 'customer' | 'organization' | 'admin';

import type {
  NotificationDeliveryLog,
  NotificationDeliveryLogCreateParams,
  NotificationDeliveryLogUpdateParams,
} from '../../domain/repositories/NotificationDeliveryLogRepository';
import { NOTIFICATION_DELIVERY_LOG_COLUMNS } from 'libs/db/columns';
export type {} from '../../domain/repositories/NotificationDeliveryLogRepository';

const toDate = (d: Date | string | null | undefined): Date | undefined => (d == null ? undefined : d instanceof Date ? d : new Date(d));

function mapToDeliveryLog(row: DbNotificationDeliveryLog): NotificationDeliveryLog {
  return {
    notificationDeliveryLogId: row.notificationDeliveryLogId,
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt),
    notificationId: row.notificationId ?? undefined,
    userId: row.userId,
    userType: row.userType as UserType,
    type: row.type as NotificationType,
    channel: row.channel as NotificationChannel,
    recipient: row.recipient,
    status: row.status as DeliveryStatus,
    statusDetails: row.statusDetails ?? undefined,
    sentAt: toDate(row.sentAt),
    deliveredAt: toDate(row.deliveredAt),
    failedAt: toDate(row.failedAt),
    failureReason: row.failureReason ?? undefined,
    provider: row.provider ?? undefined,
    providerMessageId: row.providerMessageId ?? undefined,
    providerResponse: (row.providerResponse as Record<string, unknown> | null) ?? undefined,
    retryCount: row.retryCount ?? 0,
  };
}

class NotificationDeliveryLogRepo {
  /**
   * Find delivery log by ID
   */
  async findById(notificationDeliveryLogId: string): Promise<NotificationDeliveryLog | null> {
    const row = await queryOne<DbNotificationDeliveryLog>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "notificationDeliveryLogId" = $1`,
      [notificationDeliveryLogId],
    );
    return row ? mapToDeliveryLog(row) : null;
  }

  /**
   * Find logs by notification ID
   */
  async findByNotificationId(notificationId: string): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "notificationId" = $1 
       ORDER BY "createdAt" DESC`,
      [notificationId],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find logs by user
   */
  async findByUserId(userId: string, limit: number = 50, offset: number = 0): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "userId" = $1 
       ORDER BY "createdAt" DESC 
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find logs by batch ID (via notification table join)
   */
  async findByBatchId(batchId: string, limit: number = 100): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "notificationId" IN (
        SELECT "notificationId" FROM "notification" WHERE "data"->>'notificationBatchId' = $1
      ) ORDER BY "createdAt" DESC LIMIT $2`,
      [batchId, limit],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find logs by status
   */
  async findByStatus(status: DeliveryStatus, limit: number = 100, offset: number = 0): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "status" = $1 
       ORDER BY "createdAt" DESC 
       LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find logs by channel
   */
  async findByChannel(channel: NotificationChannel, limit: number = 100, offset: number = 0): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "channel" = $1 
       ORDER BY "createdAt" DESC 
       LIMIT $2 OFFSET $3`,
      [channel, limit, offset],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find logs by provider
   */
  async findByProvider(provider: string, limit: number = 100, offset: number = 0): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "provider" = $1 
       ORDER BY "createdAt" DESC 
       LIMIT $2 OFFSET $3`,
      [provider, limit, offset],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find failed deliveries
   */
  async findFailed(limit: number = 100, offset: number = 0): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "status" IN ('failed', 'bounced', 'blocked') 
       ORDER BY "createdAt" DESC 
       LIMIT $1 OFFSET $2`,
      [limit, offset],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Find pending deliveries (for retry)
   */
  async findPending(limit: number = 100): Promise<NotificationDeliveryLog[]> {
    const results = await query<DbNotificationDeliveryLog[]>(
      `SELECT ${NOTIFICATION_DELIVERY_LOG_COLUMNS} FROM "notificationDeliveryLog" WHERE "status" = 'pending' 
       ORDER BY "createdAt" ASC 
       LIMIT $1`,
      [limit],
    );
    return (results || []).map(mapToDeliveryLog);
  }

  /**
   * Create delivery log
   */
  async create(params: NotificationDeliveryLogCreateParams): Promise<NotificationDeliveryLog> {
    const now = unixTimestamp();

    const result = await queryOne<DbNotificationDeliveryLog>(
      `INSERT INTO "notificationDeliveryLog" (
        "notificationId", "userId", "userType", "type", "channel",
        "recipient", "status", "statusDetails", "provider",
        "providerMessageId", "providerResponse", "retryCount",
        "createdAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, $12)
      RETURNING *`,
      [
        params.notificationId || null,
        params.userId,
        params.userType || 'customer',
        params.type,
        params.channel,
        params.recipient,
        params.status || 'pending',
        params.statusDetails || null,
        params.provider || null,
        params.providerMessageId || null,
        params.providerResponse ? JSON.stringify(params.providerResponse) : null,
        now,
      ],
    );

    if (!result) {
      throw new FailedToCreateNotificationDeliveryLogError();
    }

    return mapToDeliveryLog(result);
  }

  /**
   * Update delivery log
   */
  async update(notificationDeliveryLogId: string, params: NotificationDeliveryLogUpdateParams): Promise<NotificationDeliveryLog | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        values.push(key === 'providerResponse' && value ? JSON.stringify(value) : value);
      }
    });

    if (updateFields.length === 0) {
      return this.findById(notificationDeliveryLogId);
    }

    values.push(notificationDeliveryLogId);

    const result = await queryOne<DbNotificationDeliveryLog>(
      `UPDATE "notificationDeliveryLog" 
       SET ${updateFields.join(', ')}
       WHERE "notificationDeliveryLogId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result ? mapToDeliveryLog(result) : null;
  }

  /**
   * Mark as sent
   */
  async markAsSent(notificationDeliveryLogId: string, providerMessageId?: string): Promise<NotificationDeliveryLog | null> {
    return this.update(notificationDeliveryLogId, {
      status: 'sent',
      sentAt: new Date(),
      providerMessageId,
    });
  }

  /**
   * Mark as delivered
   */
  async markAsDelivered(notificationDeliveryLogId: string): Promise<NotificationDeliveryLog | null> {
    return this.update(notificationDeliveryLogId, {
      status: 'delivered',
      deliveredAt: new Date(),
    });
  }

  /**
   * Mark as failed
   */
  async markAsFailed(notificationDeliveryLogId: string, failureReason: string): Promise<NotificationDeliveryLog | null> {
    const log = await this.findById(notificationDeliveryLogId);

    return this.update(notificationDeliveryLogId, {
      status: 'failed',
      failedAt: new Date(),
      failureReason,
      retryCount: log ? (log.retryCount ?? 0) + 1 : 1,
    });
  }

  /**
   * Mark as bounced
   */
  async markAsBounced(notificationDeliveryLogId: string, failureReason: string): Promise<NotificationDeliveryLog | null> {
    return this.update(notificationDeliveryLogId, {
      status: 'bounced',
      failedAt: new Date(),
      failureReason,
    });
  }

  /**
   * Mark as blocked
   */
  async markAsBlocked(notificationDeliveryLogId: string, failureReason: string): Promise<NotificationDeliveryLog | null> {
    return this.update(notificationDeliveryLogId, {
      status: 'blocked',
      failedAt: new Date(),
      failureReason,
    });
  }

  /**
   * Increment retry count
   */
  async incrementRetryCount(notificationDeliveryLogId: string): Promise<NotificationDeliveryLog | null> {
    const result = await queryOne<DbNotificationDeliveryLog>(
      `UPDATE "notificationDeliveryLog" 
       SET "retryCount" = "retryCount" + 1
       WHERE "notificationDeliveryLogId" = $1
       RETURNING *`,
      [notificationDeliveryLogId],
    );

    return result ? mapToDeliveryLog(result) : null;
  }

  /**
   * Delete delivery log
   */
  async delete(notificationDeliveryLogId: string): Promise<boolean> {
    const result = await queryOne<{ notificationDeliveryLogId: string }>(
      `DELETE FROM "notificationDeliveryLog" 
       WHERE "notificationDeliveryLogId" = $1 
       RETURNING "notificationDeliveryLogId"`,
      [notificationDeliveryLogId],
    );

    return !!result;
  }

  /**
   * Count logs by status
   */
  async countByStatus(status: DeliveryStatus): Promise<number> {
    const result = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count 
       FROM "notificationDeliveryLog" 
       WHERE "status" = $1`,
      [status],
    );

    return result ? parseInt(result.count, 10) : 0;
  }

  /**
   * Get delivery statistics
   */
  async getStatistics(timeRange?: { start: string; end: string }): Promise<{
    total: number;
    pending: number;
    sent: number;
    delivered: number;
    failed: number;
    bounced: number;
    blocked: number;
    deliveryRate: number;
  }> {
    let whereClause = '';
    const params: unknown[] = [];

    if (timeRange) {
      whereClause = `WHERE "createdAt" >= $1 AND "createdAt" <= $2`;
      params.push(timeRange.start, timeRange.end);
    }

    const results = await query<{ status: DeliveryStatus; count: string }[]>(
      `SELECT "status", COUNT(*) as count 
       FROM "notificationDeliveryLog" 
       ${whereClause}
       GROUP BY "status"`,
      params,
    );

    const stats = {
      total: 0,
      pending: 0,
      sent: 0,
      delivered: 0,
      failed: 0,
      bounced: 0,
      blocked: 0,
    };

    if (results) {
      results.forEach(row => {
        stats[row.status as keyof typeof stats] = parseInt(row.count, 10);
        stats.total += parseInt(row.count, 10);
      });
    }

    const deliveryRate = stats.total > 0 ? (stats.delivered / stats.total) * 100 : 0;

    return {
      ...stats,
      deliveryRate: Math.round(deliveryRate * 100) / 100,
    };
  }

  /**
   * Get statistics by channel
   */
  async getStatisticsByChannel(): Promise<Record<NotificationChannel, { sent: number; delivered: number; failed: number }>> {
    const results = await query<{ channel: NotificationChannel; status: DeliveryStatus; count: string }[]>(
      `SELECT "channel", "status", COUNT(*) as count 
       FROM "notificationDeliveryLog" 
       GROUP BY "channel", "status"`,
      [],
    );

    const stats: Record<NotificationChannel, { sent: number; delivered: number; failed: number }> = {
      email: { sent: 0, delivered: 0, failed: 0 },
      sms: { sent: 0, delivered: 0, failed: 0 },
      in_app: { sent: 0, delivered: 0, failed: 0 },
      push: { sent: 0, delivered: 0, failed: 0 },
    };

    if (results) {
      results.forEach(row => {
        const count = parseInt(row.count, 10);
        if (row.status === 'sent') stats[row.channel].sent = count;
        else if (row.status === 'delivered') stats[row.channel].delivered = count;
        else if (['failed', 'bounced', 'blocked'].includes(row.status)) {
          stats[row.channel].failed += count;
        }
      });
    }

    return stats;
  }

  /**
   * Clean up old logs
   */
  async cleanupOldLogs(daysToKeep: number = 90): Promise<number> {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000).toISOString();

    const result = await queryOne<{ count: string }>(
      `DELETE FROM "notificationDeliveryLog" 
       WHERE "createdAt" < $1 
       RETURNING COUNT(*) as count`,
      [cutoffDate],
    );

    return result ? parseInt(result.count, 10) : 0;
  }
}

export default new NotificationDeliveryLogRepo();
