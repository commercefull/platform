import { carrierAdapterRegistry } from './CarrierAdapters';
import type { CarrierAdapter } from '../../domain/services/CarrierAdapter';

const fakeAdapter = (carrierCode: string): CarrierAdapter => ({
  carrierCode,
  capabilities: { rates: true, labels: true, tracking: true, addressValidation: true },
  getRates: jest.fn().mockResolvedValue([]),
  createLabel: jest.fn().mockResolvedValue({ trackingNumber: 'TRK' }),
  voidLabel: jest.fn().mockResolvedValue(undefined),
  track: jest.fn().mockResolvedValue({ trackingNumber: 'TRK', status: 'in_transit', events: [] }),
  validateAddress: jest.fn().mockResolvedValue({ valid: true, messages: [] }),
});

describe('carrierAdapterRegistry', () => {
  it('should return undefined for an unregistered carrier code', () => {
    expect(carrierAdapterRegistry.get('unregistered')).toBeUndefined();
  });

  it('should resolve a registered adapter by carrier code', () => {
    const adapter = fakeAdapter('easypost-test');
    carrierAdapterRegistry.register(adapter);

    expect(carrierAdapterRegistry.get('easypost-test')).toBe(adapter);
  });

  it('should replace an adapter registered under the same code', () => {
    const first = fakeAdapter('ups-test');
    const second = fakeAdapter('ups-test');
    carrierAdapterRegistry.register(first);
    carrierAdapterRegistry.register(second);

    expect(carrierAdapterRegistry.get('ups-test')).toBe(second);
  });
});
