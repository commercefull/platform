/**
 * Carrier Adapters — infrastructure implementations of CarrierAdapter.
 *
 * `ManualCarrierAdapter` models a carrier with no API integration: it buys
 * nothing, tracks nothing, and reports no capabilities. Use cases fall back
 * to their existing DB-only flow when the resolved carrier has no registered
 * adapter or the adapter lacks the needed capability.
 *
 * Live carriers (UPS, FedEx, DHL, EasyPost, Shippo) get their own adapter
 * files here and are registered on `carrierAdapterRegistry` in wired.ts.
 */

import type {
  CarrierAdapter,
  CarrierAdapterRegistry,
  CarrierAddress,
  CarrierAddressValidationResult,
  CarrierLabelInput,
  CarrierLabelResult,
  CarrierRateQuote,
  CarrierRateQuoteInput,
  CarrierTrackingResult,
} from '../../domain/services/CarrierAdapter';

/** Carrier with no live API — all capabilities disabled, all calls no-op. */
export class ManualCarrierAdapter implements CarrierAdapter {
  readonly carrierCode = 'manual';
  readonly capabilities = { rates: false, labels: false, tracking: false, addressValidation: false };

  async getRates(_input: CarrierRateQuoteInput): Promise<CarrierRateQuote[]> {
    return [];
  }

  async createLabel(_input: CarrierLabelInput): Promise<CarrierLabelResult> {
    throw new Error('manual carrier cannot purchase labels — supply a tracking number');
  }

  async voidLabel(_trackingNumber: string): Promise<void> {}

  async track(trackingNumber: string): Promise<CarrierTrackingResult> {
    return { trackingNumber, status: 'unknown', events: [] };
  }

  async validateAddress(address: CarrierAddress): Promise<CarrierAddressValidationResult> {
    return { valid: true, normalizedAddress: address, messages: [] };
  }
}

/** In-memory registry of live carrier adapters keyed by carrier code. */
export class CarrierAdapterRegistryImpl implements CarrierAdapterRegistry {
  private readonly adapters = new Map<string, CarrierAdapter>();

  register(adapter: CarrierAdapter): void {
    this.adapters.set(adapter.carrierCode, adapter);
  }

  get(carrierCode: string): CarrierAdapter | undefined {
    return this.adapters.get(carrierCode);
  }
}

export const carrierAdapterRegistry = new CarrierAdapterRegistryImpl();
