/**
 * Track Shipment Use Case
 *
 * Retrieves tracking information for a shipment.
 */

import type { ShippingLabelPort } from '../../domain/repositories/ShippingLabelRepository';
import type { ShippingCarrierPort } from '../../domain/repositories/ShippingConfigPorts';
import type { CarrierAdapterRegistry, CarrierTrackingEvent } from '../../domain/services/CarrierAdapter';

export interface TrackShipmentInput {
  trackingNumber?: string;
  shippingLabelId?: string;
}

export interface TrackingInfo {
  trackingNumber: string;
  status: string;
  carrierName?: string;
  labelUrl?: string;
  shippingLabelId: string;
  createdAt: Date;
  voidedAt?: Date;
  /** Live carrier scan events when the carrier adapter supports tracking. */
  events?: CarrierTrackingEvent[];
}

export class TrackShipmentUseCase {
  constructor(
    private readonly shippingLabelRepo: Pick<ShippingLabelPort, 'findById' | 'findByTrackingNumber'>,
    private readonly shippingCarrierRepo?: Pick<ShippingCarrierPort, 'findById'>,
    private readonly carrierAdapters?: CarrierAdapterRegistry,
  ) {}

  async execute(input: TrackShipmentInput): Promise<{ found: boolean; tracking: TrackingInfo | null }> {
    let label = null;

    if (input.shippingLabelId) {
      label = await this.shippingLabelRepo.findById(input.shippingLabelId);
    } else if (input.trackingNumber) {
      label = await this.shippingLabelRepo.findByTrackingNumber(input.trackingNumber);
    }

    if (!label) {
      return { found: false, tracking: null };
    }

    const tracking: TrackingInfo = {
      trackingNumber: label.trackingNumber,
      status: label.status,
      carrierName: label.carrierName,
      labelUrl: label.labelUrl,
      shippingLabelId: label.shippingLabelId,
      createdAt: label.createdAt,
      voidedAt: label.voidedAt,
    };

    // Live carrier path: merge adapter tracking when the carrier supports it.
    const carrier = this.shippingCarrierRepo ? await this.shippingCarrierRepo.findById(label.shippingCarrierId) : null;
    const adapter = carrier?.hasApiIntegration ? this.carrierAdapters?.get(carrier.code) : undefined;
    if (adapter?.capabilities.tracking) {
      const live = await adapter.track(label.trackingNumber);
      tracking.status = live.status || tracking.status;
      tracking.events = live.events;
    }

    return { found: true, tracking };
  }
}
