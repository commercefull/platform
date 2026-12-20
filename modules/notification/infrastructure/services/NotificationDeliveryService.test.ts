jest.mock('../../../../libs/db', () => ({
  query: jest.fn(),
  queryOne: jest.fn(),
}));

jest.mock('../../../../libs/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { query, queryOne } from '../../../../libs/db';
import { NotificationDeliveryService } from './NotificationDeliveryService';
import type { DeliverableNotification, EmailProviderPort } from '../../domain/services/NotificationChannelPorts';

const baseNotification = (overrides: Partial<DeliverableNotification> = {}): DeliverableNotification => ({
  notificationId: 'n-1',
  channel: 'in_app',
  userId: 'user-1',
  userType: 'customer',
  title: 'Hello',
  content: 'World',
  ...overrides,
});

describe('NotificationDeliveryService', () => {
  beforeEach(() => {
    jest.mocked(query).mockReset().mockResolvedValue([]);
    jest.mocked(queryOne).mockReset().mockResolvedValue(null);
  });

  it('should deliver in-app notifications without a provider', async () => {
    const result = await new NotificationDeliveryService().deliver(baseNotification());

    expect(result.delivered).toBe(true);
    expect(queryOne).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it('should route email delivery to the injected email provider using metadata recipient', async () => {
    const email: jest.Mocked<EmailProviderPort> = { send: jest.fn().mockResolvedValue({ delivered: true }) };
    const service = new NotificationDeliveryService({ email });

    const result = await service.deliver(
      baseNotification({ channel: 'email', metadata: { recipient: 'user@example.com', template: 'welcome' } }),
    );

    expect(result.delivered).toBe(true);
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'user@example.com', subject: 'Hello', content: 'World', template: 'welcome' }),
    );
    expect(queryOne).not.toHaveBeenCalled();
  });

  it('should resolve the recipient email from customer or organization records', async () => {
    const email: jest.Mocked<EmailProviderPort> = { send: jest.fn().mockResolvedValue({ delivered: true }) };
    jest.mocked(queryOne).mockResolvedValueOnce({ email: 'found@example.com', phone: null });

    const service = new NotificationDeliveryService({ email });
    const result = await service.deliver(baseNotification({ channel: 'email' }));

    expect(result.delivered).toBe(true);
    expect(queryOne).toHaveBeenCalledWith(expect.stringContaining('FROM customer'), ['user-1']);
    expect(email.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'found@example.com' }));
  });

  it('should fail email delivery when no recipient can be resolved', async () => {
    const result = await new NotificationDeliveryService().deliver(baseNotification({ channel: 'email' }));

    expect(result.delivered).toBe(false);
    expect(result.error).toContain('no recipient email');
  });

  it('should fail sms delivery when no phone can be resolved', async () => {
    const result = await new NotificationDeliveryService().deliver(baseNotification({ channel: 'sms' }));

    expect(result.delivered).toBe(false);
    expect(result.error).toContain('no recipient phone');
  });

  it('should send push notifications with the most recent active device token', async () => {
    jest.mocked(query).mockResolvedValueOnce([{ deviceToken: 'token-1' }]);

    const result = await new NotificationDeliveryService().deliver(baseNotification({ channel: 'push' }));

    expect(result.delivered).toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('FROM "notificationDevice"'), ['user-1']);
  });

  it('should fall back to the logging provider and report success when no provider is registered', async () => {
    const result = await new NotificationDeliveryService().deliver(
      baseNotification({ channel: 'email', metadata: { recipient: 'user@example.com' } }),
    );

    expect(result.delivered).toBe(true);
    expect(result.providerMessageId).toMatch(/^log-email-/);
  });

  it('should treat unknown channels as delivered', async () => {
    const result = await new NotificationDeliveryService().deliver(baseNotification({ channel: 'pigeon' }));

    expect(result.delivered).toBe(true);
  });

  it('should accept JSON-string metadata as well as objects', async () => {
    const email: jest.Mocked<EmailProviderPort> = { send: jest.fn().mockResolvedValue({ delivered: true }) };
    const service = new NotificationDeliveryService({ email });

    await service.deliver(baseNotification({ channel: 'email', metadata: '{"recipient":"json@example.com"}' }));

    expect(email.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'json@example.com' }));
  });
});
