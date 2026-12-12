import { createHealthService } from './health';

describe('createHealthService', () => {
  it('should report ready when startup and required dependencies are healthy', async () => {
    const service = createHealthService({
      checkDatabase: jest.fn().mockResolvedValue(undefined),
      checkRedis: jest.fn().mockResolvedValue(undefined),
      requiresRedis: true,
    });
    service.markStarted();

    await expect(service.readiness()).resolves.toMatchObject({ status: 'ok', checks: { startup: 'ok', database: 'ok', redis: 'ok' } });
  });

  it('should report unavailable while draining without probing dependencies', async () => {
    const checkDatabase = jest.fn();
    const service = createHealthService({ checkDatabase, checkRedis: jest.fn(), requiresRedis: false });
    service.markStarted();
    service.startDraining();

    await expect(service.readiness()).resolves.toMatchObject({ status: 'unavailable', checks: { startup: 'draining' } });
    expect(checkDatabase).not.toHaveBeenCalled();
  });

  it('should report unavailable when a required dependency fails', async () => {
    const service = createHealthService({
      checkDatabase: jest.fn().mockRejectedValue(new Error('database unavailable')),
      checkRedis: jest.fn(),
      requiresRedis: false,
    });
    service.markStarted();

    await expect(service.readiness()).resolves.toMatchObject({
      status: 'unavailable',
      checks: { database: 'failed', redis: 'not_required' },
    });
  });

  it('should reuse probe results within checkCacheMs instead of re-checking dependencies', async () => {
    const checkDatabase = jest.fn().mockResolvedValue(undefined);
    const service = createHealthService({ checkDatabase, checkRedis: jest.fn(), requiresRedis: false, checkCacheMs: 60_000 });
    service.markStarted();

    await service.readiness();
    await service.readiness();
    await service.readiness();

    expect(checkDatabase).toHaveBeenCalledTimes(1);
  });

  it('should share a single in-flight probe across concurrent readiness calls', async () => {
    let release!: () => void;
    const checkDatabase = jest.fn().mockImplementation(() => new Promise<void>(resolve => (release = resolve)));
    const service = createHealthService({ checkDatabase, checkRedis: jest.fn(), requiresRedis: false });
    service.markStarted();

    const pending = Promise.all([service.readiness(), service.readiness(), service.readiness()]);
    release();
    const reports = await pending;

    expect(checkDatabase).toHaveBeenCalledTimes(1);
    for (const report of reports) expect(report.status).toBe('ok');
  });

  it('should re-probe dependencies after the cached result expires', async () => {
    const checkDatabase = jest.fn().mockResolvedValue(undefined);
    const service = createHealthService({ checkDatabase, checkRedis: jest.fn(), requiresRedis: false, checkCacheMs: 5 });
    service.markStarted();

    await service.readiness();
    await new Promise(r => setTimeout(r, 10));
    await service.readiness();

    expect(checkDatabase).toHaveBeenCalledTimes(2);
  });
});
