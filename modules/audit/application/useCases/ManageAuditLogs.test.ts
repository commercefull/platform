import { createAuditRepository } from '../../tests/testUtils';
import { ManageAuditLogsUseCase } from './ManageAuditLogs';

describe('ManageAuditLogsUseCase', () => {
  it('should list audit logs with filters and pagination', async () => {
    const repository = createAuditRepository();
    const filters = { action: 'product.create' };
    const pagination = { limit: 10, offset: 20 };

    await new ManageAuditLogsUseCase(repository).findAll(filters, pagination);

    expect(repository.findAll).toHaveBeenCalledWith(filters, pagination);
  });

  it('should look up a single audit log by id', async () => {
    const repository = createAuditRepository();

    await new ManageAuditLogsUseCase(repository).findById('log-1');

    expect(repository.findById).toHaveBeenCalledWith('log-1');
  });

  it('should look up audit logs by correlation id', async () => {
    const repository = createAuditRepository();

    await new ManageAuditLogsUseCase(repository).findByCorrelationId('corr-1');

    expect(repository.findByCorrelationId).toHaveBeenCalledWith('corr-1');
  });

  it('should verify the hash chain over an optional id range', async () => {
    const repository = createAuditRepository();
    repository.verifyChain.mockResolvedValue({ valid: false, brokenAt: 'log-9' } as never);

    const result = await new ManageAuditLogsUseCase(repository).verifyChain('log-1', 'log-9');

    expect(repository.verifyChain).toHaveBeenCalledWith('log-1', 'log-9');
    expect(result).toEqual({ valid: false, brokenAt: 'log-9' });
  });

  it('should expose action and actor counts', async () => {
    const repository = createAuditRepository();
    repository.countByAction.mockResolvedValue({ 'product.create': 5 });
    repository.countByActor.mockResolvedValue({ 'user-1': 3 });

    const useCase = new ManageAuditLogsUseCase(repository);

    expect(await useCase.countByAction()).toEqual({ 'product.create': 5 });
    expect(await useCase.countByActor()).toEqual({ 'user-1': 3 });
  });
});
