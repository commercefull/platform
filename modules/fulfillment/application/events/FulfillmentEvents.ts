/**
 * Fulfillment Event Emitters
 *
 * Emitters live in application/ — domain events stay pure payloads.
 */

import { eventBus } from '../../../../libs/events/eventBus';
import type {
  FulfillmentCreatedEvent,
  FulfillmentDeliveredEvent,
  FulfillmentShippedEvent,
} from '../../domain/events/FulfillmentEvents';

export type {
  FulfillmentCreatedEvent,
  FulfillmentDeliveredEvent,
  FulfillmentShippedEvent,
} from '../../domain/events/FulfillmentEvents';

export function emitFulfillmentCreated(payload: FulfillmentCreatedEvent): void {
  eventBus.emit('fulfillment.created', payload);
}

export function emitFulfillmentPickingStarted(payload: { fulfillmentId: string; orderId: string }): void {
  eventBus.emit('fulfillment.picking_started', payload);
}

export function emitFulfillmentShipped(payload: FulfillmentShippedEvent): void {
  eventBus.emit('fulfillment.shipped', payload);
}

export function emitFulfillmentDelivered(payload: FulfillmentDeliveredEvent): void {
  eventBus.emit('fulfillment.delivered', payload);
}
