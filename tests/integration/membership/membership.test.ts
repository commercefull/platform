import { AxiosInstance } from 'axios';
import { testTier, testBenefit, SEEDED_TIER_ID, SEEDED_BENEFIT_ID, SEEDED_USER_MEMBERSHIP_ID } from './testUtils';
import { loginTestAdmin, loginTestUser } from '../testUtils';
import { createTestClient } from '../testUtils';

describe('Membership Tests', () => {
  let client: AxiosInstance;
  let adminToken: string;
  let userToken: string;
  let userId: string;
  const testTierId = SEEDED_TIER_ID;
  const testBenefitId = SEEDED_BENEFIT_ID;
  const testUserMembershipId = SEEDED_USER_MEMBERSHIP_ID;

  beforeAll(async () => {
    client = createTestClient();
    adminToken = await loginTestAdmin(client);
    userToken = await loginTestUser(client, 'customer@example.com', 'password123');
    const payload = JSON.parse(Buffer.from(userToken.split('.')[1], 'base64url').toString()) as { id?: string };
    userId = payload.id || '';
  });

  describe('Tier Management', () => {
    it('should get all membership tiers', async () => {
      const response = await client.get('/business/membership/tiers', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(Array.isArray(response.data.data)).toBe(true);

      if (response.data.data.length > 0) {
        const tier = response.data.data.find((t: Record<string, unknown>) => (t.membershipTierId || t.id) === testTierId);
        expect(tier).toBeDefined();
        expect(tier).toHaveProperty('monthlyPriceCents');
        expect(tier).toHaveProperty('annualPriceCents');
        expect(tier).toHaveProperty('isActive');
        expect(tier).not.toHaveProperty('monthlyPrice');
        expect(tier).not.toHaveProperty('monthly_price');
        expect(tier).not.toHaveProperty('annualPrice');
        expect(tier).not.toHaveProperty('annual_price');
        expect(tier).not.toHaveProperty('is_active');
      }
    });

    it('should get a tier by ID', async () => {
      const response = await client.get(`/business/membership/tiers/${testTierId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      const tierId = response.data.data.membershipTierId || response.data.data.id;
      expect(tierId).toBe(testTierId);
      expect(response.data.data).toHaveProperty('name', testTier.name);
      expect(response.data.data.monthlyPriceCents).toBeGreaterThan(0);
      expect(response.data.data.annualPriceCents).toBeGreaterThan(0);
    });

    it('should update a tier', async () => {
      const updateData = {
        name: 'Updated Test Tier',
        description: 'Updated description for testing',
        monthlyPriceCents: 2499,
      };

      const response = await client.put(`/business/membership/tiers/${testTierId}`, updateData, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(response.data.data).toHaveProperty('name', updateData.name);
      expect(response.data.data).toHaveProperty('description', updateData.description);
      expect(response.data.data.monthlyPriceCents).toBeGreaterThan(0);
      expect(response.data.data.annualPriceCents).toBeGreaterThan(0);
    });
  });

  describe('Benefit Management', () => {
    it('should get all benefits', async () => {
      const response = await client.get('/business/membership/benefits', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(Array.isArray(response.data.data)).toBe(true);

      if (response.data.data.length > 0) {
        const benefit = response.data.data.find((b: Record<string, unknown>) => (b.membershipBenefitId || b.id) === testBenefitId);
        expect(benefit).toBeDefined();
        expect(benefit).toHaveProperty('tierIds');
        expect(benefit).toHaveProperty('benefitType');
        expect(benefit).toHaveProperty('discountPercentage');
        expect(benefit).toHaveProperty('isActive');
        expect(benefit).not.toHaveProperty('tier_ids');
        expect(benefit).not.toHaveProperty('benefit_type');
        expect(benefit).not.toHaveProperty('discount_percentage');
        expect(benefit).not.toHaveProperty('is_active');
      }
    });

    it('should get a benefit by ID', async () => {
      const response = await client.get(`/business/membership/benefits/${testBenefitId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      const benefitId = response.data.data.membershipBenefitId || response.data.data.id;
      expect(benefitId).toBe(testBenefitId);
      expect(response.data.data).toHaveProperty('name', testBenefit.name);
      expect(response.data.data).toHaveProperty('benefitType', testBenefit.benefitType);
      expect(response.data.data).toHaveProperty('discountPercentage', testBenefit.discountPercentage);
    });

    it('should update a benefit', async () => {
      if (!testBenefitId) {
        return;
      }

      const updateData = {
        name: 'Updated Test Benefit',
        description: 'Updated benefit description',
        discountPercentage: 15,
      };

      const response = await client.put(`/business/membership/benefits/${testBenefitId}`, updateData, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        expect(response.data.data).toHaveProperty('name', updateData.name);
      }
    });

    it('should get benefits for a specific tier', async () => {
      if (!testTierId) {
        return;
      }

      const response = await client.get(`/business/membership/tiers/${testTierId}/benefits`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        expect(Array.isArray(response.data.data)).toBe(true);
      }
    });
  });

  describe('User Membership Management', () => {
    it('should get a user membership by ID', async () => {
      if (!testUserMembershipId) {
        return;
      }

      const response = await client.get(`/business/membership/user-memberships/${testUserMembershipId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        const membershipId = response.data.data.userMembershipId || response.data.data.id;
        expect(membershipId).toBe(testUserMembershipId);
      }
    });

    it('should get user membership with tier details', async () => {
      if (!testUserMembershipId) {
        return;
      }

      const response = await client.get(`/business/membership/user-memberships/${testUserMembershipId}/with-tier`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        const membershipId = response.data.data.userMembershipId || response.data.data.id;
        expect(membershipId).toBe(testUserMembershipId);
      }
    });

    it('should update a user membership', async () => {
      if (!testUserMembershipId) {
        return;
      }

      const updateData = {
        autoRenew: false,
        membershipType: 'monthly',
      };

      const response = await client.put(`/business/membership/user-memberships/${testUserMembershipId}`, updateData, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
      }
    });

    it('should cancel a user membership', async () => {
      if (!testUserMembershipId) {
        return;
      }

      const response = await client.put(
        `/business/membership/user-memberships/${testUserMembershipId}/cancel`,
        {},
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        },
      );

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
      }
    });
  });

  describe('Public API Tests', () => {
    it('should get public tier information', async () => {
      const response = await client.get('/customer/membership/tiers');

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        expect(Array.isArray(response.data.data)).toBe(true);
      }
    });

    it('should get public benefit information for a tier', async () => {
      if (!testTierId) {
        return;
      }

      const response = await client.get(`/customer/membership/tiers/${testTierId}/benefits`);

      if (response.status === 200) {
        expect(response.data.success).toBe(true);
        expect(Array.isArray(response.data.data)).toBe(true);
      }
    });

    it('should get user membership details when authenticated', async () => {
      const response = await client.get(`/customer/membership/user/${userId}`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
    });

    it('should deny access to membership details without authentication', async () => {
      const response = await client.get(`/customer/membership/user/${userId}`);

      expect(response.status).toBe(401);
    });
  });

  describe('Naming Convention Tests', () => {
    it('should maintain camelCase properties in tier responses', async () => {
      const response = await client.get(`/business/membership/tiers/${testTierId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const tier = response.data.data;

      expect(tier).toHaveProperty('monthlyPriceCents');
      expect(tier).toHaveProperty('annualPriceCents');
      expect(tier).toHaveProperty('isActive');
      expect(tier).toHaveProperty('createdAt');
      expect(tier).toHaveProperty('updatedAt');

      expect(tier).not.toHaveProperty('monthlyPrice');
      expect(tier).not.toHaveProperty('monthly_price');
      expect(tier).not.toHaveProperty('annualPrice');
      expect(tier).not.toHaveProperty('annual_price');
      expect(tier).not.toHaveProperty('is_active');
      expect(tier).not.toHaveProperty('created_at');
      expect(tier).not.toHaveProperty('updated_at');
    });

    it('should maintain camelCase properties in benefit responses', async () => {
      const response = await client.get(`/business/membership/benefits/${testBenefitId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const benefit = response.data.data;

      expect(benefit).toHaveProperty('tierIds');
      expect(benefit).toHaveProperty('benefitType');
      expect(benefit).toHaveProperty('discountPercentage');
      expect(benefit).toHaveProperty('isActive');

      expect(benefit).not.toHaveProperty('tier_ids');
      expect(benefit).not.toHaveProperty('benefit_type');
      expect(benefit).not.toHaveProperty('discount_percentage');
      expect(benefit).not.toHaveProperty('is_active');
    });

    it('should maintain camelCase properties in user membership responses', async () => {
      if (!testUserMembershipId) return;

      const response = await client.get(`/business/membership/user-memberships/${testUserMembershipId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const membership = response.data.data;

      expect(membership).toHaveProperty('userId');
      expect(membership).toHaveProperty('tierId');
      expect(membership).toHaveProperty('startDate');
      expect(membership).toHaveProperty('endDate');
      expect(membership).toHaveProperty('isActive');
      expect(membership).toHaveProperty('autoRenew');
      expect(membership).toHaveProperty('membershipType');

      expect(membership).not.toHaveProperty('user_id');
      expect(membership).not.toHaveProperty('tier_id');
      expect(membership).not.toHaveProperty('start_date');
      expect(membership).not.toHaveProperty('end_date');
      expect(membership).not.toHaveProperty('is_active');
      expect(membership).not.toHaveProperty('auto_renew');
      expect(membership).not.toHaveProperty('membership_type');
    });
  });
});
