/**
 * Warehouse Repository
 * CRUD operations for distribution warehouses
 */

import { query, queryOne } from '../../../../libs/db';

import { unixTimestamp } from '../../../../libs/date';
import { WarehouseCodeAlreadyExistsError, FailedToCreateWarehouseError } from '../../domain/errors/WarehouseErrors';

// ============================================================================
// Table Constants
// ============================================================================

/* const _TABLE = {
  WAREHOUSE: Table.DistributionWarehouse,
  BIN: Table.DistributionWarehouseBin,
}; */

// ============================================================================
// Types
// ============================================================================

import type { WarehouseRecord, WarehouseCreateParams, WarehouseUpdateParams } from '../../domain/repositories/WarehouseRepository';
import type { DistributionWarehouse as DbDistributionWarehouse } from '../../../../libs/db/types';
import { DISTRIBUTION_WAREHOUSE_COLUMNS } from 'libs/db/columns';
export type { WarehouseCreateParams, WarehouseUpdateParams } from '../../domain/repositories/WarehouseRepository';
export type Warehouse = WarehouseRecord;

// `||`-style defaulting kept out of the create params to keep complexity low.
function fallback<T, D>(value: T | undefined | null, defaultValue: D): T | D {
  return value || defaultValue;
}
function jsonOpt(value: unknown): string | null {
  return value ? JSON.stringify(value) : null;
}

function warehouseInsertValues(params: WarehouseCreateParams, now: string): unknown[] {
  return [
    params.name,
    params.code,
    fallback(params.description, null),
    params.isActive !== undefined ? params.isActive : true,
    fallback(params.isDefault, false),
    params.isFulfillmentCenter !== undefined ? params.isFulfillmentCenter : true,
    params.isReturnCenter !== undefined ? params.isReturnCenter : true,
    fallback(params.isVirtual, false),
    fallback(params.organizationId, null),
    params.addressLine1,
    fallback(params.addressLine2, null),
    params.city,
    params.state,
    params.postalCode,
    params.country,
    fallback(params.latitude, null),
    fallback(params.longitude, null),
    fallback(params.email, null),
    fallback(params.phone, null),
    fallback(params.contactName, null),
    fallback(params.timezone, 'UTC'),
    fallback(params.cutoffTime, '14:00:00'),
    fallback(params.processingTime, 1),
    jsonOpt(params.operatingHours),
    jsonOpt(params.capabilities),
    fallback(params.shippingMethods, null),
    fallback(params.createdBy, null),
    now,
    now,
  ];
}

function rowToWarehouse(row: DbDistributionWarehouse): WarehouseRecord {
  return {
    distributionWarehouseId: row.distributionWarehouseId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    name: row.name,
    code: row.code,
    description: row.description ?? undefined,
    isActive: row.isActive,
    isDefault: row.isDefault,
    isFulfillmentCenter: row.isFulfillmentCenter,
    isReturnCenter: row.isReturnCenter,
    isVirtual: row.isVirtual,
    organizationId: row.organizationId ?? undefined,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 ?? undefined,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    country: row.country,
    latitude: row.latitude != null ? Number(row.latitude) : undefined,
    longitude: row.longitude != null ? Number(row.longitude) : undefined,
    email: row.email ?? undefined,
    phone: row.phone ?? undefined,
    contactName: row.contactName ?? undefined,
    timezone: row.timezone,
    cutoffTime: row.cutoffTime ?? undefined,
    processingTime: row.processingTime ?? undefined,
    operatingHours: (row.operatingHours ?? undefined) as Record<string, unknown> | undefined,
    capabilities: (row.capabilities ?? undefined) as Record<string, unknown> | undefined,
    shippingMethods: row.shippingMethods ?? undefined,
    createdBy: row.createdBy ?? undefined,
  };
}

class WarehouseRepo {
  /**
   * Find warehouse by ID
   */
  async findById(warehouseId: string): Promise<Warehouse | null> {
    const row = await queryOne<DbDistributionWarehouse>(
      `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "distributionWarehouseId" = $1`,
      [warehouseId],
    );
    return row ? rowToWarehouse(row) : null;
  }

  /**
   * Find warehouse by code
   */
  async findByCode(code: string): Promise<Warehouse | null> {
    const row = await queryOne<DbDistributionWarehouse>(
      `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "code" = $1`,
      [code],
    );
    return row ? rowToWarehouse(row) : null;
  }

  /**
   * Find all warehouses
   */
  async findAll(activeOnly: boolean = false): Promise<Warehouse[]> {
    let sql = `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse"`;

    if (activeOnly) {
      sql += ` WHERE "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbDistributionWarehouse[]>(sql);
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Find default warehouse
   */
  async findDefault(): Promise<Warehouse | null> {
    const row = await queryOne<DbDistributionWarehouse>(
      `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "isDefault" = true AND "isActive" = true LIMIT 1`,
    );
    return row ? rowToWarehouse(row) : null;
  }

  /**
   * Find fulfillment centers
   */
  async findFulfillmentCenters(activeOnly: boolean = true): Promise<Warehouse[]> {
    let sql = `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "isFulfillmentCenter" = true`;

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbDistributionWarehouse[]>(sql);
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Find return centers
   */
  async findReturnCenters(activeOnly: boolean = true): Promise<Warehouse[]> {
    let sql = `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "isReturnCenter" = true`;

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbDistributionWarehouse[]>(sql);
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Find warehouses by merchant
   */
  async findByMerchantId(organizationId: string): Promise<Warehouse[]> {
    const results = await query<DbDistributionWarehouse[]>(
      `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "organizationId" = $1 ORDER BY "name" ASC`,
      [organizationId],
    );
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Find warehouses by country
   */
  async findByCountry(country: string, activeOnly: boolean = true): Promise<Warehouse[]> {
    let sql = `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE "country" = $1`;
    const params: unknown[] = [country];

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbDistributionWarehouse[]>(sql, params);
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Find warehouses near location (by lat/lng)
   */
  async findNearLocation(
    latitude: number,
    longitude: number,
    radiusKm: number = 100,
    limit: number = 10,
  ): Promise<Array<Warehouse & { distance: number }>> {
    // Postgres-safe approximate distance calculation (degrees -> km ~ 111km/deg)
    const radiusDeg = radiusKm / 111.0;
    const results = await query<Array<DbDistributionWarehouse & { distance: string }>>(
      `SELECT *,
        sqrt(power(("latitude" - $1), 2) + power(("longitude" - $2), 2)) AS distance
       FROM "distributionWarehouse"
       WHERE "latitude" IS NOT NULL
         AND "longitude" IS NOT NULL
         AND "isActive" = true
         AND abs("latitude" - $1) <= $3
         AND abs("longitude" - $2) <= $3
       ORDER BY distance ASC
       LIMIT $4`,
      [latitude, longitude, radiusDeg, limit],
    );
    return (results || []).map(row => ({ ...rowToWarehouse(row), distance: Number(row.distance) }));
  }

  /**
   * Create warehouse
   */
  async create(params: WarehouseCreateParams): Promise<Warehouse> {
    const now = unixTimestamp();

    // Check if code already exists
    const existing = await this.findByCode(params.code);
    if (existing) {
      throw new WarehouseCodeAlreadyExistsError(params.code);
    }

    // If setting as default, unset other defaults
    if (params.isDefault) {
      await this.unsetAllDefaults();
    }

    const result = await queryOne<DbDistributionWarehouse>(
      `INSERT INTO "distributionWarehouse" (
        "name", "code", "description", "isActive", "isDefault",
        "isFulfillmentCenter", "isReturnCenter", "isVirtual", "organizationId",
        "addressLine1", "addressLine2", "city", "state", "postalCode", "country",
        "latitude", "longitude", "email", "phone", "contactName",
        "timezone", "cutoffTime", "processingTime",
        "operatingHours", "capabilities", "shippingMethods", "createdBy",
        "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29
      )
      RETURNING *`,
      warehouseInsertValues(params, now),
    );

    if (!result) {
      throw new FailedToCreateWarehouseError();
    }

    return rowToWarehouse(result);
  }

  /**
   * Update warehouse
   */
  async update(warehouseId: string, params: WarehouseUpdateParams): Promise<Warehouse | null> {
    // If setting as default, unset other defaults
    if (params.isDefault === true) {
      await this.unsetAllDefaults(warehouseId);
    }

    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        const jsonFields = ['operatingHours', 'capabilities'];
        values.push(jsonFields.includes(key) && value ? JSON.stringify(value) : value);
      }
    });

    if (updateFields.length === 0) {
      return this.findById(warehouseId);
    }

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp());
    values.push(warehouseId);

    const result = await queryOne<DbDistributionWarehouse>(
      `UPDATE "distributionWarehouse" 
       SET ${updateFields.join(', ')}
       WHERE "distributionWarehouseId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result ? rowToWarehouse(result) : null;
  }

  /**
   * Set warehouse as default
   */
  async setAsDefault(warehouseId: string): Promise<Warehouse | null> {
    return this.update(warehouseId, { isDefault: true });
  }

  /**
   * Unset all defaults (except specified warehouse)
   */
  private async unsetAllDefaults(exceptId?: string): Promise<void> {
    let sql = `UPDATE "distributionWarehouse" SET "isDefault" = false, "updatedAt" = $1 WHERE "isDefault" = true`;
    const params: unknown[] = [unixTimestamp()];

    if (exceptId) {
      sql += ` AND "distributionWarehouseId" != $2`;
      params.push(exceptId);
    }

    await query(sql, params);
  }

  /**
   * Activate warehouse
   */
  async activate(warehouseId: string): Promise<Warehouse | null> {
    return this.update(warehouseId, { isActive: true });
  }

  /**
   * Deactivate warehouse
   */
  async deactivate(warehouseId: string): Promise<Warehouse | null> {
    return this.update(warehouseId, { isActive: false });
  }

  /**
   * Add shipping method
   */
  async addShippingMethod(warehouseId: string, method: string): Promise<Warehouse | null> {
    const result = await queryOne<DbDistributionWarehouse>(
      `UPDATE "distributionWarehouse" 
       SET "shippingMethods" = array_append("shippingMethods", $1), "updatedAt" = $2
       WHERE "distributionWarehouseId" = $3
       RETURNING *`,
      [method, unixTimestamp(), warehouseId],
    );

    return result ? rowToWarehouse(result) : null;
  }

  /**
   * Remove shipping method
   */
  async removeShippingMethod(warehouseId: string, method: string): Promise<Warehouse | null> {
    const result = await queryOne<DbDistributionWarehouse>(
      `UPDATE "distributionWarehouse" 
       SET "shippingMethods" = array_remove("shippingMethods", $1), "updatedAt" = $2
       WHERE "distributionWarehouseId" = $3
       RETURNING *`,
      [method, unixTimestamp(), warehouseId],
    );

    return result ? rowToWarehouse(result) : null;
  }

  /**
   * Delete warehouse
   */
  async delete(warehouseId: string): Promise<boolean> {
    const result = await queryOne<{ warehouseId: string }>(
      `DELETE FROM "distributionWarehouse" WHERE "distributionWarehouseId" = $1 RETURNING "distributionWarehouseId"`,
      [warehouseId],
    );

    return !!result;
  }

  /**
   * Count warehouses
   */
  async count(activeOnly: boolean = false): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM "distributionWarehouse"`;

    if (activeOnly) {
      sql += ` WHERE "isActive" = true`;
    }

    const result = await queryOne<{ count: string }>(sql);

    return result ? parseInt(result.count, 10) : 0;
  }

  /**
   * Search warehouses
   */
  async search(searchTerm: string, activeOnly: boolean = true): Promise<Warehouse[]> {
    let sql = `SELECT ${DISTRIBUTION_WAREHOUSE_COLUMNS} FROM "distributionWarehouse" WHERE ("name" ILIKE $1 OR "code" ILIKE $1 OR "city" ILIKE $1)`;
    const params: unknown[] = [`%${searchTerm}%`];

    if (activeOnly) {
      sql += ` AND "isActive" = true`;
    }

    sql += ` ORDER BY "name" ASC`;

    const results = await query<DbDistributionWarehouse[]>(sql, params);
    return (results || []).map(rowToWarehouse);
  }

  /**
   * Get warehouse statistics
   */
  async getStatistics(): Promise<{
    total: number;
    active: number;
    fulfillmentCenters: number;
    returnCenters: number;
    virtual: number;
  }> {
    const total = await this.count();
    const active = await this.count(true);

    const fcResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM "distributionWarehouse" WHERE "isFulfillmentCenter" = true AND "isActive" = true`,
    );
    const fulfillmentCenters = fcResult ? parseInt(fcResult.count, 10) : 0;

    const rcResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM "distributionWarehouse" WHERE "isReturnCenter" = true AND "isActive" = true`,
    );
    const returnCenters = rcResult ? parseInt(rcResult.count, 10) : 0;

    const vResult = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "distributionWarehouse" WHERE "isVirtual" = true`);
    const virtual = vResult ? parseInt(vResult.count, 10) : 0;

    return {
      total,
      active,
      fulfillmentCenters,
      returnCenters,
      virtual,
    };
  }
}

export default new WarehouseRepo();
