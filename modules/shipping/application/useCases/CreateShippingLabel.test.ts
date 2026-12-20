import {
  emitMock,
  createShippingLabelPort,
  createShippingCarrierPort,
  createShippingCarrier,
  createShippingLabel,
} from '../../tests/testUtils';
import { CreateShippingLabelUseCase } from './CreateShippingLabel';
import { ShippingCarrierNotFoundError, ShippingValidationError } from '../../domain/errors/ShippingErrors';
import type { CarrierAdapter, CarrierAdapterRegistry } from '../../domain/services/CarrierAdapter';

const carrierAdapter = (overrides: Partial<CarrierAdapter> = {}): jest.Mocked<CarrierAdapter> =>
  ({
    carrierCode: 'ups',
    capabilities: { rates: false, labels: true, tracking: false, addressValidation: false },
    getRates: jest.fn().mockResolvedValue([]),
    createLabel: jest.fn().mockResolvedValue({ trackingNumber: 'API-TRK-1', labelUrl: 'https://carrier/label.pdf', amountCents: 1299 }),
    voidLabel: jest.fn().mockResolvedValue(undefined),
    track: jest.fn().mockResolvedValue({ trackingNumber: 'API-TRK-1', status: 'in_transit', events: [] }),
    validateAddress: jest.fn().mockResolvedValue({ valid: true, messages: [] }),
    ...overrides,
  }) as jest.Mocked<CarrierAdapter>;

const carrierRegistry = (adapter?: CarrierAdapter): jest.Mocked<CarrierAdapterRegistry> => ({
  get: jest.fn().mockReturnValue(adapter),
  register: jest.fn(),
});

describe('CreateShippingLabelUseCase', () => {
  let useCase: CreateShippingLabelUseCase;
  let labelRepo: ReturnType<typeof createShippingLabelPort>;
  let carrierRepo: ReturnType<typeof createShippingCarrierPort>;

  beforeEach(() => {
    jest.resetAllMocks();
    labelRepo = createShippingLabelPort();
    carrierRepo = createShippingCarrierPort();
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', name: 'UPS' }));
    labelRepo.create.mockImplementation(async input => createShippingLabel({ ...input, shippingLabelId: 'l1' }));
    useCase = new CreateShippingLabelUseCase(labelRepo, carrierRepo);
  });

  it('should create a label and emit shipping.label_created', async () => {
    const result = await useCase.execute({ shippingCarrierId: 'c1', trackingNumber: 'TRK123', orderId: 'o1' });

    expect(result.shippingLabelId).toBe('l1');
    expect(result.trackingNumber).toBe('TRK123');
    expect(labelRepo.create).toHaveBeenCalledWith(expect.objectContaining({ carrierName: 'UPS', labelFormat: 'PDF' }));
    expect(emitMock).toHaveBeenCalledWith('shipping.label_created', expect.objectContaining({ shippingLabelId: 'l1', orderId: 'o1' }));
  });

  it('should throw ShippingCarrierNotFoundError when the carrier does not exist', async () => {
    carrierRepo.findById.mockResolvedValue(null);

    await expect(useCase.execute({ shippingCarrierId: 'nonexistent', trackingNumber: 'TRK123' })).rejects.toThrow(
      ShippingCarrierNotFoundError,
    );
    expect(labelRepo.create).not.toHaveBeenCalled();
    expect(emitMock).not.toHaveBeenCalled();
  });

  it('should throw ShippingValidationError when the carrier is inactive', async () => {
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ isActive: false }));

    await expect(useCase.execute({ shippingCarrierId: 'c1', trackingNumber: 'TRK123' })).rejects.toThrow(ShippingValidationError);
    expect(labelRepo.create).not.toHaveBeenCalled();
  });

  it('should purchase the label through the carrier adapter when the carrier has live label support', async () => {
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', code: 'ups', hasApiIntegration: true }));
    const adapter = carrierAdapter();
    useCase = new CreateShippingLabelUseCase(labelRepo, carrierRepo, carrierRegistry(adapter));

    const result = await useCase.execute({ shippingCarrierId: 'c1', orderId: 'o1' });

    expect(adapter.createLabel).toHaveBeenCalledWith(expect.objectContaining({ reference: 'o1' }));
    expect(labelRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ trackingNumber: 'API-TRK-1', labelUrl: 'https://carrier/label.pdf', shippingCost: 1299 }),
    );
    expect(result.trackingNumber).toBe('API-TRK-1');
  });

  it('should keep the manual DB-only flow when the carrier has no registered adapter', async () => {
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', code: 'ups', hasApiIntegration: true }));
    useCase = new CreateShippingLabelUseCase(labelRepo, carrierRepo, carrierRegistry(undefined));

    const result = await useCase.execute({ shippingCarrierId: 'c1', trackingNumber: 'MANUAL-1' });

    expect(result.trackingNumber).toBe('MANUAL-1');
    expect(labelRepo.create).toHaveBeenCalledWith(expect.objectContaining({ trackingNumber: 'MANUAL-1' }));
  });

  it('should keep the manual flow when the adapter lacks label capability', async () => {
    carrierRepo.findById.mockResolvedValue(createShippingCarrier({ shippingCarrierId: 'c1', code: 'ups', hasApiIntegration: true }));
    const adapter = carrierAdapter({ capabilities: { rates: true, labels: false, tracking: false, addressValidation: false } });
    useCase = new CreateShippingLabelUseCase(labelRepo, carrierRepo, carrierRegistry(adapter));

    const result = await useCase.execute({ shippingCarrierId: 'c1', trackingNumber: 'MANUAL-2' });

    expect(adapter.createLabel).not.toHaveBeenCalled();
    expect(result.trackingNumber).toBe('MANUAL-2');
  });
});
