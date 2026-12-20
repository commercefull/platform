/**
 * Create Shipping Label Use Case
 *
 * Creates a shipping label for a fulfillment or order.
 */

import { eventBus } from '../../../../libs/events/eventBus';
import type { CreateShippingLabelInput, ShippingLabel, ShippingLabelPort } from '../../domain/repositories/ShippingLabelRepository';
import type { ShippingCarrierPort } from '../../domain/repositories/ShippingConfigPorts';
import type { CarrierAdapterRegistry, CarrierLabelResult, CarrierParcel } from '../../domain/services/CarrierAdapter';
import type { ShippingCarrier } from '../../domain/entities/ShippingModel';
import { ShippingCarrierNotFoundError, ShippingValidationError } from '../../domain/errors/ShippingErrors';

export interface CreateLabelInput {
  shippingCarrierId: string;
  carrierService?: string;
  orderId?: string;
  fulfillmentId?: string;
  /** Optional when the carrier has a live adapter — the adapter returns it. */
  trackingNumber?: string;
  labelUrl?: string;
  labelFormat?: string;
  shipFromName?: string;
  shipToName?: string;
  shipToAddressLine1?: string;
  shipToCity?: string;
  shipToState?: string;
  shipToPostalCode?: string;
  shipToCountry?: string;
  weight?: number;
  dimensions?: Record<string, unknown>;
  shippingCost?: number;
}

export class CreateShippingLabelUseCase {
  constructor(
    private readonly shippingLabelRepo: Pick<ShippingLabelPort, 'create'>,
    private readonly shippingCarrierRepo: Pick<ShippingCarrierPort, 'findById'>,
    private readonly carrierAdapters?: CarrierAdapterRegistry,
  ) {}

  async execute(input: CreateLabelInput): Promise<ShippingLabel> {
    const carrier = await this.shippingCarrierRepo.findById(input.shippingCarrierId);
    if (!carrier) {
      throw new ShippingCarrierNotFoundError('Carrier not found');
    }

    if (!carrier.isActive) {
      throw new ShippingValidationError('Carrier is not active');
    }

    // Live carrier path: purchase the label through the carrier adapter.
    const labelResult = await this.purchaseCarrierLabel(input, carrier);

    const trackingNumber = input.trackingNumber ?? labelResult?.trackingNumber;
    if (!trackingNumber) {
      throw new ShippingValidationError('Tracking number is required for manual labels');
    }

    const labelInput: CreateShippingLabelInput = {
      shippingCarrierId: input.shippingCarrierId,
      carrierName: carrier.name,
      carrierService: input.carrierService,
      trackingNumber,
      labelUrl: input.labelUrl ?? labelResult?.labelUrl,
      labelFormat: input.labelFormat || 'PDF',
      orderId: input.orderId,
      fulfillmentId: input.fulfillmentId,
      shipFromName: input.shipFromName,
      shipToName: input.shipToName,
      shipToAddressLine1: input.shipToAddressLine1,
      shipToCity: input.shipToCity,
      shipToState: input.shipToState,
      shipToPostalCode: input.shipToPostalCode,
      shipToCountry: input.shipToCountry,
      weight: input.weight,
      dimensions: input.dimensions,
      shippingCost: input.shippingCost ?? labelResult?.amountCents,
    };

    const label = await this.shippingLabelRepo.create(labelInput);

    eventBus.emit('shipping.label_created', {
      shippingLabelId: label.shippingLabelId,
      trackingNumber: label.trackingNumber,
      carrierId: label.shippingCarrierId,
      orderId: label.orderId,
      fulfillmentId: label.fulfillmentId,
    });

    return label;
  }

  /** Purchase the label through the registered carrier adapter when the carrier has live label support. */
  private async purchaseCarrierLabel(input: CreateLabelInput, carrier: ShippingCarrier): Promise<CarrierLabelResult | undefined> {
    const adapter = carrier.hasApiIntegration ? this.carrierAdapters?.get(carrier.code) : undefined;
    if (!adapter?.capabilities.labels) return undefined;
    return adapter.createLabel({
      serviceCode: input.carrierService,
      shipFrom: { name: input.shipFromName },
      shipTo: {
        name: input.shipToName,
        street1: input.shipToAddressLine1,
        city: input.shipToCity,
        state: input.shipToState,
        postalCode: input.shipToPostalCode,
        country: input.shipToCountry ?? '',
      },
      parcel: { weight: input.weight, dimensions: input.dimensions as CarrierParcel['dimensions'] },
      reference: input.orderId,
    });
  }
}
