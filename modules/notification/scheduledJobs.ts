/**
 * Notification Scheduled Jobs
 *
 * Delivery-log cleanup, queued notification sending, and email digests.
 * Also registers the notification/email job-kind handlers so libs/jobs can
 * delegate to this module's infrastructure without importing it.
 * Collected by boot/scheduledJobs.ts at app boot.
 */

import { query } from '../../libs/db';
import { eventBus } from '../../libs/events/eventBus';
import { logger } from '../../libs/logger';
import { HOURS, MINUTES, ScheduledJobDefinition } from '../../libs/jobs/cronScheduler';
import { registerJobHandler } from '../../libs/jobs/jobQueue';
import type { EmailJobData, NotificationJobData } from '../../libs/jobs/types';
import { NotificationRepo } from './infrastructure/repositories/notificationRepo';
import { notificationDeliveryService } from './infrastructure/services/NotificationDeliveryService';

/**
 * Wire notification/email job-kind handlers so the job queue can delegate
 * to module infrastructure without libs/ importing from modules/.
 */
type ResolvedRecipient = { userId: string; userType: 'customer' | 'organization' };

/** Upper bound on outbound delivery retries before a notification is abandoned. */
const MAX_DELIVERY_ATTEMPTS = 5;

async function resolveRecipientByEmail(email: string): Promise<ResolvedRecipient | null> {
  const rows = await query<ResolvedRecipient[]>(
    `SELECT 'customer' AS "userType", "customerId" AS "userId" FROM customer WHERE email = $1 AND "deletedAt" IS NULL
     UNION ALL
     SELECT 'organization' AS "userType", "organizationId" AS "userId" FROM "organization" WHERE email = $1 AND "deletedAt" IS NULL`,
    [email],
  );
  return rows?.[0] ?? null;
}

export function wireNotificationJobCreators(): void {
  registerJobHandler('notification', async (data: NotificationJobData) => {
    let userId = data.userId;
    let userType: 'customer' | 'organization' | 'admin' = data.userType || 'customer';
    if (!userId && data.recipientEmail) {
      const resolved = await resolveRecipientByEmail(data.recipientEmail);
      if (resolved) ({ userId, userType } = resolved);
    }
    if (!userId) {
      logger.warn('[notification] skipped: no recipient userId', { type: data.type, title: data.title });
      return;
    }
    const repo = new NotificationRepo();
    const channels = data.channels || ['in_app'];
    for (const channel of channels) {
      await repo.create({
        userId,
        userType,
        type: data.type,
        title: data.title,
        content: data.message,
        channel,
        isRead: false,
        priority: 'normal',
        metadata: data.data || {},
      });
    }
  });

  registerJobHandler('email', async (data: EmailJobData) => {
    const resolved = await resolveRecipientByEmail(data.to);
    if (!resolved) {
      logger.warn('[email] skipped: recipient is not a registered user', { to: data.to });
      return;
    }
    const repo = new NotificationRepo();
    await repo.create({
      userId: resolved.userId,
      userType: resolved.userType,
      type: data.template,
      title: data.subject,
      content: JSON.stringify(data.data),
      channel: 'email',
      isRead: false,
      priority: data.priority || 'normal',
      metadata: { recipient: data.to, template: data.template, ...data.data },
    });
  });
}

export const scheduledJobs: ScheduledJobDefinition[] = [
  {
    // Cleanup old job history every day
    id: 'cleanup-job-history',
    name: 'Cleanup Job History',
    handler: async () => {
      try {
        const deliveryResult = await query<{ rowCount: number }>(
          `DELETE FROM "notificationDeliveryLog" WHERE "createdAt" < now() - interval '90 days'`,
        );

        const eventResult = await query<{ rowCount: number }>(
          `DELETE FROM "notificationEventLog" WHERE "createdAt" < now() - interval '90 days'`,
        );

        const analyticsResult = await query<{ rowCount: number }>(
          `DELETE FROM "analyticsReportEvent" WHERE "createdAt" < now() - interval '365 days'`,
        );

        const total = (deliveryResult?.rowCount || 0) + (eventResult?.rowCount || 0) + (analyticsResult?.rowCount || 0);
        if (total > 0) {
          logger.info(`[cron] cleanup-job-history: removed ${total} old records`);
        }
      } catch (err: unknown) {
        logger.error('cleanup-job-history error', { error: (err as Error).message });
      }
    },
    intervalMs: 24 * HOURS,
  },
  {
    // Deliver queued notifications every 2 minutes via the channel providers
    id: 'notification-sender',
    name: 'Notification Sender',
    handler: async () => {
      try {
        const repo = new NotificationRepo();

        const unsent = await repo.findUnsent(50);
        if (unsent.length === 0) return;

        let sent = 0;
        for (const notification of unsent) {
          try {
            const result = await notificationDeliveryService.deliver(notification);
            if (result.delivered) {
              await repo.markAsSent(notification.notificationId);
              sent++;
            } else {
              // Leave unsent for the next tick; give up after MAX_DELIVERY_ATTEMPTS.
              const metadata = (notification.metadata && typeof notification.metadata === 'object' ? notification.metadata : {}) as Record<
                string,
                unknown
              >;
              const attempts = (typeof metadata.deliveryAttempts === 'number' ? metadata.deliveryAttempts : 0) + 1;
              if (attempts >= MAX_DELIVERY_ATTEMPTS) {
                logger.warn('[cron] notification-sender: delivery attempts exhausted', {
                  notificationId: notification.notificationId,
                  error: result.error,
                });
                await repo.update(notification.notificationId, {
                  sentAt: new Date(),
                  metadata: { ...metadata, deliveryAttempts: attempts, deliveryStatus: 'failed', lastError: result.error },
                });
              } else {
                logger.warn('[cron] notification-sender: delivery deferred', {
                  notificationId: notification.notificationId,
                  attempt: attempts,
                  error: result.error,
                });
                await repo.update(notification.notificationId, { metadata: { ...metadata, deliveryAttempts: attempts } });
              }
            }
          } catch {
            // Individual notification failures don't stop the batch
          }
        }

        if (sent > 0) {
          logger.info(`[cron] notification-sender: sent ${sent} notifications`);
        }
      } catch (err: unknown) {
        logger.error(`[cron] notification-sender error: ${(err as Error).message}`);
      }
    },
    intervalMs: 2 * MINUTES,
  },
  {
    // Send email digests daily at 8 AM (runs every 24 hours)
    id: 'email-digest',
    name: 'Email Digest',
    handler: async () => {
      try {
        const recentUnread = await query<Array<{ userId: string; userType: string; count: string }>>(
          `SELECT "userId", "userType", COUNT(*) as count
           FROM notification
           WHERE "isRead" = false
             AND "sentAt" IS NULL
             AND "createdAt" >= now() - interval '24 hours'
           GROUP BY "userId", "userType"
           ORDER BY count DESC
           LIMIT 100`,
        );

        if (!recentUnread || recentUnread.length === 0) return;

        let sent = 0;
        for (const entry of recentUnread) {
          try {
            const userRow = await query<Array<{ email: string }>>(
              `SELECT email FROM customer WHERE "customerId" = $1
            UNION ALL
            SELECT email FROM "organization" WHERE "organizationId" = $1`,
              [entry.userId],
            );
            const email = userRow?.[0]?.email;
            if (!email) continue;

            eventBus.emit('notification.digest', {
              userId: entry.userId,
              email,
              unreadCount: parseInt(entry.count, 10),
            });
            sent++;
          } catch {
            // Individual failures don't stop the batch
          }
        }

        if (sent > 0) {
          logger.info(`[cron] email-digest: sent ${sent} digest emails`);
        }
      } catch (err: unknown) {
        logger.error(`[cron] email-digest error: ${(err as Error).message}`);
      }
    },
    intervalMs: 24 * HOURS,
  },
];
