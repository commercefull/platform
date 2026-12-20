import '../../tests/testUtils';
import { createWebhookEndpointProps, createWebhookRepository } from '../../tests/testUtils';
import { ManageWebhooksUseCase } from './ManageWebhooks';

describe('ManageWebhooksUseCase', () => {
  let repository: ReturnType<typeof createWebhookRepository>;
  let useCase: ManageWebhooksUseCase;

  beforeEach(() => {
    repository = createWebhookRepository();
    useCase = new ManageWebhooksUseCase(repository);
  });

  it('should look up an endpoint by id', async () => {
    const props = createWebhookEndpointProps();
    repository.findEndpointById.mockResolvedValue(props as never);

    expect(await useCase.findEndpointById(props.webhookEndpointId!)).toBe(props);
    expect(repository.findEndpointById).toHaveBeenCalledWith(props.webhookEndpointId);
  });

  it('should update an endpoint', async () => {
    const props = createWebhookEndpointProps();
    repository.updateEndpoint.mockResolvedValue(props as never);

    const updates = { name: 'updated' };
    expect(await useCase.updateEndpoint('ep-1', updates)).toBe(props);
    expect(repository.updateEndpoint).toHaveBeenCalledWith('ep-1', updates);
  });

  it('should list deliveries with filters and pagination', async () => {
    repository.findDeliveries.mockResolvedValue({ data: [{ id: 'd-1' }], total: 1 } as never);

    const filters = { endpointId: 'ep-1', status: 'failed' } as never;
    const pagination = { limit: 10, offset: 5 };
    const result = await useCase.findDeliveries(filters, pagination);

    expect(result.total).toBe(1);
    expect(repository.findDeliveries).toHaveBeenCalledWith(filters, pagination);
  });
});
