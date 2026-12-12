/**
 * Supplier Receiving Record Repository
 * Manages receiving records for supplier shipments
 */

import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreateSupplierEntityError } from '../../domain/errors/SupplierErrors';
import type { SupplierReceivingRecord as DbSupplierReceivingRecord } from '../../../../libs/db/types';

import { SUPPLIER_RECEIVING_RECORD_COLUMNS } from 'libs/db/columns';
// ============================================================================
// Table Constants
// ============================================================================

// ============================================================================
// Types
// ============================================================================

export type SupplierReceivingStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'disputed';

export type SupplierReceivingRecord = DbSupplierReceivingRecord;

export type SupplierReceivingRecordCreateParams = Omit<
  SupplierReceivingRecord,
  'supplierReceivingRecordId' | 'createdAt' | 'updatedAt' | 'receiptNumber'
>;
export type SupplierReceivingRecordUpdateParams = Partial<
  Pick<
    SupplierReceivingRecord,
    'status' | 'carrierName' | 'trackingNumber' | 'packageCount' | 'notes' | 'discrepancies' | 'attachments' | 'completedAt'
  >
>;

/** Tenant scope — records reach an org through their warehouse; NULL-org warehouses are platform-shared (SEC-02). */
const rrScopeClause = (organizationId: string | undefined, paramIndex: number): string =>
  organizationId
    ? `AND EXISTS (SELECT 1 FROM "distributionWarehouse" w WHERE w."distributionWarehouseId" = "supplierReceivingRecord"."distributionWarehouseId" AND (w."organizationId" IS NULL OR w."organizationId" = $${paramIndex}))`
    : '';

export class SupplierReceivingRecordRepo {
  private async generateReceiptNumber(): Promise<string> {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `RCV-${timestamp}-${random}`;
  }

  async findById(id: string, organizationId?: string): Promise<SupplierReceivingRecord | null> {
    const scope = organizationId
      ? ` AND EXISTS (SELECT 1 FROM "distributionWarehouse" w WHERE w."distributionWarehouseId" = "supplierReceivingRecord"."distributionWarehouseId" AND (w."organizationId" IS NULL OR w."organizationId" = $2))`
      : '';
    return await queryOne<DbSupplierReceivingRecord>(
      `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "supplierReceivingRecordId" = $1${scope}`,
      organizationId ? [id, organizationId] : [id],
    );
  }

  async findByReceiptNumber(receiptNumber: string): Promise<SupplierReceivingRecord | null> {
    return await queryOne<DbSupplierReceivingRecord>(
      `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "receiptNumber" = $1`,
      [receiptNumber],
    );
  }

  async findByPurchaseOrderId(supplierPurchaseOrderId: string): Promise<SupplierReceivingRecord[]> {
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "supplierPurchaseOrderId" = $1 ORDER BY "createdAt" DESC`,
        [supplierPurchaseOrderId],
      )) || []
    );
  }

  async findByWarehouseId(warehouseId: string, limit = 50, organizationId?: string): Promise<SupplierReceivingRecord[]> {
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "distributionWarehouseId" = $1 ${rrScopeClause(organizationId, 3)} ORDER BY "receivedDate" DESC LIMIT $2`,
        organizationId ? [warehouseId, limit, organizationId] : [warehouseId, limit],
      )) || []
    );
  }

  async findBySupplierId(supplierId: string, limit = 50, organizationId?: string): Promise<SupplierReceivingRecord[]> {
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "supplierId" = $1 ${rrScopeClause(organizationId, 3)} ORDER BY "receivedDate" DESC LIMIT $2`,
        organizationId ? [supplierId, limit, organizationId] : [supplierId, limit],
      )) || []
    );
  }

  async findByStatus(status: SupplierReceivingStatus, limit = 100, organizationId?: string): Promise<SupplierReceivingRecord[]> {
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "status" = $1 ${rrScopeClause(organizationId, 3)} ORDER BY "receivedDate" DESC LIMIT $2`,
        organizationId ? [status, limit, organizationId] : [status, limit],
      )) || []
    );
  }

  async findAll(limit = 100, organizationId?: string): Promise<SupplierReceivingRecord[]> {
    const scope = organizationId
      ? `WHERE EXISTS (SELECT 1 FROM "distributionWarehouse" w WHERE w."distributionWarehouseId" = "supplierReceivingRecord"."distributionWarehouseId" AND (w."organizationId" IS NULL OR w."organizationId" = $2))`
      : '';
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" ${scope} ORDER BY "receivedDate" DESC LIMIT $1`,
        organizationId ? [limit, organizationId] : [limit],
      )) || []
    );
  }

  async findWithDiscrepancies(): Promise<SupplierReceivingRecord[]> {
    return (
      (await query<DbSupplierReceivingRecord[]>(
        `SELECT ${SUPPLIER_RECEIVING_RECORD_COLUMNS} FROM "supplierReceivingRecord" WHERE "discrepancies" = true ORDER BY "receivedDate" DESC`,
      )) || []
    );
  }

  async create(params: SupplierReceivingRecordCreateParams): Promise<SupplierReceivingRecord> {
    const now = unixTimestamp();
    const receiptNumber = await this.generateReceiptNumber();

    const result = await queryOne<DbSupplierReceivingRecord>(
      `INSERT INTO "supplierReceivingRecord" (
        "receiptNumber", "supplierPurchaseOrderId", "distributionWarehouseId", "supplierId", "status", "receivedDate",
        "carrierName", "trackingNumber", "packageCount", "notes", "discrepancies", "attachments",
        "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
      [
        receiptNumber,
        params.supplierPurchaseOrderId || null,
        params.distributionWarehouseId,
        params.supplierId,
        params.status || 'pending',
        params.receivedDate || now,
        params.carrierName || null,
        params.trackingNumber || null,
        params.packageCount || null,
        params.notes || null,
        params.discrepancies || false,
        params.attachments ? JSON.stringify(params.attachments) : null,
        now,
        now,
      ],
    );

    if (!result) throw new FailedToCreateSupplierEntityError('Failed to create receiving record');
    return result;
  }

  async update(id: string, params: SupplierReceivingRecordUpdateParams): Promise<SupplierReceivingRecord | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        values.push(key === 'attachments' && value ? JSON.stringify(value) : value);
      }
    });

    if (updateFields.length === 0) return this.findById(id);

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp(), id);

    return await queryOne<DbSupplierReceivingRecord>(
      `UPDATE "supplierReceivingRecord" SET ${updateFields.join(', ')} WHERE "supplierReceivingRecordId" = $${paramIndex} RETURNING *`,
      values,
    );
  }

  async complete(id: string): Promise<SupplierReceivingRecord | null> {
    return this.update(id, { status: 'completed', completedAt: new Date() });
  }

  async cancel(id: string): Promise<SupplierReceivingRecord | null> {
    return this.update(id, { status: 'cancelled' });
  }

  async markAsDisputed(id: string): Promise<SupplierReceivingRecord | null> {
    return this.update(id, { status: 'disputed', discrepancies: true });
  }

  async delete(id: string): Promise<boolean> {
    const result = await queryOne<{ supplierReceivingRecordId: string }>(
      `DELETE FROM "supplierReceivingRecord" WHERE "supplierReceivingRecordId" = $1 RETURNING "supplierReceivingRecordId"`,
      [id],
    );
    return !!result;
  }

  async getStatistics(): Promise<Record<SupplierReceivingStatus, number> & { withDiscrepancies: number }> {
    const results = await query<{ status: SupplierReceivingStatus; count: string }[]>(
      `SELECT "status", COUNT(*) as count FROM "supplierReceivingRecord" GROUP BY "status"`,
    );
    const stats: Record<string, number> = {};
    results?.forEach(row => {
      stats[row.status] = parseInt(row.count, 10);
    });

    const discrepancyResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM "supplierReceivingRecord" WHERE "discrepancies" = true`,
    );
    stats.withDiscrepancies = discrepancyResult ? parseInt(discrepancyResult.count, 10) : 0;

    return stats as Record<SupplierReceivingStatus, number> & { withDiscrepancies: number };
  }
}

export default new SupplierReceivingRecordRepo();
