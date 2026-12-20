/**
 * Notification Delivery Service — default channel adapter.
 *
 * Resolves recipient contact details (notification metadata first, then the
 * customer/organization record, then registered push devices) and delegates
 * to the channel providers injected at construction. Missing providers fall
 * back to logging providers that record intent and report success — the
 * documented degrade until a real provider (SES/Twilio/FCM) is registered.
 */

import { query, queryOne } from '../../../../libs/db';
import { logger } from '../../../../libs/logger';
import type {
  DeliveryResult,
  DeliverableNotification,
  EmailMessage,
  EmailProviderPort,
  NotificationDeliveryPort,
  PushMessage,
  PushProviderPort,
  SmsMessage,
  SmsProviderPort,
} from '../../domain/services/NotificationChannelPorts';

export class LoggingEmailProvider implements EmailProviderPort {
  async send(message: EmailMessage): Promise<DeliveryResult> {
    logger.info('[notification] email delivery (no provider configured)', { to: message.to, subject: message.subject });
    return { delivered: true, providerMessageId: `log-email-${Date.now()}` };
  }
}

export class LoggingSmsProvider implements SmsProviderPort {
  async send(message: SmsMessage): Promise<DeliveryResult> {
    logger.info('[notification] sms delivery (no provider configured)', { to: message.to });
    return { delivered: true, providerMessageId: `log-sms-${Date.now()}` };
  }
}

export class LoggingPushProvider implements PushProviderPort {
  async send(message: PushMessage): Promise<DeliveryResult> {
    logger.info('[notification] push delivery (no provider configured)', { userId: message.userId });
    return { delivered: true, providerMessageId: `log-push-${Date.now()}` };
  }
}

export interface NotificationDeliveryProviders {
  email?: EmailProviderPort;
  sms?: SmsProviderPort;
  push?: PushProviderPort;
}

const loggingProviders: Required<NotificationDeliveryProviders> = {
  email: new LoggingEmailProvider(),
  sms: new LoggingSmsProvider(),
  push: new LoggingPushProvider(),
};

const asRecord = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      return asRecord(parsed);
    } catch {
      return {};
    }
  }
  return {};
};

export class NotificationDeliveryService implements NotificationDeliveryPort {
  constructor(private readonly providers: NotificationDeliveryProviders = {}) {}

  async deliver(notification: DeliverableNotification): Promise<DeliveryResult> {
    const channel = notification.channel === 'inApp' ? 'in_app' : notification.channel;
    const metadata = { ...asRecord(notification.data), ...asRecord(notification.metadata) };

    switch (channel) {
      case 'in_app':
        // In-app notifications are delivered by the row itself.
        return { delivered: true };
      case 'email': {
        const to = await this.resolveEmail(notification, metadata);
        if (!to) return { delivered: false, error: `no recipient email for ${notification.userType} ${notification.userId}` };
        return this.provider('email').send({
          to,
          subject: notification.title,
          content: notification.content,
          template: typeof metadata.template === 'string' ? metadata.template : undefined,
          data: metadata,
        });
      }
      case 'sms': {
        const to = await this.resolvePhone(notification, metadata);
        if (!to) return { delivered: false, error: `no recipient phone for ${notification.userType} ${notification.userId}` };
        return this.provider('sms').send({ to, content: notification.content, data: metadata });
      }
      case 'push': {
        const deviceToken = await this.resolveDeviceToken(notification);
        return this.provider('push').send({
          userId: notification.userId,
          deviceToken,
          title: notification.title,
          body: notification.content,
          data: metadata,
        });
      }
      default:
        return { delivered: true };
    }
  }

  private provider(kind: 'email'): EmailProviderPort;
  private provider(kind: 'sms'): SmsProviderPort;
  private provider(kind: 'push'): PushProviderPort;
  private provider(kind: keyof Required<NotificationDeliveryProviders>): EmailProviderPort | SmsProviderPort | PushProviderPort {
    return this.providers[kind] ?? loggingProviders[kind];
  }

  private async resolveEmail(notification: DeliverableNotification, metadata: Record<string, unknown>): Promise<string | null> {
    if (typeof metadata.recipient === 'string' && metadata.recipient) return metadata.recipient;
    if (typeof metadata.email === 'string' && metadata.email) return metadata.email;
    const contact = await this.resolveContact(notification);
    return contact?.email ?? null;
  }

  private async resolvePhone(notification: DeliverableNotification, metadata: Record<string, unknown>): Promise<string | null> {
    if (typeof metadata.phone === 'string' && metadata.phone) return metadata.phone;
    const contact = await this.resolveContact(notification);
    return contact?.phone ?? null;
  }

  private async resolveContact(notification: DeliverableNotification): Promise<{ email: string | null; phone: string | null } | null> {
    return await queryOne<{ email: string | null; phone: string | null }>(
      `SELECT email, phone FROM customer WHERE "customerId" = $1 AND "deletedAt" IS NULL
       UNION ALL
       SELECT email, phone FROM "organization" WHERE "organizationId" = $1 AND "deletedAt" IS NULL
       LIMIT 1`,
      [notification.userId],
    );
  }

  private async resolveDeviceToken(notification: DeliverableNotification): Promise<string | undefined> {
    const rows = await query<Array<{ deviceToken: string }>>(
      `SELECT "deviceToken" FROM "notificationDevice"
       WHERE "userId" = $1 AND "isActive" = true
       ORDER BY "createdAt" DESC LIMIT 1`,
      [notification.userId],
    );
    return rows?.[0]?.deviceToken;
  }
}

/** Shared default instance — wired jobs/use cases use this until providers are registered. */
export const notificationDeliveryService = new NotificationDeliveryService();
