jest.mock('../db', () => ({
  query: jest.fn().mockResolvedValue(null),
  queryOne: jest.fn().mockResolvedValue({ jobId: 'persisted-job-1' }),
}));

jest.mock('../db/poolConfig', () => ({
  isDatabaseConfigured: jest.fn(() => true),
}));

jest.mock('../logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { AsyncJobQueue } from './asyncJobQueue';
import { query, queryOne } from '../db';

const queryMock = jest.mocked(query);
const queryOneMock = jest.mocked(queryOne);

describe('AsyncJobQueue', () => {
  beforeEach(() => {
    queryMock.mockReset().mockResolvedValue(null);
    queryOneMock.mockReset().mockResolvedValue({ jobId: 'persisted-job-1' });
  });

  it('should persist new durable jobs and transition them to completed', async () => {
    const queue = new AsyncJobQueue();
    const handler = jest.fn().mockResolvedValue(undefined);
    await queue.add(handler, 5, 0, { kind: 'email', data: { to: 'a@b.com' } });
    await queue.shutdown();

    expect(queryOneMock).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO "backgroundJob"'), expect.any(Array));
    expect(handler).toHaveBeenCalledTimes(1);
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining(`SET "status" = 'completed'`), ['persisted-job-1']);
  });

  it('should mark failed durable jobs as failed with lastError', async () => {
    const queue = new AsyncJobQueue();
    const handler = jest.fn().mockRejectedValue(new Error('smtp timeout'));
    await queue.add(handler, 5, 0, { kind: 'email', data: { to: 'a@b.com' } });
    await queue.shutdown();

    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining(`SET "status" = 'failed'`), ['persisted-job-1', 'smtp timeout']);
  });

  it('should not insert duplicate rows when recovering existing pending durable jobs', async () => {
    const queue = new AsyncJobQueue();
    queryMock.mockResolvedValueOnce([
      {
        jobId: 'existing-row-1',
        kind: 'email',
        payload: { to: 'retry@example.com' },
        priority: 5,
        scheduledAt: new Date(Date.now() - 1000),
      },
    ]);
    const emailHandler = jest.fn().mockResolvedValue(undefined);

    const recovered = await queue.recover({ email: emailHandler });
    await queue.shutdown();

    expect(recovered).toBe(1);
    expect(emailHandler).toHaveBeenCalledWith({ to: 'retry@example.com' });
    // Must NOT insert a new backgroundJob row — reuse existing-row-1
    expect(queryOneMock).not.toHaveBeenCalled();
    expect(queryMock).toHaveBeenCalledWith(expect.stringContaining(`SET "status" = 'completed'`), ['existing-row-1']);
  });

  it('should cancel pending delayed jobs on shutdown', async () => {
    const queue = new AsyncJobQueue();
    const handler = jest.fn().mockResolvedValue(undefined);
    await queue.add(handler, 5, 60_000);
    await queue.shutdown();
    expect(handler).not.toHaveBeenCalled();
  });
});
