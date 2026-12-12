/**
 * Customer Repository Implementation
 * PostgreSQL implementation using camelCase column names (matching migrations)
 */

import { query, queryOne } from '../../../../libs/db';
import { generateUUID } from '../../../../libs/uuid';
import { CustomerRepository as ICustomerRepository, CustomerFilters } from '../../domain/repositories/CustomerRepository';
import { Customer, CustomerAddress } from '../../../../libs/db/types';
import { CustomerAddressNotFoundError, CustomerValidationError } from '../../domain/errors/CustomerErrors';
import { PaginationOptions, PaginatedResult } from 'libs/types/pagination';
import type { Customer as DbCustomer, CustomerAddress as DbCustomerAddress } from '../../../../libs/db/types';
import { buildOrderClause } from '../../../../libs/db/searchHelpers';
import { keysetPredicate, nextCursorFor } from '../../../../libs/db/pagination';

import { CUSTOMER_ADDRESS_COLUMNS, CUSTOMER_COLUMNS } from 'libs/db/columns';
// ORDER BY cannot be parameterized — sort keys must come from this allowlist (SEC-01).
const CUSTOMER_SORTABLE_COLUMNS = ['email', 'firstName', 'lastName', 'createdAt', 'updatedAt'] as const;

export class CustomerRepo implements ICustomerRepository {
  async findById(customerId: string): Promise<Customer | null> {
    return await queryOne<DbCustomer>(
      'SELECT "customerId", "createdAt", "updatedAt", "deletedAt", "email", "firstName", "lastName", "password", "phone", "dateOfBirth", "gender", "avatarUrl", "isActive", "isVerified", "emailVerified", "phoneVerified", "lastLoginAt", "failedLoginAttempts", "lockedUntil", "preferredLocaleId", "preferredCurrencyId", "homeMarketId", "timezone", "referralSource", "referralCode", "referredBy", "acceptsMarketing", "marketingPreferences", "tags", "note", "externalId", "externalSource", "taxExempt", "taxExemptionCertificate", "passwordResetToken", "passwordResetExpires", "verificationToken", "agreeToTerms" FROM "customer" WHERE "customerId" = $1 AND "deletedAt" IS NULL',
      [customerId],
    );
  }

  async findByEmail(email: string): Promise<Customer | null> {
    return await queryOne<DbCustomer>(
      'SELECT "customerId", "createdAt", "updatedAt", "deletedAt", "email", "firstName", "lastName", "password", "phone", "dateOfBirth", "gender", "avatarUrl", "isActive", "isVerified", "emailVerified", "phoneVerified", "lastLoginAt", "failedLoginAttempts", "lockedUntil", "preferredLocaleId", "preferredCurrencyId", "homeMarketId", "timezone", "referralSource", "referralCode", "referredBy", "acceptsMarketing", "marketingPreferences", "tags", "note", "externalId", "externalSource", "taxExempt", "taxExemptionCertificate", "passwordResetToken", "passwordResetExpires", "verificationToken", "agreeToTerms" FROM "customer" WHERE "email" = $1 AND "deletedAt" IS NULL',
      [email],
    );
  }

  async findByPhone(phone: string): Promise<Customer | null> {
    return await queryOne<DbCustomer>(
      'SELECT "customerId", "createdAt", "updatedAt", "deletedAt", "email", "firstName", "lastName", "password", "phone", "dateOfBirth", "gender", "avatarUrl", "isActive", "isVerified", "emailVerified", "phoneVerified", "lastLoginAt", "failedLoginAttempts", "lockedUntil", "preferredLocaleId", "preferredCurrencyId", "homeMarketId", "timezone", "referralSource", "referralCode", "referredBy", "acceptsMarketing", "marketingPreferences", "tags", "note", "externalId", "externalSource", "taxExempt", "taxExemptionCertificate", "passwordResetToken", "passwordResetExpires", "verificationToken", "agreeToTerms" FROM "customer" WHERE "phone" = $1 AND "deletedAt" IS NULL',
      [phone],
    );
  }

  async findAll(filters?: CustomerFilters, pagination?: PaginationOptions): Promise<PaginatedResult<Customer>> {
    const limit = pagination?.limit || 20;
    const offset = pagination?.offset || 0;
    const orderClause = buildOrderClause(pagination?.orderBy, pagination?.orderDirection, CUSTOMER_SORTABLE_COLUMNS, 'createdAt');

    const { whereClause, params } = this.buildWhereClause(filters);

    if (pagination?.cursor) {
      const rows = await query<DbCustomer[]>(
        `SELECT ${CUSTOMER_COLUMNS} FROM "customer" ${whereClause}${keysetPredicate('customerId', params.length + 1)}
         ORDER BY "customerId" DESC
         LIMIT $${params.length + 2}`,
        [...params, pagination.cursor, limit],
      );
      const data = rows || [];
      return {
        data,
        total: -1,
        limit,
        offset: 0,
        hasMore: data.length === limit,
        length: data.length,
        nextCursor: nextCursorFor(data, c => c.customerId, limit),
      };
    }

    const countResult = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "customer" ${whereClause}`, params);
    const total = parseInt(countResult?.count || '0');

    const rows = await query<DbCustomer[]>(
      `SELECT ${CUSTOMER_COLUMNS} FROM "customer" ${whereClause}
       ORDER BY ${orderClause}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );

    return { data: rows || [], total, limit, offset, hasMore: offset + (rows?.length || 0) < total, length: total };
  }

  async save(customer: Customer): Promise<Customer> {
    const existing = await queryOne<{ customerId: string }>('SELECT "customerId" FROM "customer" WHERE "customerId" = $1', [
      customer.customerId,
    ]);

    if (existing) {
      await this.updateCustomerRow(customer);
    } else {
      await this.insertCustomerRow(customer);
    }

    return customer;
  }

  private async updateCustomerRow(customer: Customer): Promise<void> {
    await query(
      `UPDATE "customer" SET
        "email" = $1, "firstName" = $2, "lastName" = $3, "phone" = $4,
        "dateOfBirth" = $5, "isActive" = $6, "isVerified" = $7,
        "emailVerified" = $8, "phoneVerified" = $9, "lastLoginAt" = $10,
        "timezone" = $11, "acceptsMarketing" = $12, "tags" = $13, "note" = $14,
        "taxExempt" = $15, "updatedAt" = $16, "homeMarketId" = $18
      WHERE "customerId" = $17`,
      [
        customer.email,
        customer.firstName,
        customer.lastName,
        customer.phone || null,
        customer.dateOfBirth ? new Date(customer.dateOfBirth).toISOString() : null,
        customer.isActive,
        customer.isVerified,
        customer.emailVerified,
        customer.phoneVerified,
        customer.lastLoginAt ? new Date(customer.lastLoginAt).toISOString() : null,
        customer.timezone || null,
        customer.acceptsMarketing,
        customer.tags ? JSON.stringify(customer.tags) : null,
        customer.note || null,
        customer.taxExempt,
        new Date().toISOString(),
        customer.customerId,
        customer.homeMarketId || null,
      ],
    );
  }

  private async insertCustomerRow(customer: Customer): Promise<void> {
    const now = new Date().toISOString();
    await query(
      `INSERT INTO "customer" (
        "customerId", "email", "firstName", "lastName", "password", "phone",
        "dateOfBirth", "isActive", "isVerified", "emailVerified", "phoneVerified",
        "timezone", "acceptsMarketing", "tags", "note", "taxExempt", "homeMarketId",
        "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        customer.customerId,
        customer.email,
        customer.firstName,
        customer.lastName,
        customer.password || '',
        customer.phone || null,
        customer.dateOfBirth ? new Date(customer.dateOfBirth).toISOString() : null,
        customer.isActive,
        customer.isVerified,
        customer.emailVerified,
        customer.phoneVerified,
        customer.timezone || null,
        customer.acceptsMarketing,
        customer.tags ? JSON.stringify(customer.tags) : null,
        customer.note || null,
        customer.taxExempt,
        customer.homeMarketId || null,
        now,
        now,
      ],
    );
  }

  async delete(customerId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "customer" SET "deletedAt" = $1, "isActive" = false, "updatedAt" = $1 WHERE "customerId" = $2', [now, customerId]);
  }

  async count(filters?: CustomerFilters): Promise<number> {
    const { whereClause, params } = this.buildWhereClause(filters);
    const result = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "customer" ${whereClause}`, params);
    return parseInt(result?.count || '0');
  }

  async updateLastLogin(customerId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "customer" SET "lastLoginAt" = $1, "failedLoginAttempts" = 0, "updatedAt" = $1 WHERE "customerId" = $2', [
      now,
      customerId,
    ]);
  }

  async incrementLoginCount(customerId: string): Promise<void> {
    await query('UPDATE "customer" SET "failedLoginAttempts" = "failedLoginAttempts" + 1 WHERE "customerId" = $1', [customerId]);
  }

  async verifyEmail(customerId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "customer" SET "emailVerified" = true, "isVerified" = true, "updatedAt" = $1 WHERE "customerId" = $2', [
      now,
      customerId,
    ]);
  }

  async verifyPhone(customerId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "customer" SET "phoneVerified" = true, "updatedAt" = $1 WHERE "customerId" = $2', [now, customerId]);
  }

  // Address methods
  async getAddresses(customerId: string): Promise<CustomerAddress[]> {
    const rows = await query<DbCustomerAddress[]>(
      'SELECT "customerAddressId", "createdAt", "updatedAt", "customerId", "firstName", "lastName", "company", "addressLine1", "addressLine2", "city", "state", "postalCode", "dependentLocality", "sortingCode", "addressLines", "country", "phone", "email", "isDefault", "isDefaultBilling", "isDefaultShipping", "addressType", "isVerified", "verifiedAt", "verificationData", "additionalInfo", "latitude", "longitude", "name" FROM "customerAddress" WHERE "customerId" = $1 ORDER BY "isDefault" DESC, "createdAt" ASC',
      [customerId],
    );
    return rows || [];
  }

  async getDefaultShippingAddress(customerId: string): Promise<CustomerAddress | null> {
    return await queryOne<DbCustomerAddress>(
      `SELECT ${CUSTOMER_ADDRESS_COLUMNS} FROM "customerAddress" WHERE "customerId" = $1 AND "addressType" = 'shipping' AND "isDefault" = true`,
      [customerId],
    );
  }

  async getDefaultBillingAddress(customerId: string): Promise<CustomerAddress | null> {
    return await queryOne<DbCustomerAddress>(
      `SELECT ${CUSTOMER_ADDRESS_COLUMNS} FROM "customerAddress" WHERE "customerId" = $1 AND "addressType" = 'billing' AND "isDefault" = true`,
      [customerId],
    );
  }

  async saveAddress(address: CustomerAddress): Promise<CustomerAddress> {
    const existing = await queryOne<{ customerId: string }>('SELECT "customerId" FROM "customerAddress" WHERE "customerAddressId" = $1', [
      address.customerAddressId,
    ]);

    if (existing) {
      return this.saveAddressForCustomer(existing.customerId, address);
    }

    throw new CustomerValidationError('Cannot save new address without customerId. Use addAddress method instead.');
  }

  private async saveAddressForCustomer(customerId: string, address: CustomerAddress): Promise<CustomerAddress> {
    const now = new Date().toISOString();

    const existing = await queryOne<{ customerAddressId: string }>(
      'SELECT "customerAddressId" FROM "customerAddress" WHERE "customerAddressId" = $1',
      [address.customerAddressId],
    );

    if (existing) {
      await query(
        `UPDATE "customerAddress" SET
          "firstName" = $1, "lastName" = $2, "company" = $3, "addressLine1" = $4,
          "addressLine2" = $5, "city" = $6, "state" = $7, "postalCode" = $8,
          "country" = $9, "phone" = $10, "addressType" = $11,
          "isDefault" = $12, "updatedAt" = $13
        WHERE "customerAddressId" = $14`,
        [
          address.firstName,
          address.lastName,
          address.company || null,
          address.addressLine1,
          address.addressLine2 || null,
          address.city,
          address.state,
          address.postalCode,
          address.country,
          address.phone || null,
          address.addressType,
          address.isDefault,
          now,
          address.customerAddressId,
        ],
      );
    } else {
      await query(
        `INSERT INTO "customerAddress" (
          "customerAddressId", "customerId", "firstName", "lastName", "company",
          "addressLine1", "addressLine2", "city", "state", "postalCode",
          "country", "phone", "addressType", "isDefault",
          "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          address.customerAddressId,
          customerId,
          address.firstName,
          address.lastName,
          address.company || null,
          address.addressLine1,
          address.addressLine2 || null,
          address.city,
          address.state,
          address.postalCode,
          address.country,
          address.phone || null,
          address.addressType,
          address.isDefault,
          now,
          now,
        ],
      );
    }

    return address;
  }

  async deleteAddress(addressId: string): Promise<void> {
    await query('DELETE FROM "customerAddress" WHERE "customerAddressId" = $1', [addressId]);
  }

  async addAddress(customerId: string, address: CustomerAddress): Promise<CustomerAddress> {
    return this.saveAddressForCustomer(customerId, address);
  }

  async updateAddress(addressId: string, updates: Partial<CustomerAddress>): Promise<CustomerAddress> {
    const existing = await queryOne<DbCustomerAddress>(
      'SELECT "customerAddressId", "createdAt", "updatedAt", "customerId", "firstName", "lastName", "company", "addressLine1", "addressLine2", "city", "state", "postalCode", "dependentLocality", "sortingCode", "addressLines", "country", "phone", "email", "isDefault", "isDefaultBilling", "isDefaultShipping", "addressType", "isVerified", "verifiedAt", "verificationData", "additionalInfo", "latitude", "longitude", "name" FROM "customerAddress" WHERE "customerAddressId" = $1',
      [addressId],
    );
    if (!existing) throw new CustomerAddressNotFoundError(addressId);

    const merged = { ...existing, ...updates };
    return this.saveAddressForCustomer(existing.customerId, merged);
  }

  async setDefaultAddress(customerId: string, addressId: string, addressType: 'shipping' | 'billing'): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "customerAddress" SET "isDefault" = false, "updatedAt" = $1 WHERE "customerId" = $2 AND "addressType" = $3', [
      now,
      customerId,
      addressType,
    ]);
    await query('UPDATE "customerAddress" SET "isDefault" = true, "updatedAt" = $1 WHERE "customerAddressId" = $2', [now, addressId]);
  }

  // Query methods
  async findByGroup(groupId: string, pagination?: PaginationOptions): Promise<PaginatedResult<Customer>> {
    return this.findAll({ groupId }, pagination);
  }

  async findByTag(tag: string, pagination?: PaginationOptions): Promise<PaginatedResult<Customer>> {
    return this.findAll({ tags: [tag] }, pagination);
  }

  async search(queryStr: string, pagination?: PaginationOptions): Promise<PaginatedResult<Customer>> {
    return this.findAll({ search: queryStr }, pagination);
  }

  async getCustomerGroups(customerId: string): Promise<Array<{ groupId: string; name: string }>> {
    const rows = await query<{ customerGroupId: string; name: string }[]>(
      `SELECT cg."customerGroupId", cg.name FROM "customerGroup" cg
       JOIN "customerGroupMembership" cgm ON cgm."customerGroupId" = cg."customerGroupId"
       WHERE cgm."customerId" = $1`,
      [customerId],
    );
    return (rows || []).map(row => ({ groupId: row.customerGroupId, name: row.name }));
  }

  async getPasswordHash(customerId: string): Promise<string | null> {
    const row = await queryOne<{ password: string }>('SELECT "password" FROM "customer" WHERE "customerId" = $1', [customerId]);
    return row?.password || null;
  }

  async updatePasswordHash(customerId: string, passwordHash: string): Promise<void> {
    await query('UPDATE "customer" SET "password" = $1, "updatedAt" = $2 WHERE "customerId" = $3', [
      passwordHash,
      new Date().toISOString(),
      customerId,
    ]);
  }

  async recordFailedLogin(customerId: string): Promise<void> {
    await query('UPDATE "customer" SET "failedLoginAttempts" = "failedLoginAttempts" + 1 WHERE "customerId" = $1', [customerId]);
  }

  async updatePassword(customerId: string, passwordHash: string): Promise<void> {
    await this.updatePasswordHash(customerId, passwordHash);
  }

  async recordLogin(customerId: string): Promise<void> {
    await this.updateLastLogin(customerId);
  }

  // Group methods
  async getCustomerGroupIds(customerId: string): Promise<string[]> {
    const rows = await query<{ customerGroupId: string }[]>(
      'SELECT "customerGroupId" FROM "customerGroupMembership" WHERE "customerId" = $1',
      [customerId],
    );
    return (rows || []).map(row => row.customerGroupId);
  }

  async addToGroup(customerId: string, groupId: string): Promise<void> {
    const now = new Date().toISOString();
    await query(
      `INSERT INTO "customerGroupMembership" ("customerGroupMembershipId", "customerId", "customerGroupId", "createdAt")
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [generateUUID(), customerId, groupId, now],
    );
  }

  async removeFromGroup(customerId: string, groupId: string): Promise<void> {
    await query('DELETE FROM "customerGroupMembership" WHERE "customerId" = $1 AND "customerGroupId" = $2', [customerId, groupId]);
  }

  private buildWhereClause(filters?: CustomerFilters): { whereClause: string; params: unknown[] } {
    const conditions: string[] = ['"deletedAt" IS NULL'];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (filters?.status) {
      const isActive = filters.status === 'active';
      conditions.push(`"isActive" = $${paramIndex++}`);
      params.push(isActive);
    }
    if (filters?.isVerified !== undefined) {
      conditions.push(`"isVerified" = $${paramIndex++}`);
      params.push(filters.isVerified);
    }
    if (filters?.search) {
      conditions.push(
        `("email" ILIKE $${paramIndex} OR "firstName" ILIKE $${paramIndex} OR "lastName" ILIKE $${paramIndex} OR "phone" ILIKE $${paramIndex})`,
      );
      params.push(`%${filters.search}%`);
      paramIndex++;
    }
    if (filters?.groupId) {
      conditions.push(`"customerId" IN (SELECT "customerId" FROM "customerGroupMembership" WHERE "customerGroupId" = $${paramIndex})`);
      params.push(filters.groupId);
    }

    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }
}

export default new CustomerRepo();
