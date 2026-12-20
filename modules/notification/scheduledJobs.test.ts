const mockFindUnsent = jest.fn();
const mockMarkAsSent = jest.fn();
const mockUpdateNotification = jest.fn();
const mockDeliver = jest.fn();

jest.mock('../../libs/db', () => ({
  query: jest.fn().mockResolvedValue([]),
  queryOne: jest.fn(),
}));

jest.mock('../../libs/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../libs/events/eventBus', () => ({
  eventBus: { emit: jest.fn() },
}));

jest.mock('../../libs/jobs/jobQueue', () => ({
  registerJobHandler: jest.fn(),
}));

jest.mock('./infrastructure/repositories/notificationRepo', () => ({
  NotificationRepo: jest.fn().mockImplementation(() => ({
    findUnsent: (...args: unknown[]) => mockFindUnsent(...args),
    markAsSent: (...args: unknown[]) => mockMarkAsSent(...args),
    update: (...args: unknown[]) => mockUpdateNotification(...args),
  })),
}));

jest.mock('./infrastructure/services/NotificationDeliveryService', () => ({
  notificationDeliveryService: { deliver: (...args: unknown[]) => mockDeliver(...args) },
}));

import { scheduledJobs } from './scheduledJobs';
import { logger } from '../../libs/logger';

const senderHandler = () => {
  const job = scheduledJobs.find(j => j.id === 'notification-sender');
  if (!job) throw new Error('notification-sender job not registered');
  return job.handler;
};

const unsentNotification = (overrides: Record<string, unknown> = {}) => ({
  notificationId: 'n-1',
  channel: 'email',
  userId: 'user-1',
  userType: 'customer',
  title: 'Hello',
  content: 'World',
  metadata: {},
  ...overrides,
});

describe('notification-sender scheduled job', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFindUnsent.mockResolvedValue([]);
    mockMarkAsSent.mockResolvedValue(null);
    mockUpdateNotification.mockResolvedValue(null);
  });

  it('should mark delivered notifications as sent', async () => {
    mockFindUnsent.mockResolvedValue([unsentNotification()]);
    mockDeliver.mockResolvedValue({ delivered: true });

    await senderHandler()();

    expect(mockDeliver).toHaveBeenCalledWith(unsentNotification());
    expect(mockMarkAsSent).toHaveBeenCalledWith('n-1');
    expect(mockUpdateNotification).not.toHaveBeenCalled();
  });

  it('should defer failed deliveries and increment the attempt counter', async () => {
    mockFindUnsent.mockResolvedValue([unsentNotification()]);
    mockDeliver.mockResolvedValue({ delivered: false, error: 'smtp down' });

    await senderHandler()();

    expect(mockMarkAsSent).not.toHaveBeenCalled();
    expect(mockUpdateNotification).toHaveBeenCalledWith('n-1', { metadata: { deliveryAttempts: 1 } });
  });

  it('should stop retrying and record failure metadata when attempts are exhausted', async () => {
    mockFindUnsent.mockResolvedValue([unsentNotification({ metadata: { deliveryAttempts: 4 } })]);
    mockDeliver.mockResolvedValue({ delivered: false, error: 'permanent failure' });

    await senderHandler()();

    expect(mockMarkAsSent).not.toHaveBeenCalled();
    expect(mockUpdateNotification).toHaveBeenCalledWith('n-1', {
      sentAt: expect.any(Date),
      metadata: { deliveryAttempts: 5, deliveryStatus: 'failed', lastError: 'permanent failure' },
    });
    expect(logger.warn).toHaveBeenCalledWith('[cron] notification-sender: delivery attempts exhausted', {
      notificationId: 'n-1',
      error: 'permanent failure',
    });
  });

  it('should continue the batch when one notification throws', async () => {
    mockFindUnsent.mockResolvedValue([unsentNotification({ notificationId: 'n-1' }), unsentNotification({ notificationId: 'n-2' })]);
    mockDeliver.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ delivered: true });

    await senderHandler()();

    expect(mockDeliver).toHaveBeenCalledTimes(2);
    expect(mockMarkAsSent).toHaveBeenCalledWith('n-2');
  });

  it('should do nothing when there are no unsent notifications', async () => {
    await senderHandler()();

    expect(mockDeliver).not.toHaveBeenCalled();
  });
});
