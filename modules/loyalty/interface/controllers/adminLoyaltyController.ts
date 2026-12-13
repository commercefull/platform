import { jsonResponse, redirectResponse } from 'libs/apiResponse';
/**
 * Loyalty Controller
 * Handles loyalty programs, points, rewards, and redemptions for the Admin Hub
 */

import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { logger } from '../../../../libs/logger';
import { manageLoyaltyAdminUseCase } from '../../application/wired';
import { adminRespond } from '../../../../libs/adminRespond';
import { parsePagination } from 'libs/validation';

// ============================================================================
// Loyalty Tiers Management
// ============================================================================

export const listLoyaltyTiers = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const includeInactive = req.query.includeInactive === 'true';

  const tiers = await manageLoyaltyAdminUseCase.findAllTiers(includeInactive);

  adminRespond(req, res, 'programs/loyalty/tiers/index', {
    pageName: 'Loyalty Tiers',
    tiers,
    filters: { includeInactive },
    success: req.query.success || null,
  });
};

// ============================================================================
// Loyalty Rewards Management
// ============================================================================

export const listLoyaltyRewards = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const includeInactive = req.query.includeInactive === 'true';

  const rewards = await manageLoyaltyAdminUseCase.findAllRewards(includeInactive);

  adminRespond(req, res, 'programs/loyalty/rewards/index', {
    pageName: 'Loyalty Rewards',
    rewards,
    filters: { includeInactive },

    success: req.query.success || null,
  });
};

export const createLoyaltyRewardForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'programs/loyalty/rewards/create', {
    pageName: 'Create Loyalty Reward',
  });
};

export const createLoyaltyReward = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { name, description, pointsCost, discountAmountCents, discountPercent, discountCode, freeShipping, productIds, expiresAt } =
      body as {
        name: string;
        description?: string;
        pointsCost: string;
        discountAmountCents?: string;
        discountPercent?: string;
        discountCode?: string;
        freeShipping?: string;
        productIds?: string;
        expiresAt?: string;
      };

    const reward = await manageLoyaltyAdminUseCase.createReward({
      name,
      description: description || undefined,
      pointsCost: parseInt(pointsCost),
      discountAmountCents: discountAmountCents ? parseFloat(discountAmountCents) : undefined,
      discountPercent: discountPercent ? parseFloat(discountPercent) : undefined,
      discountCode: discountCode || undefined,
      freeShipping: freeShipping === 'true',
      productIds: productIds ? JSON.parse(productIds) : undefined,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });

    redirectResponse(res, `/admin/loyalty/rewards/${reward.rewardId}?success=Loyalty reward created successfully`);
  } catch (error: unknown) {
    logger.warn('Error:', error);

    adminRespond(req, res, 'programs/loyalty/rewards/create', {
      pageName: 'Create Loyalty Reward',
      error: (error as Error).message || 'Failed to create loyalty reward',
      formData: req.body as HttpRequestBody,
    });
  }
};

export const viewLoyaltyReward = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { rewardId } = req.params;

  const reward = await manageLoyaltyAdminUseCase.findRewardById(rewardId);

  if (!reward) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Loyalty reward not found',
    });
    return;
  }

  adminRespond(req, res, 'programs/loyalty/rewards/view', {
    pageName: `Reward: ${reward.name}`,
    reward,

    success: req.query.success || null,
  });
};

export const editLoyaltyRewardForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { rewardId } = req.params;

  const reward = await manageLoyaltyAdminUseCase.findRewardById(rewardId);

  if (!reward) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Loyalty reward not found',
    });
    return;
  }

  adminRespond(req, res, 'programs/loyalty/rewards/edit', {
    pageName: `Edit: ${reward.name}`,
    reward,
  });
};

export const updateLoyaltyReward = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { rewardId } = req.params;
  const updates: Record<string, unknown> = {};

  const body = req.body as HttpRequestBody;
  const {
    name,
    description,
    pointsCost,
    discountAmountCents,
    discountPercent,
    discountCode,
    freeShipping,
    productIds,
    expiresAt,
    isActive,
  } = body as {
    name?: string;
    description?: string;
    pointsCost?: string;
    discountAmountCents?: string;
    discountPercent?: string;
    discountCode?: string;
    freeShipping?: string;
    productIds?: string;
    expiresAt?: string;
    isActive?: string;
  };

  const transforms: Record<string, (v: string | undefined) => unknown> = {
    name: v => v,
    description: v => v || undefined,
    pointsCost: v => parseInt(v as string),
    discountAmountCents: v => (v ? parseFloat(v) : undefined),
    discountPercent: v => (v ? parseFloat(v) : undefined),
    discountCode: v => v || undefined,
    freeShipping: v => v === 'true',
    productIds: v => (v ? JSON.parse(v) : undefined),
    expiresAt: v => (v ? new Date(v) : undefined),
    isActive: v => v !== 'false',
  };
  const fields = {
    name,
    description,
    pointsCost,
    discountAmountCents,
    discountPercent,
    discountCode,
    freeShipping,
    productIds,
    expiresAt,
    isActive,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) updates[key] = transforms[key](value);
  }

  const _reward = await manageLoyaltyAdminUseCase.updateReward(rewardId, updates);

  redirectResponse(res, `/admin/loyalty/rewards/${rewardId}?success=Loyalty reward updated successfully`);
};

export const deleteLoyaltyReward = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { rewardId } = req.params;

  await manageLoyaltyAdminUseCase.deleteReward(rewardId);

  jsonResponse(res, 200, { success: true, message: 'Loyalty reward deleted successfully' });
};

// ============================================================================
// Customer Loyalty Management
// ============================================================================

export const listCustomerLoyalty = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.query.customerId as string;
  const limit = parsePagination(req.query, 50).limit;
  const offset = parsePagination(req.query, 20).offset;

  // Get all customer points (would need to implement search/filter)
  // For now, this is a placeholder

  adminRespond(req, res, 'programs/loyalty/customers/index', {
    pageName: 'Customer Loyalty',
    customers: [], // Would need implementation
    filters: { customerId },
    pagination: { limit, offset },

    success: req.query.success || null,
  });
};

export const viewCustomerLoyalty = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;

  const pointsData = await manageLoyaltyAdminUseCase.findCustomerPointsWithTier(customerId);
  const transactions = await manageLoyaltyAdminUseCase.findCustomerTransactions(customerId, 20);
  const redemptions = await manageLoyaltyAdminUseCase.findCustomerRedemptions(customerId, 20);

  if (!pointsData) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Customer loyalty account not found',
    });
    return;
  }

  adminRespond(req, res, 'programs/loyalty/customers/view', {
    pageName: `Loyalty: ${customerId}`,
    pointsData,
    transactions,
    redemptions,

    success: req.query.success || null,
  });
};

// ============================================================================
// Loyalty Analytics
// ============================================================================

export const loyaltyAnalytics = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  // Get basic analytics (would need to implement proper analytics queries)
  const stats = {
    totalMembers: 0,
    totalPointsIssued: 0,
    totalPointsRedeemed: 0,
    totalRedemptions: 0,
    avgPointsPerMember: 0,
    topRewards: [],
    recentTransactions: [],
  };

  adminRespond(req, res, 'programs/loyalty/analytics/index', {
    pageName: 'Loyalty Analytics',
    stats,
  });
};
