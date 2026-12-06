/**
 * CheckoutSession Aggregate Root
 * Manages the checkout process from basket to order
 */

import { Address } from '../valueObjects/Address';
import { Money } from '../../../../libs/money';
import { BadRequestError } from '../../../../libs/errors';
import { InvalidCheckoutStateError } from '../errors/CheckoutErrors';
import {
  AppliedPromotion,
  CheckoutSessionProps,
  CheckoutStatus,
  FulfillmentType,
  PaymentStatus,
  checkoutSessionToJSON,
} from './checkoutSessionTypes';

export type { AppliedPromotion, CheckoutSessionProps, CheckoutStatus, FulfillmentType, PaymentStatus } from './checkoutSessionTypes';

export class CheckoutSession {
  private props: CheckoutSessionProps;

  private constructor(props: CheckoutSessionProps) {
    this.props = props;
  }

  static create(props: {
    id: string;
    basketId: string;
    customerId?: string;
    sessionId?: string;
    guestEmail?: string;
    currency?: string;
    marketId?: string;
    storeId?: string;
    channelId?: string;
    localeCode?: string;
  }): CheckoutSession {
    const now = new Date();
    const currency = props.currency || 'USD';

    return new CheckoutSession({
      id: props.id,
      customerId: props.customerId,
      sessionId: props.sessionId,
      guestEmail: props.guestEmail,
      basketId: props.basketId,
      marketId: props.marketId,
      storeId: props.storeId,
      channelId: props.channelId,
      localeCode: props.localeCode,
      status: 'active',
      paymentStatus: 'pending',
      sameAsShipping: true,
      fulfillmentType: 'shipping',
      subtotal: Money.zero(currency),
      taxAmount: Money.zero(currency),
      shippingAmount: Money.zero(currency),
      discountAmount: Money.zero(currency),
      total: Money.zero(currency),
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + 30 * 60 * 1000), // 30 minutes
    });
  }

  static reconstitute(props: CheckoutSessionProps): CheckoutSession {
    return new CheckoutSession(props);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get customerId(): string | undefined {
    return this.props.customerId;
  }

  get sessionId(): string | undefined {
    return this.props.sessionId;
  }

  get guestEmail(): string | undefined {
    return this.props.guestEmail;
  }

  get basketId(): string {
    return this.props.basketId;
  }

  get marketId(): string | undefined {
    return this.props.marketId;
  }

  get storeId(): string | undefined {
    return this.props.storeId;
  }

  get channelId(): string | undefined {
    return this.props.channelId;
  }

  get localeCode(): string | undefined {
    return this.props.localeCode;
  }

  get status(): CheckoutStatus {
    return this.props.status;
  }

  get paymentStatus(): PaymentStatus {
    return this.props.paymentStatus;
  }

  get shippingAddress(): Address | undefined {
    return this.props.shippingAddress;
  }

  get billingAddress(): Address | undefined {
    return this.props.sameAsShipping ? this.props.shippingAddress : this.props.billingAddress;
  }

  get sameAsShipping(): boolean {
    return this.props.sameAsShipping;
  }

  get shippingMethodId(): string | undefined {
    return this.props.shippingMethodId;
  }

  get shippingMethodName(): string | undefined {
    return this.props.shippingMethodName;
  }

  get paymentMethodId(): string | undefined {
    return this.props.paymentMethodId;
  }

  get paymentIntentId(): string | undefined {
    return this.props.paymentIntentId;
  }

  get orderId(): string | undefined {
    return this.props.orderId;
  }

  get subtotal(): Money {
    return this.props.subtotal;
  }

  get taxAmount(): Money {
    return this.props.taxAmount;
  }

  get taxIncludedInSubtotal(): boolean {
    return this.props.taxIncludedInSubtotal ?? false;
  }

  get taxAddedAmount(): Money {
    if (this.props.taxAddedAmount) return this.props.taxAddedAmount;
    return this.props.taxIncludedInSubtotal ? Money.zero(this.props.taxAmount.currency) : this.props.taxAmount;
  }

  get shippingAmount(): Money {
    return this.props.shippingAmount;
  }

  get discountAmount(): Money {
    return this.props.discountAmount;
  }

  get total(): Money {
    return this.props.total;
  }

  get couponCode(): string | undefined {
    return this.props.couponCode;
  }

  get appliedPromotions(): AppliedPromotion[] {
    return (this.props.appliedPromotions ?? []).map(p => ({ ...p }));
  }

  get promotionDiscountAmount(): Money {
    return this.props.promotionDiscountAmount ?? Money.zero(this.props.subtotal.currency);
  }

  get loyaltyRewardId(): string | undefined {
    return this.props.loyaltyRewardId;
  }

  get loyaltyPointsRedeemed(): number {
    return this.props.loyaltyPointsRedeemed ?? 0;
  }

  get loyaltyDiscountAmount(): Money {
    return this.props.loyaltyDiscountAmount ?? Money.zero(this.props.subtotal.currency);
  }

  get vatNumber(): string | undefined {
    return this.props.vatNumber;
  }

  get reverseChargeApplied(): boolean {
    return this.props.reverseChargeApplied ?? false;
  }

  get fulfillmentType(): FulfillmentType {
    return this.props.fulfillmentType;
  }

  get notes(): string | undefined {
    return this.props.notes;
  }

  get metadata(): Record<string, unknown> | undefined {
    return this.props.metadata;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  get completedAt(): Date | undefined {
    return this.props.completedAt;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  get isActive(): boolean {
    return this.props.status === 'active' || this.props.status === 'pending_payment';
  }

  get isExpired(): boolean {
    return new Date() > this.props.expiresAt;
  }

  get isComplete(): boolean {
    return this.props.status === 'completed';
  }

  get isReadyForPayment(): boolean {
    if (this.props.fulfillmentType === 'pickup') {
      return !!this.props.paymentMethodId && !this.props.total.isZero();
    }
    if (this.props.fulfillmentType === 'digital') {
      return !!this.props.paymentMethodId && !this.props.total.isZero();
    }
    if (this.props.fulfillmentType === 'local_delivery') {
      return !!this.props.shippingAddress && !!this.props.paymentMethodId && !this.props.total.isZero();
    }
    // shipping
    return !!this.props.shippingAddress && !!this.props.shippingMethodId && !this.props.total.isZero();
  }

  hasOnlyDigitalItems(items: Array<{ isDigital: boolean }>): boolean {
    return items.length > 0 && items.every(item => item.isDigital);
  }

  // Domain methods
  setFulfillmentType(type: FulfillmentType): void {
    this.ensureActive();
    this.props.fulfillmentType = type;
    if (type === 'pickup' || type === 'digital') {
      this.props.shippingMethodId = undefined;
      this.props.shippingMethodName = undefined;
      this.props.shippingAmount = Money.zero(this.props.subtotal.currency);
      this.recalculateTotal();
    }
    this.touch();
  }

  setShippingAddress(address: Address): void {
    this.ensureActive();
    this.props.shippingAddress = address;
    this.touch();
  }

  setBillingAddress(address: Address, sameAsShipping: boolean = false): void {
    this.ensureActive();
    this.props.sameAsShipping = sameAsShipping;
    if (!sameAsShipping) {
      this.props.billingAddress = address;
    }
    this.touch();
  }

  setShippingMethod(methodId: string, methodName: string, amount: Money): void {
    this.ensureActive();
    this.props.shippingMethodId = methodId;
    this.props.shippingMethodName = methodName;
    this.props.shippingAmount = amount;
    this.recalculateTotal();
    this.touch();
  }

  setPaymentMethod(methodId: string): void {
    this.ensureActive();
    this.props.paymentMethodId = methodId;
    this.touch();
  }

  setPaymentIntent(intentId: string, orderId: string): void {
    this.props.paymentIntentId = intentId;
    this.props.orderId = orderId;
    this.props.status = 'pending_payment';
    this.touch();
  }

  // Records the created order early so a retried payment-intent can resume
  // on it instead of placing a duplicate.
  attachOrder(orderId: string): void {
    this.ensureActive();
    this.props.orderId = orderId;
    this.touch();
  }

  setGuestEmail(email: string): void {
    this.ensureActive();
    if (!this.props.customerId) {
      this.props.guestEmail = email;
      this.touch();
    }
  }

  applyCoupon(code: string, discountAmount: Money): void {
    this.ensureActive();
    this.props.couponCode = code;
    this.props.discountAmount = discountAmount;
    this.recalculateTotal();
    this.touch();
  }

  /**
   * Record the resolved market context on the session (host/locale/currency
   * resolution output — set once at session start).
   */
  setMarketContext(context: { marketId?: string; storeId?: string; channelId?: string; localeCode?: string }): void {
    this.props.marketId = context.marketId ?? this.props.marketId;
    this.props.storeId = context.storeId ?? this.props.storeId;
    this.props.channelId = context.channelId ?? this.props.channelId;
    this.props.localeCode = context.localeCode ?? this.props.localeCode;
    this.touch();
  }

  /**
   * Apply the structured promotion-engine result — replaces the opaque
   * `'AUTO_PROMOTION'` coupon write with a per-promotion record that can be
   * persisted to `orderDiscount` rows at order creation.
   */
  applyPromotions(promotions: AppliedPromotion[], discountAmount: Money): void {
    this.ensureActive();
    this.props.appliedPromotions = promotions.map(p => ({ ...p }));
    this.props.promotionDiscountAmount = discountAmount;
    this.props.discountAmount = discountAmount;
    this.recalculateTotal();
    this.touch();
  }

  /** Remove engine-applied promotions (e.g. after a basket change). */
  clearPromotions(): void {
    this.ensureActive();
    this.props.appliedPromotions = undefined;
    this.props.promotionDiscountAmount = undefined;
    if (!this.props.couponCode) {
      this.props.discountAmount = Money.zero(this.props.subtotal.currency);
    }
    this.recalculateTotal();
    this.touch();
  }

  removeCoupon(): void {
    this.ensureActive();
    this.props.couponCode = undefined;
    this.props.discountAmount = Money.zero(this.props.subtotal.currency);
    this.recalculateTotal();
    this.touch();
  }

  applyLoyaltyReward(rewardId: string, points: number, discount: Money): void {
    this.ensureActive();
    this.props.loyaltyRewardId = rewardId;
    this.props.loyaltyPointsRedeemed = points;
    this.props.loyaltyDiscountAmount = discount;
    this.recalculateTotal();
    this.touch();
  }

  removeLoyaltyReward(): void {
    this.ensureActive();
    this.props.loyaltyRewardId = undefined;
    this.props.loyaltyPointsRedeemed = undefined;
    this.props.loyaltyDiscountAmount = undefined;
    this.recalculateTotal();
    this.touch();
  }

  setVatNumber(vatNumber: string | undefined): void {
    this.ensureActive();
    this.props.vatNumber = vatNumber;
    if (!vatNumber) this.props.reverseChargeApplied = undefined;
    this.touch();
  }

  setReverseChargeApplied(applied: boolean): void {
    this.ensureActive();
    this.props.reverseChargeApplied = applied;
    this.touch();
  }

  updateAmounts(subtotal: Money, taxAmount: Money, taxIncludedInSubtotal = false, taxAddedAmount?: Money): void {
    this.ensureActive();
    this.props.subtotal = subtotal;
    this.props.taxAmount = taxAmount;
    this.props.taxIncludedInSubtotal = taxIncludedInSubtotal;
    this.props.taxAddedAmount = taxAddedAmount ?? (taxIncludedInSubtotal ? Money.zero(subtotal.currency) : taxAmount);
    this.recalculateTotal();
    this.touch();
  }

  setNotes(notes: string): void {
    this.props.notes = notes;
    this.touch();
  }

  updateMetadata(metadata: Record<string, unknown>): void {
    this.props.metadata = { ...this.props.metadata, ...metadata };
    this.touch();
  }

  markPaymentAuthorized(): void {
    this.props.paymentStatus = 'authorized';
    this.props.status = 'processing';
    this.touch();
  }

  markPaymentCaptured(): void {
    this.props.paymentStatus = 'captured';
    this.touch();
  }

  markPaymentFailed(): void {
    this.props.paymentStatus = 'failed';
    this.props.status = 'failed';
    this.touch();
  }

  complete(): void {
    if (this.props.paymentStatus !== 'captured' && this.props.paymentStatus !== 'authorized') {
      throw new InvalidCheckoutStateError('payment not confirmed');
    }
    this.props.status = 'completed';
    this.props.completedAt = new Date();
    this.touch();
  }

  abandon(): void {
    this.props.status = 'abandoned';
    this.touch();
  }

  extendExpiration(minutes: number = 30): void {
    this.props.expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    this.touch();
  }

  private ensureActive(): void {
    if (!this.isActive) {
      throw new BadRequestError(`Cannot modify checkout: status is ${this.props.status}`);
    }
    if (this.isExpired) {
      throw new BadRequestError('Cannot modify checkout: session has expired');
    }
  }

  private recalculateTotal(): void {
    const currency = this.props.subtotal.currency;
    let total = this.props.subtotal.add(this.props.shippingAmount).add(this.taxAddedAmount);

    const totalDiscount = this.props.discountAmount.amount + (this.props.loyaltyDiscountAmount?.amount ?? 0);
    if (totalDiscount > 0) {
      total = Money.create(Math.max(0, total.amount - totalDiscount), currency);
    }

    this.props.total = total;
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }

  toJSON(): Record<string, unknown> {
    return checkoutSessionToJSON(this.props, this.billingAddress, this.isReadyForPayment);
  }
}
