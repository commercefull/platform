import '../../tests/testUtils';
import { createFulfillment, createFulfillmentRepository } from '../../tests/testUtils';
import { ManageFulfillmentsUseCase } from './ManageFulfillments';
import { FulfillmentNotFoundError } from '../../domain/errors/FulfillmentErrors';

describe('ManageFulfillmentsUseCase', () => {
  it('should list fulfillments for an order', async () => {
    const repository = createFulfillmentRepository();
    const fulfillment = createFulfillment();
    repository.findByOrderId.mockResolvedValue([fulfillment]);

    const result = await new ManageFulfillmentsUseCase(repository).findByOrderId('ord-1');

    expect(result).toEqual([fulfillment]);
    expect(repository.findByOrderId).toHaveBeenCalledWith('ord-1');
  });

  it('should pass filters and pagination to findAll', async () => {
    const repository = createFulfillmentRepository();
    repository.findAll.mockResolvedValue({ data: [createFulfillment()], total: 1 } as never);
    const filters = { status: 'pending' } as never;
    const pagination = { limit: 10 } as never;

    await new ManageFulfillmentsUseCase(repository).findAll(filters, pagination);

    expect(repository.findAll).toHaveBeenCalledWith(filters, pagination);
  });

  it('should look up a fulfillment by id', async () => {
    const repository = createFulfillmentRepository();
    const fulfillment = createFulfillment();
    repository.findById.mockResolvedValue(fulfillment);

    expect(await new ManageFulfillmentsUseCase(repository).findById('ful-1')).toBe(fulfillment);
    expect(repository.findById).toHaveBeenCalledWith('ful-1');
  });

  it('should assign a source and persist the fulfillment', async () => {
    const repository = createFulfillmentRepository();
    const fulfillment = createFulfillment('pending');
    repository.findById.mockResolvedValue(fulfillment);
    repository.save.mockImplementation(async f => f);

    const result = await new ManageFulfillmentsUseCase(repository).assign('ful-1', 'store', 'store-9');

    expect(result.sourceType).toBe('store');
    expect(result.sourceId).toBe('store-9');
    expect(repository.save).toHaveBeenCalledWith(fulfillment);
  });

  it('should throw FulfillmentNotFoundError when assigning a missing fulfillment', async () => {
    const repository = createFulfillmentRepository();
    repository.findById.mockResolvedValue(null);

    await expect(new ManageFulfillmentsUseCase(repository).assign('missing', 'store', 'store-9')).rejects.toThrow(FulfillmentNotFoundError);
    expect(repository.save).not.toHaveBeenCalled();
  });
});
