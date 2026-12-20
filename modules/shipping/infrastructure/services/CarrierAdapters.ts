/**
 * Carrier Adapters — infrastructure implementations of CarrierAdapter.
 *
 * Use cases fall back to their existing DB-only flow when the resolved
 * carrier has no registered adapter or the adapter lacks the needed
 * capability.
 *
 * Live carriers (UPS, FedEx, DHL, EasyPost, Shippo) get their own adapter
 * files here and are registered on `carrierAdapterRegistry` in wired.ts.
 */

import type { CarrierAdapter, CarrierAdapterRegistry } from '../../domain/services/CarrierAdapter';

/** In-memory registry of live carrier adapters keyed by carrier code. */
class CarrierAdapterRegistryImpl implements CarrierAdapterRegistry {
  private readonly adapters = new Map<string, CarrierAdapter>();

  register(adapter: CarrierAdapter): void {
    this.adapters.set(adapter.carrierCode, adapter);
  }

  get(carrierCode: string): CarrierAdapter | undefined {
    return this.adapters.get(carrierCode);
  }
}

export const carrierAdapterRegistry = new CarrierAdapterRegistryImpl();
