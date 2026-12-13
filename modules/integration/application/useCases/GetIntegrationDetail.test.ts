import '../../tests/testUtils';
import { GetIntegrationDetailUseCase } from './GetIntegrationDetail';
import type { ManageIntegrationsUseCase } from './ManageIntegrations';
import type { ManageSubscriptionsUseCase } from './ManageSubscriptions';
import type { ManageIntegrationLogsUseCase } from './ManageIntegrationLogs';
import { IntegrationNotFoundError } from '../../domain/errors/IntegrationErrors';
import { createIntegration, createIntegrationLog, createSubscription, lazyMock } from '../../tests/testUtils';

describe('GetIntegrationDetailUseCase', () => {
  let manageIntegrations: jest.Mocked<ManageIntegrationsUseCase>;
  let manageSubscriptions: jest.Mocked<ManageSubscriptionsUseCase>;
  let manageIntegrationLogs: jest.Mocked<ManageIntegrationLogsUseCase>;
  let useCase: GetIntegrationDetailUseCase;

  beforeEach(() => {
    manageIntegrations = lazyMock<ManageIntegrationsUseCase>();
    manageSubscriptions = lazyMock<ManageSubscriptionsUseCase>();
    manageIntegrationLogs = lazyMock<ManageIntegrationLogsUseCase>();
    useCase = new GetIntegrationDetailUseCase(manageIntegrations, manageSubscriptions, manageIntegrationLogs);

    manageIntegrations.getIntegration.mockResolvedValue(createIntegration());
    manageIntegrations.getCredentials.mockResolvedValue([]);
    manageSubscriptions.listSubscriptions.mockResolvedValue([createSubscription()]);
    manageIntegrationLogs.listLogs.mockResolvedValue({ data: [createIntegrationLog()], total: 1 });
  });

  it('should compose integration, credentials, subscriptions and logs', async () => {
    const result = await useCase.execute('int-1');

    expect(result.integration.integrationId).toBe('int-1');
    expect(result.credentials).toEqual([]);
    expect(result.subscriptions).toHaveLength(1);
    expect(result.logs).toHaveLength(1);
    expect(result.logTotal).toBe(1);
  });

  it('should default the log window to 20 entries', async () => {
    await useCase.execute('int-1');

    expect(manageIntegrationLogs.listLogs).toHaveBeenCalledWith('int-1', { limit: 20 });
  });

  it('should honour a custom log limit', async () => {
    await useCase.execute('int-1', { logLimit: 5 });

    expect(manageIntegrationLogs.listLogs).toHaveBeenCalledWith('int-1', { limit: 5 });
  });

  it('should propagate IntegrationNotFoundError when the integration is missing', async () => {
    manageIntegrations.getIntegration.mockRejectedValue(new IntegrationNotFoundError('missing'));

    await expect(useCase.execute('missing')).rejects.toThrow(IntegrationNotFoundError);
  });
});
