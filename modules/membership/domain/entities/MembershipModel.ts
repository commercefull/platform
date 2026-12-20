/**
 * Membership Model — database record types.
 *
 * Record types matching the generated libs/db/types schema — declared
 * in domain so application/interface layers never import db row types.
 */

export type MembershipBenefitRecord = {
  membershipBenefitId: string;
  name: string;
  code: string;
  description: string | null;
  shortDescription: string | null;
  isActive: boolean;
  priority: number | null;
  benefitType: 'discount' | 'freeShipping' | 'contentAccess' | 'prioritySupport' | 'rewardPoints' | 'gift' | 'earlyAccess' | 'custom';
  valueType: 'fixed' | 'percentage' | 'boolean' | 'text' | 'json';
  value: unknown | null;
  icon: string | null;
  rules: unknown | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
};

export type MembershipSubscriptionRecord = {
  membershipSubscriptionId: string;
  createdAt: Date;
  updatedAt: Date;
  customerId: string;
  membershipPlanId: string;
  status: 'active' | 'cancelled' | 'expired' | 'paused' | 'trial' | 'pending' | 'pastDue';
  membershipNumber: string | null;
  startDate: Date;
  endDate: Date | null;
  trialEndDate: Date | null;
  nextBillingDate: Date | null;
  lastBillingDate: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  isAutoRenew: boolean;
  priceOverrideCents: number | null;
  billingCycleOverride: string | null;
  paymentMethodId: string | null;
  notes: string | null;
  createdBy: string | null;
};
