/**
 * Row → domain mappers for OrderQueryRepository
 */

import type {
  OrderNote as DbOrderNote,
  OrderDiscount as DbOrderDiscount,
  OrderPaymentRefund as DbOrderPaymentRefund,
  OrderShipping as DbOrderShipping,
  OrderShippingRate as DbOrderShippingRate,
  OrderTax as DbOrderTax,
} from '../../../../libs/db/types';

import type { OrderNote } from '../../domain/repositories/OrderNoteRepository';
import type { DiscountType, OrderDiscount } from '../../domain/repositories/OrderDiscountRepository';
import type { OrderShipping } from '../../domain/repositories/OrderShippingRepository';
import type { ShippingCarrier, OrderShippingRate } from '../../domain/repositories/OrderShippingRateRepository';
import type { OrderTax } from '../../domain/repositories/OrderTaxRepository';
import type { OrderPaymentRefundStatus } from '../../domain/repositories/OrderPaymentRefundRepository';
import type { OrderPaymentRefund } from '../../domain/repositories/OrderPaymentRefundRepository';

export const toDate = (d: Date | string | null | undefined): Date | undefined =>
  d == null ? undefined : d instanceof Date ? d : new Date(d);
export const toDateReq = (d: Date | string): Date => (d instanceof Date ? d : new Date(d));

export function mapToNote(row: DbOrderNote): OrderNote {
  return {
    ...row,
    createdBy: row.createdBy ?? undefined,
    deletedAt: toDate(row.deletedAt),
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}

export function mapToDiscount(row: DbOrderDiscount): OrderDiscount {
  return {
    ...row,
    orderItemId: row.orderItemId ?? undefined,
    code: row.code ?? undefined,
    description: row.description ?? undefined,
    type: row.type as DiscountType,
    value: Number(row.value),
    promotionId: row.promotionId ?? undefined,
    ruleId: row.ruleId ?? undefined,
    policyVersion: row.policyVersion ?? undefined,
    decisionInputs: (row.decisionInputs as Record<string, unknown> | null) ?? undefined,
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}

export function mapToShipping(row: DbOrderShipping): OrderShipping {
  return {
    ...row,
    carrier: row.carrier ?? undefined,
    service: row.service ?? undefined,
    taxAmountCents: row.taxAmountCents ?? undefined,
    trackingNumber: row.trackingNumber ?? undefined,
    trackingUrl: row.trackingUrl ?? undefined,
    estimatedDeliveryDate: toDate(row.estimatedDeliveryDate),
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}

export function mapToShippingRate(row: DbOrderShippingRate): OrderShippingRate {
  return {
    ...row,
    carrier: row.carrier as ShippingCarrier,
    estimatedDays: row.estimatedDays ?? undefined,
    estimatedDeliveryDate: toDate(row.estimatedDeliveryDate),
    carrierAccountId: row.carrierAccountId ?? undefined,
    shipmentId: row.shipmentId ?? undefined,
    rateData: (row.rateData as Record<string, unknown> | null) ?? undefined,
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}

export function mapToTax(row: DbOrderTax): OrderTax {
  return {
    ...row,
    orderItemId: row.orderItemId ?? undefined,
    rate: Number(row.rate),
    jurisdiction: row.jurisdiction ?? undefined,
    taxProvider: row.taxProvider ?? undefined,
    providerTaxId: row.providerTaxId ?? undefined,
    taxRuleId: row.taxRuleId ?? undefined,
    taxRegime: row.taxRegime ?? undefined,
    policyVersion: row.policyVersion ?? undefined,
    decisionInputs: (row.decisionInputs as Record<string, unknown> | null) ?? undefined,
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}

export function mapToRefund(row: DbOrderPaymentRefund): OrderPaymentRefund {
  return {
    ...row,
    reason: row.reason ?? undefined,
    notes: row.notes ?? undefined,
    transactionId: row.transactionId ?? undefined,
    status: row.status as OrderPaymentRefundStatus,
    gatewayResponse: (row.gatewayResponse as Record<string, unknown> | null) ?? undefined,
    refundedBy: row.refundedBy ?? undefined,
    createdAt: toDateReq(row.createdAt),
    updatedAt: toDateReq(row.updatedAt),
  };
}
