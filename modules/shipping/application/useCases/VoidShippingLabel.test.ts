import {
  emitMock,
  createShippingLabelPort,
  createShippingCarrierPort,
  createShippingCarrier,
  createShippingLabel,
} from '../../tests/testUtils';
import { VoidShippingLabelUseCase } from './VoidShippingLabel';
import type { CarrierAdapter, CarrierAdapterRegistry } from '../../domain/services/CarrierAdapter';

describe('VoidShippingLabelUseCase', () => {
  let useCase: VoidShippingLabelUseCase;
  let labelRepo: ReturnType<typeof createShippingLabelPort>;

  beforeEach(() => {
    jest.resetAllMocks();
    labelRepo = createShippingLabelPort();
    useCase = new VoidShippingLabelUseCase(labelRepo);
  });

  it('should void the label and emit shipping.label.voided', async () => {
    labelRepo.voidLabel.mockResolvedValue(createShippingLabel({ shippingLabelId: 'l1', status: 'voided' }));

    const result = await useCase.execute({ shippingLabelId: 'l1', reason: 'damaged' });

    expect(result.voided).toBe(true);
    expect(result.label?.shippingLabelId).toBe('l1');
    expect(labelRepo.voidLabel).toHaveBeenCalledWith('l1', 'damaged');
    expect(emitMock).toHaveBeenCalledWith('shipping.label.voided', expect.objectContaining({ shippingLabelId: 'l1', reason: 'damaged' }));
  });

  it('should return voided=false when the label cannot be voided', async () => {
    labelRepo.voidLabel.mockResolvedValue(null);

    const result = await useCase.execute({ shippingLabelId: 'nonexistent' });

    expect(result.voided).toBe(false);
    expect(result.label).toBeNull();
    expect(emitMock).not.toHaveBeenCalled();
  });

  it('should void the purchased label with the carrier adapter before marking it voided', async () => {
    const carrierRepo = createShippingCarrierPort();
    labelRepo.findById.mockResolvedValue(
      createShippingLabel({ shippingLabelId: 'l1', shippingCarrierId: 'c1', trackingNumber: 'API-TRK-1' }),
    );
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', code: 'ups', hasApiIntegration: true }));
    const adapter: jest.Mocked<CarrierAdapter> = {
      carrierCode: 'ups',
      capabilities: { rates: false, labels: true, tracking: false, addressValidation: false },
      getRates: jest.fn(),
      createLabel: jest.fn(),
      voidLabel: jest.fn().mockResolvedValue(undefined),
      track: jest.fn(),
      validateAddress: jest.fn(),
    };
    const registry: jest.Mocked<CarrierAdapterRegistry> = { get: jest.fn().mockReturnValue(adapter), register: jest.fn() };
    labelRepo.voidLabel.mockResolvedValue(createShippingLabel({ shippingLabelId: 'l1', status: 'voided' }));
    useCase = new VoidShippingLabelUseCase(labelRepo, carrierRepo, registry);

    const result = await useCase.execute({ shippingLabelId: 'l1' });

    expect(adapter.voidLabel).toHaveBeenCalledWith('API-TRK-1');
    expect(result.voided).toBe(true);
  });

  it('should skip the carrier call for manual carriers without an adapter', async () => {
    const carrierRepo = createShippingCarrierPort();
    labelRepo.findById.mockResolvedValue(createShippingLabel({ shippingLabelId: 'l1', shippingCarrierId: 'c1' }));
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', hasApiIntegration: false }));
    const registry: jest.Mocked<CarrierAdapterRegistry> = { get: jest.fn(), register: jest.fn() };
    labelRepo.voidLabel.mockResolvedValue(createShippingLabel({ shippingLabelId: 'l1', status: 'voided' }));
    useCase = new VoidShippingLabelUseCase(labelRepo, carrierRepo, registry);

    const result = await useCase.execute({ shippingLabelId: 'l1' });

    expect(registry.get).not.toHaveBeenCalled();
    expect(result.voided).toBe(true);
  });
});
