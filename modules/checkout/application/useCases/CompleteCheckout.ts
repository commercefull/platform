/**
 * Complete Checkout Use Case
 * Idempotent finalization — asserts the linked order is PROCESSING + PAID before completing.
 */

import { CheckoutRepository } from '../../domain/repositories/CheckoutRepository';
import { OrderPlacementPort } from '../../application/ports/OrderPlacementPort';
import { CouponRedemptionPort } from '../../application/ports/CouponRedemptionPort';
import { InventoryReservationPort } from '../../application/ports/InventoryReservationPort';
import { eventBus } from '../../../../libs/events/eventBus';
import { withTransaction } from '../../../../libs/db';
import { logger } from '../../../../libs/logger';
import { BadRequestError, NotFoundError } from '../../../../libs/errors';

// ============================================================================
// Command
// ============================================================================

export class CompleteCheckoutCommand {
  constructor(public readonly checkoutId: string) {}
}

// ============================================================================
// Response
// ============================================================================

export interface CompleteCheckoutResponse {
  orderId: string;
  checkoutId: string;
  total: number;
  currency: string;
  status: string;
}

// ============================================================================
// Use Case
// ============================================================================

export class CompleteCheckoutUseCase {
  constructor(
    private readonly checkoutRepository: CheckoutRepository,
    private readonly orderPlacementPort?: OrderPlacementPort,
    private readonly couponRedemptionPort?: CouponRedemptionPort,
    private readonly inventoryReservationPort?: InventoryReservationPort,
  ) {}

  async execute(command: CompleteCheckoutCommand): Promise<CompleteCheckoutResponse> {
    // Idempotent fast-path before locking.
    const existing = await this.checkoutRepository.findById(command.checkoutId);
    if (!existing) {
      throw new NotFoundError('Checkout session not found');
    }
    if (existing.status === 'completed') {
      return this.toResponse(existing);
    }

    // INT-04: row lock spans read → complete → save — a duplicate completion
    // request waits for COMMIT then hits the idempotent 'completed' branch.
    const { session, completedByUs } = await withTransaction(async () => {
      const session = await this.checkoutRepository.findByIdForUpdate(command.checkoutId);
      if (!session) {
        throw new NotFoundError('Checkout session not found');
      }

      if (session.status === 'completed') {
        return { session, completedByUs: false };
      }

      if (session.status !== 'processing') {
        throw new BadRequestError('Cannot complete checkout: payment has not been confirmed yet');
      }

      await this.assertOrderPayable(session);

      session.complete();
      await this.checkoutRepository.save(session);
      return { session, completedByUs: true };
    });

    if (!completedByUs) {
      // Completed by a concurrent request while we waited on the row lock.
      return this.toResponse(session);
    }

    // Payment is confirmed — convert the pending stock reservation into a
    // confirmed allocation for fulfillment.
    if (this.inventoryReservationPort && session.orderId) {
      await this.inventoryReservationPort.confirmForOrder(session.orderId);
    }

    await this.finalizeCoupon(session);

    eventBus.emit('checkout.completed', {
      checkoutId: session.id,
      basketId: session.basketId,
      orderId: session.orderId,
      customerId: session.customerId,
      storeId: session.storeId,
      channelId: session.channelId,
      marketId: session.marketId,
      totalCents: session.total.cents,
    });

    return this.toResponse(session);
  }

  /** Verify the linked order is in the right state before completing. */
  private async assertOrderPayable(session: CheckoutSessionLike): Promise<void> {
    if (!this.orderPlacementPort || !session.orderId) return;
    const order = await this.orderPlacementPort.findOrder(session.orderId);
    if (!order) {
      throw new NotFoundError('Linked order not found');
    }
    if (order.status !== 'processing' || order.paymentStatus !== 'paid') {
      throw new BadRequestError('Cannot complete checkout: payment has not been confirmed yet');
    }
  }

  /**
   * Finalize coupon usage so limited/one-time coupons deplete.
   * 'AUTO_PROMOTION' is a synthetic marker for auto-applied promotions,
   * not a redeemable coupon code.
   */
  private async finalizeCoupon(session: CheckoutSessionLike): Promise<void> {
    if (!this.couponRedemptionPort || !session.couponCode || session.couponCode === 'AUTO_PROMOTION' || !session.orderId) return;
    try {
      await this.couponRedemptionPort.redeemCoupon({
        couponCode: session.couponCode,
        orderId: session.orderId,
        customerId: session.customerId,
        discountAmountCents: session.discountAmount.cents,
        currencyCode: session.discountAmount.currency,
      });
    } catch (error: unknown) {
      logger.warn('Coupon redemption failed after checkout completion', {
        checkoutId: session.id,
        orderId: session.orderId,
        couponCode: session.couponCode,
        error: (error as Error).message,
      });
    }
  }

  private toResponse(session: CheckoutSessionLike): CompleteCheckoutResponse {
    return {
      orderId: session.orderId || '',
      checkoutId: session.id,
      total: session.total.amount,
      currency: session.total.currency,
      status: 'completed',
    };
  }
}

interface CheckoutSessionLike {
  id: string;
  basketId: string;
  orderId?: string;
  customerId?: string;
  storeId?: string;
  channelId?: string;
  marketId?: string;
  couponCode?: string;
  total: { cents: number; amount: number; currency: string };
  discountAmount: { cents: number; currency: string };
}
