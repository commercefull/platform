import { createShippingLabelPort, createShippingCarrierPort, createShippingCarrier, createShippingLabel } from '../../tests/testUtils';
import { TrackShipmentUseCase } from './TrackShipment';
import type { CarrierAdapter, CarrierAdapterRegistry } from '../../domain/services/CarrierAdapter';

describe('TrackShipmentUseCase', () => {
  let useCase: TrackShipmentUseCase;
  let labelRepo: ReturnType<typeof createShippingLabelPort>;

  beforeEach(() => {
    labelRepo = createShippingLabelPort();
    useCase = new TrackShipmentUseCase(labelRepo);
  });

  it('should return tracking info by tracking number', async () => {
    labelRepo.findByTrackingNumber.mockResolvedValue(
      createShippingLabel({ trackingNumber: 'TRK123', status: 'in_transit', carrierName: 'FedEx' }),
    );

    const result = await useCase.execute({ trackingNumber: 'TRK123' });

    expect(result.found).toBe(true);
    expect(result.tracking?.trackingNumber).toBe('TRK123');
    expect(result.tracking?.status).toBe('in_transit');
  });

  it('should return tracking info by shipping label ID', async () => {
    labelRepo.findById.mockResolvedValue(createShippingLabel({ shippingLabelId: 'sl-2', status: 'delivered' }));

    const result = await useCase.execute({ shippingLabelId: 'sl-2' });

    expect(result.found).toBe(true);
    expect(result.tracking?.shippingLabelId).toBe('sl-2');
  });

  it('should return not found when the shipment does not exist', async () => {
    labelRepo.findByTrackingNumber.mockResolvedValue(null);

    const result = await useCase.execute({ trackingNumber: 'MISSING' });

    expect(result.found).toBe(false);
    expect(result.tracking).toBeNull();
  });

  it('should return not found when no identifier is provided', async () => {
    const result = await useCase.execute({});

    expect(result.found).toBe(false);
    expect(labelRepo.findById).not.toHaveBeenCalled();
    expect(labelRepo.findByTrackingNumber).not.toHaveBeenCalled();
  });

  it('should merge live carrier tracking when the adapter supports tracking', async () => {
    const carrierRepo = createShippingCarrierPort();
    labelRepo.findByTrackingNumber.mockResolvedValue(
      createShippingLabel({ trackingNumber: 'TRK123', status: 'created', shippingCarrierId: 'c1' }),
    );
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', code: 'ups', hasApiIntegration: true }));
    const events = [{ status: 'in_transit', description: 'Departed facility' }];
    const adapter: jest.Mocked<CarrierAdapter> = {
      carrierCode: 'ups',
      capabilities: { rates: false, labels: true, tracking: true, addressValidation: false },
      getRates: jest.fn(),
      createLabel: jest.fn(),
      voidLabel: jest.fn(),
      track: jest.fn().mockResolvedValue({ trackingNumber: 'TRK123', status: 'in_transit', events }),
      validateAddress: jest.fn(),
    };
    const registry: jest.Mocked<CarrierAdapterRegistry> = { get: jest.fn().mockReturnValue(adapter), register: jest.fn() };
    useCase = new TrackShipmentUseCase(labelRepo, carrierRepo, registry);

    const result = await useCase.execute({ trackingNumber: 'TRK123' });

    expect(adapter.track).toHaveBeenCalledWith('TRK123');
    expect(result.tracking?.status).toBe('in_transit');
    expect(result.tracking?.events).toBe(events);
  });

  it('should keep stored status when the carrier has no tracking adapter', async () => {
    const carrierRepo = createShippingCarrierPort();
    labelRepo.findByTrackingNumber.mockResolvedValue(createShippingLabel({ trackingNumber: 'TRK123', status: 'created' }));
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ code: 'ups', hasApiIntegration: true }));
    const registry: jest.Mocked<CarrierAdapterRegistry> = { get: jest.fn().mockReturnValue(undefined), register: jest.fn() };
    useCase = new TrackShipmentUseCase(labelRepo, carrierRepo, registry);

    const result = await useCase.execute({ trackingNumber: 'TRK123' });

    expect(result.tracking?.status).toBe('created');
    expect(result.tracking?.events).toBeUndefined();
  });
});
