/**
 * Fulfillment Domain Events
 *
 * Events emitted by the Fulfillment module.
 */

import { SourceType } from '../entities/Fulfillment';

// Event payloads
export interface FulfillmentCreatedEvent {
  fulfillmentId: string;
  orderId: string;
  orderNumber?: string;
  sourceType: SourceType;
  sourceId: string;
}

export interface FulfillmentShippedEvent {
  fulfillmentId: string;
  orderId: string;
  trackingNumber: string;
  trackingUrl?: string;
  carrierName?: string;
}

export interface FulfillmentDeliveredEvent {
  fulfillmentId: string;
  orderId: string;
  deliveredAt: Date;
}
