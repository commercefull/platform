/**
 * Supplier Repository
 * Manages supplier data with CRUD operations
 */

import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { SupplierCodeAlreadyExistsError, FailedToCreateSupplierError, SupplierValidationError } from '../../domain/errors/SupplierErrors';
import type { Supplier as DbSupplier } from '../../../../libs/db/types';

import { SUPPLIER_COLUMNS } from 'libs/db/columns';
// ============================================================================
// Table Constants
// ============================================================================

// ============================================================================
// Types
// ============================================================================

export type SupplierStatus = 'active' | 'inactive' | 'pending' | 'suspended' | 'blacklisted';

type Supplier = DbSupplier;

export type SupplierCreateParams = Omit<Supplier, 'supplierId' | 'createdAt' | 'updatedAt'>;
export type SupplierUpdateParams = Partial<Omit<Supplier, 'supplierId' | 'code' | 'createdAt' | 'updatedAt'>>;

export interface SupplierFilters {
  status?: SupplierStatus;
  isActive?: boolean;
  isApproved?: boolean;
  minRating?: number;
  category?: string;
  tag?: string;
  currency?: string;
}

// `||`-style defaulting kept out of the create params to keep complexity low.
function fallback<T, D>(value: T | undefined | null, defaultValue: D): T | D {
  return value || defaultValue;
}
function nvl<T, D>(value: T | undefined | null, defaultValue: D): T | D {
  return value ?? defaultValue;
}

function supplierInsertValues(params: SupplierCreateParams, now: string): unknown[] {
  return [
    params.name,
    params.code,
    fallback(params.description, null),
    fallback(params.website, null),
    fallback(params.email, null),
    fallback(params.phone, null),
    nvl(params.isActive, true),
    nvl(params.isApproved, false),
    fallback(params.status, 'pending'),
    fallback(params.rating, null),
    fallback(params.taxId, null),
    fallback(params.paymentTerms, null),
    fallback(params.paymentMethod, null),
    fallback(params.currencyCode, 'USD'),
    fallback(params.minOrderValueCents, null),
    fallback(params.leadTime, null),
    fallback(params.notes, null),
    fallback(params.categories, null),
    fallback(params.tags, null),
    params.customFields ? JSON.stringify(params.customFields) : null,
    fallback(params.organizationId, null),
    now,
    now,
  ];
}

class SupplierRepo {
  /**
   * Find supplier by ID
   */
  async findById(supplierId: string): Promise<Supplier | null> {
    return await queryOne<DbSupplier>(`SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE "supplierId" = $1`, [supplierId]);
  }

  /**
   * Find supplier by code
   */
  async findByCode(code: string): Promise<Supplier | null> {
    return await queryOne<DbSupplier>(`SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE "code" = $1`, [code]);
  }

  /**
   * Find all suppliers
   */
  async findAll(activeOnly: boolean = false, approvedOnly: boolean = false): Promise<Supplier[]> {
    let sql = `SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE 1=1`;

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    if (approvedOnly) {
      sql += ` AND "isApproved" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbSupplier[]>(sql);
    return results || [];
  }

  /**
   * Find suppliers with filters
   */
  async findWithFilters(filters: SupplierFilters, limit: number = 50, offset: number = 0): Promise<Supplier[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (filters.status) {
      conditions.push(`"status" = $${paramIndex++}`);
      params.push(filters.status);
    }

    if (filters.isActive !== undefined) {
      conditions.push(`"isActive" = $${paramIndex++}`);
      params.push(filters.isActive);
    }

    if (filters.isApproved !== undefined) {
      conditions.push(`"isApproved" = $${paramIndex++}`);
      params.push(filters.isApproved);
    }

    if (filters.minRating) {
      conditions.push(`"rating" >= $${paramIndex++}`);
      params.push(filters.minRating);
    }

    if (filters.category) {
      conditions.push(`$${paramIndex++} = ANY("categories")`);
      params.push(filters.category);
    }

    if (filters.tag) {
      conditions.push(`$${paramIndex++} = ANY("tags")`);
      params.push(filters.tag);
    }

    if (filters.currency) {
      conditions.push(`"currencyCode" = $${paramIndex++}`);
      params.push(filters.currency);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    params.push(limit, offset);

    const results = await query<DbSupplier[]>(
      `SELECT ${SUPPLIER_COLUMNS} FROM "supplier" 
       ${whereClause}
       ORDER BY "name" ASC 
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params,
    );

    return results || [];
  }

  /**
   * Find suppliers by status
   */
  async findByStatus(status: SupplierStatus): Promise<Supplier[]> {
    const results = await query<DbSupplier[]>(`SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE "status" = $1 ORDER BY "name" ASC`, [
      status,
    ]);
    return results || [];
  }

  /**
   * Find approved suppliers
   */
  async findApproved(): Promise<Supplier[]> {
    const results = await query<DbSupplier[]>(
      `SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE "isApproved" = true AND "isActive" = true 
       ORDER BY "name" ASC`,
      [],
    );
    return results || [];
  }

  /**
   * Find suppliers by category
   */
  async findByCategory(category: string): Promise<Supplier[]> {
    const results = await query<DbSupplier[]>(
      `SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE $1 = ANY("categories") AND "isActive" = true
       ORDER BY "name" ASC`,
      [category],
    );
    return results || [];
  }

  /**
   * Create supplier
   */
  async create(params: SupplierCreateParams): Promise<Supplier> {
    const now = unixTimestamp();

    // Check if code already exists
    const existing = await this.findByCode(params.code);
    if (existing) {
      throw new SupplierCodeAlreadyExistsError(params.code);
    }

    const result = await queryOne<DbSupplier>(
      `INSERT INTO "supplier" (
        "name", "code", "description", "website", "email", "phone",
        "isActive", "isApproved", "status", "rating", "taxId",
        "paymentTerms", "paymentMethod", "currencyCode", "minOrderValueCents", "leadTime",
        "notes", "categories", "tags", "customFields", "organizationId",
        "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
      )
      RETURNING *`,
      supplierInsertValues(params, now),
    );

    if (!result) {
      throw new FailedToCreateSupplierError();
    }

    return result;
  }

  /**
   * Update supplier
   */
  async update(supplierId: string, params: SupplierUpdateParams): Promise<Supplier | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    const columnMap: Record<string, string> = { currency: 'currencyCode' };
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${columnMap[key] ?? key}" = $${paramIndex++}`);
        values.push(key === 'customFields' && value ? JSON.stringify(value) : value);
      }
    });

    if (updateFields.length === 0) {
      return this.findById(supplierId);
    }

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp());
    values.push(supplierId);

    const result = await queryOne<DbSupplier>(
      `UPDATE "supplier" 
       SET ${updateFields.join(', ')}
       WHERE "supplierId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result;
  }

  /**
   * Update supplier status
   */
  async updateStatus(supplierId: string, status: SupplierStatus): Promise<Supplier | null> {
    return this.update(supplierId, { status });
  }

  /**
   * Approve supplier
   */
  async approve(supplierId: string): Promise<Supplier | null> {
    return this.update(supplierId, { isApproved: true, status: 'active' });
  }

  /**
   * Suspend supplier
   */
  async suspend(supplierId: string): Promise<Supplier | null> {
    return this.update(supplierId, { status: 'suspended', isActive: false });
  }

  /**
   * Blacklist supplier
   */
  async blacklist(supplierId: string): Promise<Supplier | null> {
    return this.update(supplierId, { status: 'blacklisted', isActive: false, isApproved: false });
  }

  /**
   * Activate supplier
   */
  async activate(supplierId: string): Promise<Supplier | null> {
    return this.update(supplierId, { isActive: true, status: 'active' });
  }

  /**
   * Deactivate supplier
   */
  async deactivate(supplierId: string): Promise<Supplier | null> {
    return this.update(supplierId, { isActive: false, status: 'inactive' });
  }

  /**
   * Update supplier rating
   */
  async updateRating(supplierId: string, rating: number): Promise<Supplier | null> {
    if (rating < 0 || rating > 5) {
      throw new SupplierValidationError('Rating must be between 0 and 5');
    }

    return this.update(supplierId, { rating: String(rating) });
  }

  /**
   * Add category to supplier
   */
  async addCategory(supplierId: string, category: string): Promise<Supplier | null> {
    const result = await queryOne<DbSupplier>(
      `UPDATE "supplier" 
       SET "categories" = array_append("categories", $1), "updatedAt" = $2
       WHERE "supplierId" = $3
       RETURNING *`,
      [category, unixTimestamp(), supplierId],
    );

    return result;
  }

  /**
   * Remove category from supplier
   */
  async removeCategory(supplierId: string, category: string): Promise<Supplier | null> {
    const result = await queryOne<DbSupplier>(
      `UPDATE "supplier" 
       SET "categories" = array_remove("categories", $1), "updatedAt" = $2
       WHERE "supplierId" = $3
       RETURNING *`,
      [category, unixTimestamp(), supplierId],
    );

    return result;
  }

  /**
   * Add tag to supplier
   */
  async addTag(supplierId: string, tag: string): Promise<Supplier | null> {
    const result = await queryOne<DbSupplier>(
      `UPDATE "supplier" 
       SET "tags" = array_append("tags", $1), "updatedAt" = $2
       WHERE "supplierId" = $3
       RETURNING *`,
      [tag, unixTimestamp(), supplierId],
    );

    return result;
  }

  /**
   * Remove tag from supplier
   */
  async removeTag(supplierId: string, tag: string): Promise<Supplier | null> {
    const result = await queryOne<DbSupplier>(
      `UPDATE "supplier" 
       SET "tags" = array_remove("tags", $1), "updatedAt" = $2
       WHERE "supplierId" = $3
       RETURNING *`,
      [tag, unixTimestamp(), supplierId],
    );

    return result;
  }

  /**
   * Delete supplier
   */
  async delete(supplierId: string): Promise<boolean> {
    // Clean up purchase order items first, then purchase orders, to avoid FK constraint violations
    await query(
      `DELETE FROM "supplierPurchaseOrderItem" WHERE "supplierPurchaseOrderId" IN (SELECT "supplierPurchaseOrderId" FROM "supplierPurchaseOrder" WHERE "supplierId" = $1)`,
      [supplierId],
    );
    await query(`DELETE FROM "supplierPurchaseOrder" WHERE "supplierId" = $1`, [supplierId]);

    const result = await queryOne<{ supplierId: string }>(`DELETE FROM "supplier" WHERE "supplierId" = $1 RETURNING "supplierId"`, [
      supplierId,
    ]);

    return !!result;
  }

  /**
   * Count suppliers
   */
  async count(filters?: SupplierFilters): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM "supplier"`;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (filters) {
      if (filters.status) {
        conditions.push(`"status" = $${paramIndex++}`);
        params.push(filters.status);
      }
      if (filters.isActive !== undefined) {
        conditions.push(`"isActive" = $${paramIndex++}`);
        params.push(filters.isActive);
      }
      if (filters.isApproved !== undefined) {
        conditions.push(`"isApproved" = $${paramIndex}`);
        params.push(filters.isApproved);
      }
    }

    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    const result = await queryOne<{ count: string }>(sql, params);

    return result ? parseInt(result.count, 10) : 0;
  }

  /**
   * Search suppliers by name or description
   */
  async search(searchTerm: string, activeOnly: boolean = true): Promise<Supplier[]> {
    let sql = `SELECT ${SUPPLIER_COLUMNS} FROM "supplier" WHERE ("name" ILIKE $1 OR "description" ILIKE $1 OR "code" ILIKE $1)`;
    const params: unknown[] = [`%${searchTerm}%`];

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbSupplier[]>(sql, params);
    return results || [];
  }

  /**
   * Get supplier statistics
   */
  async getStatistics(): Promise<{
    total: number;
    active: number;
    approved: number;
    pending: number;
    suspended: number;
    blacklisted: number;
  }> {
    const total = await this.count();
    const active = await this.count({ isActive: true });
    const approved = await this.count({ isApproved: true });
    const pending = await this.count({ status: 'pending' });
    const suspended = await this.count({ status: 'suspended' });
    const blacklisted = await this.count({ status: 'blacklisted' });

    return {
      total,
      active,
      approved,
      pending,
      suspended,
      blacklisted,
    };
  }
}

export default new SupplierRepo();
