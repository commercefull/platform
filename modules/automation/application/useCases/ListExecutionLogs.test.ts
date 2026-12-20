import { ListExecutionLogsUseCase } from './ListExecutionLogs';
import type { ExecutionLogRepository } from '../../domain/repositories/AutomationRepository';
import { lazyMock } from '../../tests/testUtils';

describe('ListExecutionLogsUseCase', () => {
  it('should list execution logs for a rule with the given limit', async () => {
    const repo = lazyMock<ExecutionLogRepository>();
    repo.findByRule.mockResolvedValue([{ executionLogId: 'log-1' }]);

    const result = await new ListExecutionLogsUseCase(repo).findByRule('rule-1', 25);

    expect(result).toHaveLength(1);
    expect(repo.findByRule).toHaveBeenCalledWith('rule-1', 25);
  });

  it('should pass undefined limit through when not provided', async () => {
    const repo = lazyMock<ExecutionLogRepository>();
    repo.findByRule.mockResolvedValue([]);

    await new ListExecutionLogsUseCase(repo).findByRule('rule-1');

    expect(repo.findByRule).toHaveBeenCalledWith('rule-1', undefined);
  });
});
