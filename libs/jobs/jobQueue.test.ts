jest.mock('./asyncJobQueue', () => ({
  AsyncJobQueue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue('job-id'),
    recover: jest.fn().mockResolvedValue(0),
    shutdown: jest.fn().mockResolvedValue(undefined),
    getQueueSize: jest.fn().mockReturnValue(0),
    getActiveJobs: jest.fn().mockReturnValue(0),
  })),
}));

jest.mock('../logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { AsyncJobQueue } from './asyncJobQueue';
import { enqueueJob, recoverDurableJobs, registerJobHandler, shutdownJobQueue } from './jobQueue';
import { logger } from '../logger';

type MockQueue = {
  add: jest.Mock;
  recover: jest.Mock;
  shutdown: jest.Mock;
  getQueueSize: jest.Mock;
  getActiveJobs: jest.Mock;
};

const queueMock = (): MockQueue => {
  const result = jest.mocked(AsyncJobQueue).mock.results[0];
  if (!result || result.type !== 'return') throw new Error('AsyncJobQueue was not instantiated');
  return result.value as unknown as MockQueue;
};

describe('jobQueue', () => {
  beforeEach(() => {
    queueMock().add.mockClear();
    queueMock().recover.mockClear();
    queueMock().shutdown.mockClear();
    jest.mocked(logger.warn).mockClear();
  });

  it('should dispatch an enqueued job to its registered kind handler', async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    registerJobHandler('notification', handler);

    await enqueueJob('notification', { type: 'welcome', title: 'Hi', message: 'Hello' });

    expect(queueMock().add).toHaveBeenCalledWith(expect.any(Function), 5, 0, {
      kind: 'notification',
      data: { type: 'welcome', title: 'Hi', message: 'Hello' },
    });

    const enqueued = queueMock().add.mock.calls[0][0] as () => Promise<void>;
    await enqueued();
    expect(handler).toHaveBeenCalledWith({ type: 'welcome', title: 'Hi', message: 'Hello' });
  });

  it('should pass priority and delay options through to the queue', async () => {
    await enqueueJob('email', { to: 'a@b.com', subject: 's', template: 't', data: {} }, { priority: 9, delayMs: 500 });

    expect(queueMock().add).toHaveBeenCalledWith(expect.any(Function), 9, 500, expect.objectContaining({ kind: 'email' }));
  });

  it('should warn and skip when no handler is registered for the kind', async () => {
    await enqueueJob('unregistered-kind', { foo: 1 });

    const enqueued = queueMock().add.mock.calls[0][0] as () => Promise<void>;
    await expect(enqueued()).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith('Job enqueued with no registered handler', { kind: 'unregistered-kind' });
  });

  it('should recover durable jobs through the registered handlers', async () => {
    const handler = jest.fn().mockResolvedValue(undefined);
    registerJobHandler('report', handler);
    queueMock().recover.mockResolvedValueOnce(2);

    const recovered = await recoverDurableJobs();

    expect(recovered).toBe(2);
    const calls = queueMock().recover.mock.calls[0];
    if (!calls) throw new Error('recover was not called');
    const handlers = calls[0] as Record<string, (data: unknown) => Promise<void>>;
    const reportHandler = handlers.report;
    if (!reportHandler) throw new Error('report handler not registered');
    await reportHandler({ reportType: 'sales' });
    expect(handler).toHaveBeenCalledWith({ reportType: 'sales' });
  });

  it('should delegate shutdown to the underlying queue', async () => {
    await shutdownJobQueue();
    expect(queueMock().shutdown).toHaveBeenCalled();
  });
});
