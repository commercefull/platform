/**
 * Supplier Purchase Order Item Repository
 * Manages line items on purchase orders
 */

import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreateSupplierEntityError, PurchaseOrderItemNotFoundError } from '../../domain/errors/SupplierErrors';
import type { SupplierPurchaseOrderItem as DbSupplierPurchaseOrderItem } from '../../../../libs/db/types';
import { SUPPLIER_PURCHASE_ORDER_ITEM_COLUMNS } from 'libs/db/columns';

export type SupplierPurchaseOrderItem = DbSupplierPurchaseOrderItem;

export type SupplierPurchaseOrderItemCreateParams = Omit<
  SupplierPurchaseOrderItem,
  'supplierPurchaseOrderItemId' | 'createdAt' | 'updatedAt' | 'receivedAt'
>;
export type SupplierPurchaseOrderItemUpdateParams = Partial<
  Pick<
    SupplierPurchaseOrderItem,
    | 'quantity'
    | 'receivedQuantity'
    | 'unitCostCents'
    | 'taxCents'
    | 'discountCents'
    | 'totalCents'
    | 'status'
    | 'expectedDeliveryDate'
    | 'notes'
  >
>;

type SupplierPurchaseOrderItemStatus = 'pending' | 'partial' | 'received' | 'cancelled' | 'backOrdered';

class SupplierPurchaseOrderItemRepo {
  /** Find item by ID */
  async findItemById(supplierPurchaseOrderItemId: string): Promise<SupplierPurchaseOrderItem | null> {
    return await queryOne<DbSupplierPurchaseOrderItem>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_ITEM_COLUMNS} FROM "supplierPurchaseOrderItem" WHERE "supplierPurchaseOrderItemId" = $1`,
      [supplierPurchaseOrderItemId],
    );
  }

  /** Find all items for purchase order */
  async findItemsByOrderId(supplierPurchaseOrderId: string): Promise<SupplierPurchaseOrderItem[]> {
    const results = await query<DbSupplierPurchaseOrderItem[]>(
      `SELECT ${SUPPLIER_PURCHASE_ORDER_ITEM_COLUMNS} FROM "supplierPurchaseOrderItem" WHERE "supplierPurchaseOrderId" = $1
       ORDER BY "createdAt" ASC`,
      [supplierPurchaseOrderId],
    );
    return results || [];
  }

  /** Create purchase order item */
  async createItem(params: SupplierPurchaseOrderItemCreateParams): Promise<SupplierPurchaseOrderItem> {
    const now = unixTimestamp();
    const quantity = params.quantity;
    const unitCostCents = params.unitCostCents;
    const taxCents = params.taxCents || 0;
    const discountCents = params.discountCents || 0;
    const totalCents = params.totalCents ?? quantity * unitCostCents + taxCents - discountCents;

    const result = await queryOne<DbSupplierPurchaseOrderItem>(
      `INSERT INTO "supplierPurchaseOrderItem" (
        "supplierPurchaseOrderId", "supplierProductId", "productId", "productVariantId",
        "sku", "supplierSku", "name", "description",
        "quantity", "receivedQuantity", "unitCostCents", "taxCents", "discountCents", "totalCents",
        "status", "expectedDeliveryDate", "notes",
        "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
      )
      RETURNING *`,
      [
        params.supplierPurchaseOrderId,
        params.supplierProductId || null,
        params.productId,
        params.productVariantId || null,
        params.sku,
        params.supplierSku || null,
        params.name,
        params.description || null,
        quantity,
        params.receivedQuantity || 0,
        unitCostCents,
        taxCents,
        discountCents,
        totalCents,
        params.status || 'pending',
        params.expectedDeliveryDate || null,
        params.notes || null,
        now,
        now,
      ],
    );

    if (!result) {
      throw new FailedToCreateSupplierEntityError('Failed to create purchase order item');
    }

    return result;
  }

  /** Update purchase order item */
  async updateItem(
    supplierPurchaseOrderItemId: string,
    params: SupplierPurchaseOrderItemUpdateParams,
  ): Promise<SupplierPurchaseOrderItem | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        values.push(value);
      }
    });

    if (updateFields.length === 0) {
      return this.findItemById(supplierPurchaseOrderItemId);
    }

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp());
    values.push(supplierPurchaseOrderItemId);

    const result = await queryOne<DbSupplierPurchaseOrderItem>(
      `UPDATE "supplierPurchaseOrderItem"
       SET ${updateFields.join(', ')}
       WHERE "supplierPurchaseOrderItemId" = $${paramIndex}
       RETURNING *`,
      values,
    );

    return result;
  }

  /** Receive purchase order item */
  async receiveItem(supplierPurchaseOrderItemId: string, quantityReceived: number): Promise<SupplierPurchaseOrderItem | null> {
    const item = await this.findItemById(supplierPurchaseOrderItemId);

    if (!item) {
      throw new PurchaseOrderItemNotFoundError(supplierPurchaseOrderItemId);
    }

    const newReceivedQuantity = item.receivedQuantity + quantityReceived;
    let newStatus: SupplierPurchaseOrderItemStatus = 'pending';

    if (newReceivedQuantity >= item.quantity) {
      newStatus = 'received';
    } else if (newReceivedQuantity > 0) {
      newStatus = 'partial';
    }

    return this.updateItem(supplierPurchaseOrderItemId, {
      receivedQuantity: newReceivedQuantity,
      status: newStatus,
      ...(newStatus === 'received' ? { receivedAt: unixTimestamp() as unknown } : {}),
    });
  }

  /** Delete purchase order item */
  async deleteItem(supplierPurchaseOrderItemId: string): Promise<boolean> {
    const result = await queryOne<{ supplierPurchaseOrderItemId: string }>(
      `DELETE FROM "supplierPurchaseOrderItem" WHERE "supplierPurchaseOrderItemId" = $1 RETURNING "supplierPurchaseOrderItemId"`,
      [supplierPurchaseOrderItemId],
    );

    return !!result;
  }
}

export default new SupplierPurchaseOrderItemRepo();
