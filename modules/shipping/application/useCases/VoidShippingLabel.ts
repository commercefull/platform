/**
 * Void Shipping Label Use Case
 *
 * Voids a previously created shipping label.
 */

import { eventBus } from '../../../../libs/events/eventBus';
import type { ShippingLabel, ShippingLabelPort } from '../../domain/repositories/ShippingLabelRepository';
import type { ShippingCarrierPort } from '../../domain/repositories/ShippingConfigPorts';
import type { CarrierAdapterRegistry } from '../../domain/services/CarrierAdapter';

export interface VoidLabelInput {
  shippingLabelId: string;
  reason?: string;
}

export class VoidShippingLabelUseCase {
  constructor(
    private readonly shippingLabelRepo: Pick<ShippingLabelPort, 'findById' | 'voidLabel'>,
    private readonly shippingCarrierRepo?: Pick<ShippingCarrierPort, 'findById'>,
    private readonly carrierAdapters?: CarrierAdapterRegistry,
  ) {}

  async execute(input: VoidLabelInput): Promise<{ voided: boolean; label: ShippingLabel | null }> {
    // Live carrier path: void the purchased label with the carrier first.
    const existing = this.shippingCarrierRepo ? await this.shippingLabelRepo.findById(input.shippingLabelId) : null;
    const carrier = existing ? await this.shippingCarrierRepo?.findById(existing.shippingCarrierId) : null;
    const adapter = carrier?.hasApiIntegration && existing ? this.carrierAdapters?.get(carrier.code) : undefined;
    if (adapter?.capabilities.labels && existing) {
      await adapter.voidLabel(existing.trackingNumber);
    }

    const label = await this.shippingLabelRepo.voidLabel(input.shippingLabelId, input.reason);

    if (!label) {
      return { voided: false, label: null };
    }

    eventBus.emit('shipping.label.voided', {
      shippingLabelId: label.shippingLabelId,
      trackingNumber: label.trackingNumber,
      reason: input.reason,
    });

    return { voided: true, label };
  }
}
