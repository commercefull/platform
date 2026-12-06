/**
 * Initiate Checkout Use Case
 * Creates a new checkout session from a basket
 */

import { generateUUID } from '../../../../libs/uuid';
import { CheckoutRepository } from '../../domain/repositories/CheckoutRepository';
import { BasketSnapshotPort } from '../../application/ports/BasketSnapshotPort';
import { CheckoutSession } from '../../domain/entities/CheckoutSession';
import { CheckoutValidationError, CheckoutBasketNotFoundError, CheckoutPermissionError } from '../../domain/errors/CheckoutErrors';
import { Money } from '../../../../libs/money';
import { eventBus } from '../../../../libs/events/eventBus';

// ============================================================================
// Command
// ============================================================================

export class InitiateCheckoutCommand {
  constructor(
    public readonly basketId: string,
    public readonly customerId?: string,
    public readonly guestEmail?: string,
    /** Resolved market context from the edge (store/market resolution). */
    public readonly marketContext?: {
      marketId?: string;
      storeId?: string;
      channelId?: string;
      localeCode?: string;
    },
    /** Express-session id binding for guest checkouts (BIZ-04). */
    public readonly guestSessionId?: string,
  ) {}
}

// ============================================================================
// Response
// ============================================================================

export interface CheckoutResponse {
  checkoutId: string;
  basketId: string;
  customerId?: string;
  guestEmail?: string;
  status: string;
  paymentStatus: string;
  shippingAddress?: {
    firstName: string;
    lastName: string;
    addressLine1: string;
    city: string;
    postalCode?: string;
    country: string;
  };
  billingAddress?: {
    firstName: string;
    lastName: string;
    addressLine1: string;
    city: string;
    postalCode?: string;
    country: string;
  };
  shippingMethodId?: string;
  shippingMethodName?: string;
  paymentMethodId?: string;
  subtotalCents: number;
  taxAmountCents: number;
  shippingAmountCents: number;
  discountAmountCents: number;
  totalCents: number;
  currency: string;
  couponCode?: string;
  /** Loyalty reward applied to the session, when present. */
  loyaltyRewardId?: string;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscountAmountCents?: number;
  fulfillmentType: string;
  notes?: string;
  sameAsShipping: boolean;
  /** Resolved market context for this session. */
  marketId?: string;
  storeId?: string;
  channelId?: string;
  localeCode?: string;
  /** Structured promotions applied by the promotion engine. */
  appliedPromotions?: Array<{ promotionId: string; name?: string; discountAmountCents: number }>;
  /** Customer VAT ID supplied for B2B quoting. */
  vatNumber?: string;
  /** True when intra-EU B2B reverse charge was applied — customer self-accounts VAT. */
  reverseChargeApplied?: boolean;
  /** True when a payment-boundary requote changed line prices — clients should surface a price-change notice. */
  priceChanged?: boolean;
  /** Per-line price changes recorded at the payment boundary (previous → new unit price). */
  priceChanges?: Array<{
    productId: string;
    productVariantId?: string;
    previousUnitPriceCents: number;
    unitPriceCents: number;
  }>;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export function mapCheckoutToResponse(session: CheckoutSession): CheckoutResponse {
  return {
    checkoutId: session.id,
    basketId: session.basketId,
    customerId: session.customerId,
    guestEmail: session.guestEmail,
    status: session.status,
    paymentStatus: session.paymentStatus,
    shippingAddress: session.shippingAddress
      ? {
          firstName: session.shippingAddress.firstName,
          lastName: session.shippingAddress.lastName,
          addressLine1: session.shippingAddress.addressLine1,
          city: session.shippingAddress.city,
          postalCode: session.shippingAddress.postalCode,
          country: session.shippingAddress.country,
        }
      : undefined,
    billingAddress: session.billingAddress
      ? {
          firstName: session.billingAddress.firstName,
          lastName: session.billingAddress.lastName,
          addressLine1: session.billingAddress.addressLine1,
          city: session.billingAddress.city,
          postalCode: session.billingAddress.postalCode,
          country: session.billingAddress.country,
        }
      : undefined,
    shippingMethodId: session.shippingMethodId,
    shippingMethodName: session.shippingMethodName,
    paymentMethodId: session.paymentMethodId,
    subtotalCents: session.subtotal.cents,
    taxAmountCents: session.taxAmount.cents,
    shippingAmountCents: session.shippingAmount.cents,
    discountAmountCents: session.discountAmount.cents,
    totalCents: session.total.cents,
    currency: session.subtotal.currency,
    couponCode: session.couponCode,
    loyaltyRewardId: session.loyaltyRewardId,
    loyaltyPointsRedeemed: session.loyaltyRewardId ? session.loyaltyPointsRedeemed : undefined,
    loyaltyDiscountAmountCents: session.loyaltyRewardId ? session.loyaltyDiscountAmount.cents : undefined,
    fulfillmentType: session.fulfillmentType,
    notes: session.notes,
    sameAsShipping: session.sameAsShipping,
    marketId: session.marketId,
    storeId: session.storeId,
    channelId: session.channelId,
    localeCode: session.localeCode,
    appliedPromotions:
      session.appliedPromotions.length > 0
        ? session.appliedPromotions.map(p => ({ promotionId: p.promotionId, name: p.name, discountAmountCents: p.discountAmountCents }))
        : undefined,
    vatNumber: session.vatNumber,
    reverseChargeApplied: session.reverseChargeApplied || undefined,
    priceChanged: Array.isArray(session.metadata?.priceChanges) && session.metadata.priceChanges.length > 0 ? true : undefined,
    priceChanges: Array.isArray(session.metadata?.priceChanges)
      ? (session.metadata.priceChanges as CheckoutResponse['priceChanges'])
      : undefined,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
  };
}

// ============================================================================
// Use Case
// ============================================================================

export class InitiateCheckoutUseCase {
  constructor(
    private readonly checkoutRepository: CheckoutRepository,
    private readonly basketSnapshotPort: BasketSnapshotPort,
  ) {}

  /**
   * Ownership check (BIZ-04): the caller must own the basket — either by
   * customerId (authenticated) or by the guest sessionId it was created
   * under. Baskets with no owner binding keep the basket's own semantics
   * (possession of the unguessable basketId grants access).
   */
  private assertBasketOwnership(command: InitiateCheckoutCommand, basket: { customerId?: string; sessionId?: string }): void {
    if (basket.customerId) {
      if (!command.customerId || command.customerId !== basket.customerId) {
        throw new CheckoutPermissionError();
      }
    } else if (basket.sessionId && (!command.guestSessionId || command.guestSessionId !== basket.sessionId)) {
      throw new CheckoutPermissionError();
    }
  }

  async execute(command: InitiateCheckoutCommand): Promise<CheckoutResponse> {
    const basket = await this.basketSnapshotPort.getSnapshot(command.basketId);
    if (!basket) {
      throw new CheckoutBasketNotFoundError(command.basketId);
    }

    if (basket.isEmpty) {
      throw new CheckoutValidationError('Cannot checkout with empty basket');
    }

    this.assertBasketOwnership(command, basket);

    let session = await this.checkoutRepository.findByBasketId(command.basketId);

    if (session && session.isActive) {
      session.extendExpiration();
      await this.checkoutRepository.save(session);
      return mapCheckoutToResponse(session);
    }

    session = CheckoutSession.create({
      id: generateUUID(),
      basketId: command.basketId,
      customerId: command.customerId,
      sessionId: command.guestSessionId,
      guestEmail: command.guestEmail,
      currency: basket.currency,
    });

    session.updateAmounts(basket.subtotal, Money.zero(basket.currency));
    session.setMarketContext({
      marketId: command.marketContext?.marketId,
      storeId: command.marketContext?.storeId ?? basket.storeId,
      channelId: command.marketContext?.channelId ?? basket.channelId,
      localeCode: command.marketContext?.localeCode,
    });

    await this.checkoutRepository.save(session);

    eventBus.emit('checkout.started', {
      checkoutId: session.id,
      basketId: command.basketId,
      customerId: command.customerId,
      storeId: basket.storeId,
      channelId: basket.channelId,
      totalCents: session.total.cents,
    });

    return mapCheckoutToResponse(session);
  }
}
