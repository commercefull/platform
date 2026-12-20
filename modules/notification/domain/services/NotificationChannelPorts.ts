/**
 * Notification Channel Ports — outbound delivery providers.
 *
 * Follows the media StorageService pattern: domain-owned contracts,
 * infrastructure adapters, wired at composition time. Until a real provider
 * (SES, Resend, Mailjet, Twilio, FCM) is registered, the default logging
 * adapters record intent and report success — a documented degrade that
 * matches the pre-provider behavior of marking rows sent.
 */

/** Outbound (non-in-app) delivery channels. */
export type OutboundChannel = 'email' | 'sms' | 'push';
export type NotificationChannel = OutboundChannel | 'in_app' | 'inApp';

export interface EmailMessage {
  to: string;
  subject: string;
  content: string;
  template?: string;
  data?: Record<string, unknown>;
}

export interface SmsMessage {
  to: string;
  content: string;
  data?: Record<string, unknown>;
}

export interface PushMessage {
  userId: string;
  deviceToken?: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface DeliveryResult {
  delivered: boolean;
  /** Provider-assigned message id (e.g. SES MessageId, Twilio SID). */
  providerMessageId?: string;
  error?: string;
}

export interface EmailProviderPort {
  send(message: EmailMessage): Promise<DeliveryResult>;
}

export interface SmsProviderPort {
  send(message: SmsMessage): Promise<DeliveryResult>;
}

export interface PushProviderPort {
  send(message: PushMessage): Promise<DeliveryResult>;
}

/** A persisted notification ready for outbound delivery. */
export interface DeliverableNotification {
  notificationId: string;
  channel: string;
  userId: string;
  userType: string;
  title: string;
  content: string;
  data?: unknown;
  metadata?: unknown;
}

/**
 * Routes a persisted notification to the right channel provider, resolving
 * the recipient address when the row does not carry one.
 */
export interface NotificationDeliveryPort {
  deliver(notification: DeliverableNotification): Promise<DeliveryResult>;
}
