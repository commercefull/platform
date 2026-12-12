/**
 * Supplier Purchase Order Repository
 * Manages purchase orders to suppliers
 */

import { query, queryOne } from '../../../../libs/db';

import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreateSupplierEntityError } from '../../domain/errors/SupplierErrors';
import type { SupplierPurchaseOrder as DbSupplierPurchaseOrder } from '../../../../libs/db/types';

import { SUPPLIER_PURCHASE_ORDER_COLUMNS } from 'libs/db/columns';
import purchaseOrderItemRepo from './purchaseOrderItemRepo';
// ============================================================================
// Table Constants
// ============================================================================

/* const _TABLE = {
  PURCHASE_ORDER: Table.SupplierPurchaseOrder,
  PURCHASE_ORDER_ITEM: Table.SupplierPurchaseOrderItem,
}; */

// ============================================================================
// Types
// ============================================================================

export type SupplierPurchaseOrderStatus = 'draft' | 'pending' | 'approved' | 'sent' | 'confirmed' | 'partial' | 'completed' | 'cancelled';

export type SupplierPurchaseOrder = DbSupplierPurchaseOrder;

export type {
  SupplierPurchaseOrderItem,
  SupplierPurchaseOrderItemCreateParams,
  SupplierPurchaseOrderItemUpdateParams,
} from './purchaseOrderItemRepo';
import type {
  SupplierPurchaseOrderItem,
  SupplierPurchaseOrderItemCreateParams,
  SupplierPurchaseOrderItemUpdateParams,
} from './purchaseOrderItemRepo';

export type SupplierPurchaseOrderCreateParams = Omit<
  SupplierPurchaseOrder,
  | 'supplierPurchaseOrderId'
  | 'createdAt'
  | 'updatedAt'
  | 'poNumber'
  | 'approvedAt'
  | 'sentAt'
  | 'confirmedAt'
  | 'completedAt'
  | 'cancelledAt'
>;
export type SupplierPurchaseOrderUpdateParams = Partial<
  Pick<
    SupplierPurchaseOrder,
    | 'status'
    | 'expectedDeliveryDate'
    | 'deliveryDate'
    | 'shippingMethod'
    | 'trackingNumber'
    | 'carrierName'
    | 'paymentTerms'
    | 'subtotalCents'
    | 'taxCents'
    | 'shippingCents'
    | 'discountCents'
    | 'totalCents'
    | 'notes'
    | 'supplierNotes'
    | 'attachments'
  >
>;

// `||`-style defaulting kept out of the create params to keep complexity low.
function fallback<T, D>(value: T | undefined | null, defaultValue: D): T | D {
  return value || defaultValue;
}

function purchaseOrderInsertValues(poNumber: string, params: SupplierPurchaseOrderCreateParams, now: string): unknown[] {
  return [
    poNumber,
    params.supplierId,
    params.distributionWarehouseId,
    fallback(params.status, 'draft'),
    fallback(params.orderType, 'standard'),
    fallback(params.priority, 'normal'),
    fallback(params.orderDate, now),
    fallback(params.expectedDeliveryDate, null),
    fallback(params.deliveryDate, null),
    fallback(params.shippingMethod, null),
    fallback(params.trackingNumber, null),
    fallback(params.carrierName, null),
    fallback(params.paymentTerms, null),
    fallback(params.currencyCode, 'USD'),
    fallback(params.subtotalCents, 0),
    fallback(params.taxCents, 0),
    fallback(params.shippingCents, 0),
    fallback(params.discountCents, 0),
    fallback(params.totalCents, 0),
    fallback(params.notes, null),
    fallback(params.supplierNotes, null),
    params.attachments ? JSON.stringify(params.attachments) : null,
    now,
    now,
  ];
}

/** Tenant scope — POs reach an org through their destination warehouse; NULL-org warehouses are platform-shared (SEC-02). */
const poScopeClause = (organizationId: string | undefined, paramIndex: number): string =>
  organizationId
    ? `AND EXISTS (SELECT 1 FROM "distributionWarehouse" w WHERE w."distributionWarehouseId" = "supplierPurchaseOrder"."distributionWarehouseId" AND (w."organizationId" IS NULL OR w."organizationId" = $${paramIndex}))`
    : '';

export class SupplierPurchaseOrderRepo {
  /** Generate unique PO number */
  private async generatePONumber(): Promise<string> {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `PO-${timestamp}-${random}`;
  }

  /** Find purchase order by ID */
  async findById(supplierPurchaseOrderId: string, organizationId?: string): Promise<SupplierPurchaseOrder | null> {
    const scope = organizationId
      ? ` AND EXISTS (SELECT 1 FROM "distributionWarehouse" w WHERE w."distributionWarehouseId" = "supplierPurchaseOrder"."distributionWarehouseId" AND (w."organizationId" IS NULL OR w."organizationId" = $2))`
      : '';
    return await queryOne<DbSupplierPurchaseOrder>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_COLUMNS} FROM "supplierPurchaseOrder" WHERE "supplierPurchaseOrderId" = $1${scope}`,
      organizationId ? [supplierPurchaseOrderId, organizationId] : [supplierPurchaseOrderId],
    );
  }

  /** Find purchase order by PO number */
  async findByPONumber(poNumber: string): Promise<SupplierPurchaseOrder | null> {
    return await queryOne<DbSupplierPurchaseOrder>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_COLUMNS} FROM "supplierPurchaseOrder" WHERE "poNumber" = $1`,
      [poNumber],
    );
  }

  async findBySupplierId(supplierId: string, limit = 50, offset = 0, organizationId?: string): Promise<SupplierPurchaseOrder[]> {
    return this.findByColumn('supplierId', supplierId, limit, offset, organizationId);
  }

  async findByWarehouseId(warehouseId: string, limit = 50, offset = 0, organizationId?: string): Promise<SupplierPurchaseOrder[]> {
    return this.findByColumn('distributionWarehouseId', warehouseId, limit, offset, organizationId);
  }

  async findByStatus(
    status: SupplierPurchaseOrderStatus,
    limit = 50,
    offset = 0,
    organizationId?: string,
  ): Promise<SupplierPurchaseOrder[]> {
    return this.findByColumn('status', status, limit, offset, organizationId);
  }

  /** Shared single-column filter — `column` is a compile-time literal union, never user input. */
  private async findByColumn(
    column: 'supplierId' | 'distributionWarehouseId' | 'status',
    value: string,
    limit: number,
    offset: number,
    organizationId?: string,
  ): Promise<SupplierPurchaseOrder[]> {
    const results = await query<DbSupplierPurchaseOrder[]>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_COLUMNS} FROM "supplierPurchaseOrder" WHERE "${column}" = $1 ${poScopeClause(organizationId, 4)} ORDER BY "createdAt" DESC LIMIT $2 OFFSET $3`,
      organizationId ? [value, limit, offset, organizationId] : [value, limit, offset],
    );
    return results || [];
  }

  /** Find all purchase orders with pagination */
  async findAll(limit: number = 50, offset: number = 0, organizationId?: string): Promise<SupplierPurchaseOrder[]> {
    const scope = organizationId ? `WHERE ${poScopeClause(organizationId, 3).slice(4)}` : '';
    const results = await query<DbSupplierPurchaseOrder[]>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_COLUMNS} FROM "supplierPurchaseOrder" ${scope} ORDER BY "createdAt" DESC LIMIT $1 OFFSET $2`,
      organizationId ? [limit, offset, organizationId] : [limit, offset],
    );
    return results || [];
  }

  /** Find overdue purchase orders */
  async findOverdue(): Promise<SupplierPurchaseOrder[]> {
    const now = unixTimestamp();
    const results = await query<DbSupplierPurchaseOrder[]>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_COLUMNS} FROM "supplierPurchaseOrder" WHERE "status" NOT IN ('completed', 'cancelled') 
       AND "expectedDeliveryDate" IS NOT NULL 
       AND "expectedDeliveryDate" < $1
       ORDER BY "expectedDeliveryDate" ASC`,
      [now],
    );
    return results || [];
  }

  /** Create purchase order */
  async create(params: SupplierPurchaseOrderCreateParams): Promise<SupplierPurchaseOrder> {
    const now = unixTimestamp();
    const poNumber = await this.generatePONumber();

    const result = await queryOne<DbSupplierPurchaseOrder>(
      `INSERT INTO "supplierPurchaseOrder" (
        "poNumber", "supplierId", "distributionWarehouseId", "status", "orderType", "priority",
        "orderDate", "expectedDeliveryDate", "deliveryDate", "shippingMethod",
        "trackingNumber", "carrierName", "paymentTerms", "currencyCode",
        "subtotalCents", "taxCents", "shippingCents", "discountCents", "totalCents",
        "notes", "supplierNotes", "attachments",
        "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
      )
      RETURNING *`,
      purchaseOrderInsertValues(poNumber, params, now),
    );

    if (!result) {
      throw new FailedToCreateSupplierEntityError('Failed to create purchase order');
    }

    return result;
  }

  /** Update purchase order */
  async update(supplierPurchaseOrderId: string, params: SupplierPurchaseOrderUpdateParams): Promise<SupplierPurchaseOrder | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        values.push(key === 'attachments' && value ? JSON.stringify(value) : value);
      }
    });

    if (updateFields.length === 0) {
      return this.findById(supplierPurchaseOrderId);
    }

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp());
    values.push(supplierPurchaseOrderId);

    const result = await queryOne<DbSupplierPurchaseOrder>(
      `UPDATE "supplierPurchaseOrder" 
       SET ${updateFields.join(', ')}
       WHERE "supplierPurchaseOrderId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result;
  }

  /** Update status with timestamp */
  async updateStatus(supplierPurchaseOrderId: string, status: SupplierPurchaseOrderStatus): Promise<SupplierPurchaseOrder | null> {
    const updates: Record<string, string> = { status };
    const now = String(unixTimestamp());

    // Set appropriate timestamp based on status
    switch (status) {
      case 'approved':
        updates.approvedAt = now;
        break;
      case 'sent':
        updates.sentAt = now;
        break;
      case 'confirmed':
        updates.confirmedAt = now;
        break;
      case 'completed':
        updates.completedAt = now;
        break;
      case 'cancelled':
        updates.cancelledAt = now;
        break;
    }

    // Build update query
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(updates).forEach(([key, value]) => {
      updateFields.push(`"${key}" = $${paramIndex++}`);
      values.push(value);
    });

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(now);
    values.push(supplierPurchaseOrderId);

    const result = await queryOne<DbSupplierPurchaseOrder>(
      `UPDATE "supplierPurchaseOrder" 
       SET ${updateFields.join(', ')}
       WHERE "supplierPurchaseOrderId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result;
  }

  /** Approve purchase order */
  async approve(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrder | null> {
    return this.updateStatus(supplierPurchaseOrderId, 'approved');
  }

  /** Send purchase order to supplier */
  async send(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrder | null> {
    return this.updateStatus(supplierPurchaseOrderId, 'sent');
  }

  /** Confirm purchase order */
  async confirm(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrder | null> {
    return this.updateStatus(supplierPurchaseOrderId, 'confirmed');
  }

  /** Complete purchase order */
  async complete(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrder | null> {
    return this.updateStatus(supplierPurchaseOrderId, 'completed');
  }

  /** Cancel purchase order */
  async cancel(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrder | null> {
    return this.updateStatus(supplierPurchaseOrderId, 'cancelled');
  }

  /** Delete purchase order */
  async delete(supplierPurchaseOrderId: string): Promise<boolean> {
    const result = await queryOne<{ supplierPurchaseOrderId: string }>(
      `DELETE FROM "supplierPurchaseOrder" WHERE "supplierPurchaseOrderId" = $1 RETURNING "supplierPurchaseOrderId"`,
      [supplierPurchaseOrderId],
    );

    return !!result;
  }

  // ============= Purchase Order Items (delegated to SupplierPurchaseOrderItemRepo) =============

  /** Find item by ID */
  async findItemById(supplierPurchaseOrderItemId: string): Promise<SupplierPurchaseOrderItem | null> {
    return purchaseOrderItemRepo.findItemById(supplierPurchaseOrderItemId);
  }

  /** Find all items for purchase order */
  async findItemsByOrderId(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrderItem[]> {
    return purchaseOrderItemRepo.findItemsByOrderId(supplierPurchaseOrderId);
  }

  /** Create purchase order item */
  async createItem(params: SupplierPurchaseOrderItemCreateParams): Promise<SupplierPurchaseOrderItem> {
    return purchaseOrderItemRepo.createItem(params);
  }

  /** Update purchase order item */
  async updateItem(
    supplierPurchaseOrderItemId: string,
    params: SupplierPurchaseOrderItemUpdateParams,
  ): Promise<SupplierPurchaseOrderItem | null> {
    return purchaseOrderItemRepo.updateItem(supplierPurchaseOrderItemId, params);
  }

  /** Receive purchase order item */
  async receiveItem(supplierPurchaseOrderItemId: string, quantityReceived: number): Promise<SupplierPurchaseOrderItem | null> {
    return purchaseOrderItemRepo.receiveItem(supplierPurchaseOrderItemId, quantityReceived);
  }

  /** Delete purchase order item */
  async deleteItem(supplierPurchaseOrderItemId: string): Promise<boolean> {
    return purchaseOrderItemRepo.deleteItem(supplierPurchaseOrderItemId);
  }

  /** Get purchase order statistics */
  async getStatistics(): Promise<{
    total: number;
    draft: number;
    pending: number;
    approved: number;
    sent: number;
    completed: number;
    cancelled: number;
    overdue: number;
  }> {
    const results = await query<{ status: SupplierPurchaseOrderStatus; count: string }[]>(
      `SELECT "status", COUNT(*) as count FROM "supplierPurchaseOrder" GROUP BY "status"`,
      [],
    );

    const stats: Record<string, number> = {
      total: 0,
      draft: 0,
      pending: 0,
      approved: 0,
      sent: 0,
      completed: 0,
      cancelled: 0,
      overdue: 0,
    };

    if (results) {
      results.forEach(row => {
        stats[row.status] = parseInt(row.count, 10);
        stats.total += parseInt(row.count, 10);
      });
    }

    const overdue = await this.findOverdue();
    stats.overdue = overdue.length;

    return stats as {
      total: number;
      draft: number;
      pending: number;
      approved: number;
      sent: number;
      completed: number;
      cancelled: number;
      overdue: number;
    };
  }
}

export default new SupplierPurchaseOrderRepo();
