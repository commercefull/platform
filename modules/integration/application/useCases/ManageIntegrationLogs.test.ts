import '../../tests/testUtils';
import { ManageIntegrationLogsUseCase } from './ManageIntegrationLogs';
import type { IntegrationLogRepository } from '../../domain/repositories/IntegrationRepository';
import { createIntegrationLog, lazyMock } from '../../tests/testUtils';

describe('ManageIntegrationLogsUseCase', () => {
  it('should delegate listing to the repository with filters', async () => {
    const logRepo = lazyMock<IntegrationLogRepository>();
    logRepo.findByIntegration.mockResolvedValue({ data: [createIntegrationLog()], total: 1 });

    const result = await new ManageIntegrationLogsUseCase(logRepo).listLogs('int-1', { limit: 10 });

    expect(result.total).toBe(1);
    expect(logRepo.findByIntegration).toHaveBeenCalledWith('int-1', { limit: 10 });
  });

  it('should return the log when it exists', async () => {
    const logRepo = lazyMock<IntegrationLogRepository>();
    const log = createIntegrationLog();
    logRepo.findById.mockResolvedValue(log);

    await expect(new ManageIntegrationLogsUseCase(logRepo).getLog('log-1')).resolves.toBe(log);
  });

  it('should return null when the log does not exist', async () => {
    const logRepo = lazyMock<IntegrationLogRepository>();
    logRepo.findById.mockResolvedValue(null);

    await expect(new ManageIntegrationLogsUseCase(logRepo).getLog('missing')).resolves.toBeNull();
  });

  it('should delete all logs for the integration', async () => {
    const logRepo = lazyMock<IntegrationLogRepository>();
    logRepo.deleteByIntegration.mockResolvedValue(true);

    const result = await new ManageIntegrationLogsUseCase(logRepo).deleteLogs('int-1');

    expect(result).toBe(true);
    expect(logRepo.deleteByIntegration).toHaveBeenCalledWith('int-1');
  });
});
