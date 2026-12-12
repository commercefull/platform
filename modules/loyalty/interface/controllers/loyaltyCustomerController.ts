import { jsonResponse } from 'libs/apiResponse';
/**
 * Loyalty Customer Controller
 *
 * Handles public and customer-facing loyalty endpoints.
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { manageLoyaltyAdminUseCase } from '../../application/wired';
import { parsePagination } from 'libs/validation';

// ============================================================================
// Types
// ============================================================================

interface UserRequest extends HttpRequest {
  user?: {
    id?: string;
    customerId?: string;
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

function respond(res: HttpResponse, data: unknown, statusCode: number = 200): void {
  jsonResponse(res, statusCode, { success: true, data });
}

function respondWithMessage(res: HttpResponse, data: unknown, message: string, statusCode: number = 200): void {
  jsonResponse(res, statusCode, { success: true, data, message });
}

function respondError(res: HttpResponse, message: string, statusCode: number = 500): void {
  jsonResponse(res, statusCode, { success: false, message });
}

function getCustomerId(req: UserRequest): string | null {
  return req.user?.customerId || req.user?.id || null;
}

// ============================================================================
// Public Endpoints
// ============================================================================

/**
 * Get publicly available loyalty tiers
 */
export const getPublicTiers = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const tiers = await manageLoyaltyAdminUseCase.findAllTiers(false);

  // Return limited tier information for public view
  const publicTiers = tiers.map(tier => ({
    id: tier.tierId,
    name: tier.name,
    description: tier.description,
    pointsThreshold: tier.pointsThreshold,
    benefits: tier.benefits,
  }));

  respond(res, publicTiers);
};

/**
 * Get publicly available loyalty rewards
 */
export const getPublicRewards = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const rewards = await manageLoyaltyAdminUseCase.findAllRewards(false);

  // Return limited reward information for public view
  const publicRewards = rewards.map(reward => ({
    id: reward.rewardId,
    name: reward.name,
    description: reward.description,
    pointsCost: reward.pointsCost,
    freeShipping:
      reward.metadata && typeof reward.metadata === 'object' && 'freeShipping' in reward.metadata
        ? reward.metadata.freeShipping
        : undefined,
    expiresAt: reward.validTo,
  }));

  respond(res, publicRewards);
};

// ============================================================================
// Authenticated Customer Endpoints
// ============================================================================

/**
 * Get customer's loyalty status and points
 */
export const getMyLoyaltyStatus = async (req: UserRequest, res: HttpResponse): Promise<void> => {
  const customerId = getCustomerId(req);

  if (!customerId) {
    respondError(res, 'Authentication required', 401);
    return;
  }

  const pointsData = await manageLoyaltyAdminUseCase.findCustomerPointsWithTier(customerId);

  if (!pointsData) {
    // Return default values for new customers
    respond(res, {
      currentPoints: 0,
      lifetimePoints: 0,
      tier: {
        name: 'Not Enrolled',
        description: 'Enroll in our loyalty program to start earning points',
        pointsThreshold: 0,
      },
    });
    return;
  }

  const { points, tier } = pointsData;

  respond(res, {
    currentPoints: points.currentPoints,
    lifetimePoints: points.lifetimePoints,
    lastActivity: points.lastActivity,
    expiryDate: points.expiryDate,
    tier: {
      name: tier.name,
      description: tier.description,
      pointsThreshold: tier.pointsThreshold,
      benefits: tier.benefits,
    },
  });
};

/**
 * Get my loyalty transactions
 */
export const getMyTransactions = async (req: UserRequest, res: HttpResponse): Promise<void> => {
  const customerId = getCustomerId(req);

  if (!customerId) {
    respondError(res, 'Authentication required', 401);
    return;
  }

  const limit = parsePagination(req.query, 20).limit;
  const transactions = await manageLoyaltyAdminUseCase.findCustomerTransactions(customerId, limit);

  // Format transactions for customer view
  const formattedTransactions = transactions.map(transaction => ({
    id: transaction.loyaltyTransactionId,
    action: transaction.action,
    points: transaction.points,
    description: transaction.description,
    date: transaction.createdAt,
  }));

  jsonResponse(res, 200, {
    success: true,
    data: formattedTransactions,
    pagination: { limit },
  });
};

/**
 * Redeem points for a reward
 */
export const redeemReward = async (req: UserRequest, res: HttpResponse): Promise<void> => {
  const customerId = getCustomerId(req);

  if (!customerId) {
    respondError(res, 'Authentication required', 401);
    return;
  }

  const { rewardId } = req.body as { rewardId?: string };

  if (!rewardId) {
    respondError(res, 'Reward ID is required', 400);
    return;
  }

  const redemption = await manageLoyaltyAdminUseCase.redeemReward(customerId, rewardId);

  respondWithMessage(
    res,
    {
      redemptionCode: redemption.couponCode,
      pointsSpent: redemption.pointsSpent,
      expiresAt: redemption.expiresAt,
    },
    'Reward redeemed successfully',
  );
};

/**
 * Get my active redemptions
 */
export const getMyRedemptions = async (req: UserRequest, res: HttpResponse): Promise<void> => {
  const customerId = getCustomerId(req);

  if (!customerId) {
    respondError(res, 'Authentication required', 401);
    return;
  }

  const limit = parsePagination(req.query, 50).limit;
  const redemptions = await manageLoyaltyAdminUseCase.findCustomerRedemptions(customerId, limit);

  // Add reward details to each redemption
  const detailedRedemptions = await Promise.all(
    redemptions.map(async redemption => {
      const reward = await manageLoyaltyAdminUseCase.findRewardById(redemption.rewardId);
      return {
        id: redemption.redemptionId,
        redemptionCode: redemption.couponCode,
        pointsSpent: redemption.pointsSpent,
        status: redemption.status,
        createdAt: redemption.redeemedAt,
        expiresAt: redemption.expiresAt,
        reward: reward
          ? {
              name: reward.name,
              description: reward.description,
            }
          : undefined,
      };
    }),
  );

  respond(res, detailedRedemptions);
};
