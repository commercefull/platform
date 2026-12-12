/**
 * Basket Repository Implementation
 * PostgreSQL implementation of the basket repository interface
 */

import { query, queryOne, withTransaction } from '../../../../libs/db';
import { logger } from '../../../../libs/logger';
import { generateUUID } from '../../../../libs/uuid';
import { BasketRepository, BasketSummaryRecord } from '../../domain/repositories/BasketRepository';
import { Basket, BasketStatus } from '../../domain/entities/Basket';
import { BasketItem } from '../../domain/entities/BasketItem';
import { Money } from '../../domain/valueObjects/Money';
import { BasketNotFoundError, BasketNotActiveError, BasketExpiredError } from '../../domain/errors/BasketErrors';
import { Basket as DbBasket, BasketItem as DbBasketItem } from '../../../../libs/db/types';

import { BASKET_COLUMNS } from 'libs/db/columns';
// Note: Using camelCase column names to match database migrations

export class BasketRepo implements BasketRepository {
  async findById(basketId: string, organizationId?: string): Promise<Basket | null> {
    // Tenant scope — store-bound baskets must belong to the caller's org;
    // NULL storeId (guest/anonymous) baskets are unscoped (SEC-02).
    const scope = organizationId
      ? ` AND (basket."storeId" IS NULL OR EXISTS (SELECT 1 FROM "store" s WHERE s."storeId" = basket."storeId" AND s."organizationId" = $2))`
      : '';
    const basketRow = await queryOne<DbBasket>(
      `SELECT ${BASKET_COLUMNS} FROM "basket" WHERE "basketId" = $1${scope}`,
      organizationId ? [basketId, organizationId] : [basketId],
    );

    if (!basketRow) return null;

    const items = await this.getItemsWithCurrency(basketId, basketRow.currencyCode);
    return this.mapToBasket(basketRow, items);
  }

  async findByCustomerId(customerId: string): Promise<Basket | null> {
    const basketRow = await queryOne<DbBasket>(
      'SELECT "basketId", "createdAt", "updatedAt", "customerId", "sessionId", "status", "currencyCode", "itemsCount", "subTotalCents", "taxAmountCents", "discountAmountCents", "shippingAmountCents", "grandTotalCents", "metadata", "storeId", "channelId", "accountId", "expiresAt", "convertedToOrderId", "lastActivityAt" FROM "basket" WHERE "customerId" = $1 AND status = \'active\' ORDER BY "updatedAt" DESC LIMIT 1',
      [customerId],
    );

    if (!basketRow) return null;

    const items = await this.getItemsWithCurrency(basketRow.basketId, basketRow.currencyCode);
    return this.mapToBasket(basketRow, items);
  }

  async findBySessionId(sessionId: string): Promise<Basket | null> {
    const basketRow = await queryOne<DbBasket>(
      'SELECT "basketId", "createdAt", "updatedAt", "customerId", "sessionId", "status", "currencyCode", "itemsCount", "subTotalCents", "taxAmountCents", "discountAmountCents", "shippingAmountCents", "grandTotalCents", "metadata", "storeId", "channelId", "accountId", "expiresAt", "convertedToOrderId", "lastActivityAt" FROM "basket" WHERE "sessionId" = $1 AND status = \'active\' ORDER BY "updatedAt" DESC LIMIT 1',
      [sessionId],
    );

    if (!basketRow) return null;

    const items = await this.getItemsWithCurrency(basketRow.basketId, basketRow.currencyCode);
    return this.mapToBasket(basketRow, items);
  }

  async findActiveBasket(customerId?: string, sessionId?: string, storeId?: string, channelId?: string): Promise<Basket | null> {
    const findForOwner = async (column: 'customerId' | 'sessionId', ownerId: string): Promise<Basket | null> => {
      const params: unknown[] = [ownerId];
      const conditions = [`"${column}" = $1`, `status = 'active'`];
      if (storeId) {
        params.push(storeId);
        conditions.push(`"storeId" = $${params.length}`);
      }
      if (channelId) {
        params.push(channelId);
        conditions.push(`"channelId" = $${params.length}`);
      }
      const row = await queryOne<DbBasket>(
        `SELECT * FROM basket WHERE ${conditions.join(' AND ')} ORDER BY "updatedAt" DESC LIMIT 1`,
        params,
      );
      if (!row) return null;
      return this.mapToBasket(row, await this.getItemsWithCurrency(row.basketId, row.currencyCode));
    };

    if (customerId) {
      const basket = await findForOwner('customerId', customerId);
      if (basket) return basket;
    }
    return sessionId ? findForOwner('sessionId', sessionId) : null;
  }

  async findSummaries(limit: number = 20, offset: number = 0, organizationId?: string): Promise<BasketSummaryRecord[]> {
    const scope = organizationId
      ? `WHERE EXISTS (SELECT 1 FROM "store" s WHERE s."storeId" = basket."storeId" AND s."organizationId" = $3)`
      : '';
    const rows = await query<DbBasket[]>(
      `SELECT "basketId", status, "currencyCode", "customerId", "sessionId", "createdAt", "updatedAt" FROM basket
       ${scope}
       ORDER BY "updatedAt" DESC LIMIT $1 OFFSET $2`,
      organizationId ? [limit, offset, organizationId] : [limit, offset],
    );
    return rows ?? [];
  }

  async save(basket: Basket): Promise<Basket> {
    // Check if basket exists
    const existing = await queryOne<DbBasket>('SELECT "basketId" FROM basket WHERE "basketId" = $1', [basket.basketId]);

    if (existing) {
      await this.updateBasketRow(basket);
    } else {
      await this.insertBasketRow(basket);
    }

    if (existing || basket.items.length > 0) {
      await this.syncItems(basket);
    }

    return basket;
  }

  /** Shared column values for the basket row (excluding basketId and timestamps). */
  private basketColumnValues(basket: Basket): unknown[] {
    // Merge coupon into metadata so it persists across requests
    const rawMetadata = basket.metadata ? { ...basket.metadata } : {};
    const metadataToPersist = basket.coupon
      ? { ...rawMetadata, coupon: { ...basket.coupon, appliedAt: basket.coupon.appliedAt.toISOString() } }
      : rawMetadata;

    return [
      basket.customerId || null,
      basket.sessionId || null,
      basket.storeId || null,
      basket.channelId || null,
      basket.status,
      basket.currency,
      Object.keys(metadataToPersist).length > 0 ? JSON.stringify(metadataToPersist) : null,
      basket.expiresAt?.toISOString() || null,
      basket.convertedToOrderId || null,
    ];
  }

  private async updateBasketRow(basket: Basket): Promise<void> {
    const now = new Date().toISOString();
    await query(
      `UPDATE basket SET
        "customerId" = $1,
        "sessionId" = $2,
        "storeId" = $3,
        "channelId" = $4,
        status = $5,
        "currencyCode" = $6,
        metadata = $7,
        "expiresAt" = $8,
        "convertedToOrderId" = $9,
        "updatedAt" = $10,
        "lastActivityAt" = $11,
        "discountAmountCents" = $12
      WHERE "basketId" = $13`,
      [...this.basketColumnValues(basket), now, basket.lastActivityAt.toISOString(), basket.discountAmountCents, basket.basketId],
    );
  }

  private async insertBasketRow(basket: Basket): Promise<void> {
    const now = new Date().toISOString();
    await query(
      `INSERT INTO basket (
        "basketId", "customerId", "sessionId", "storeId", "channelId", status, "currencyCode",
        metadata, "expiresAt", "convertedToOrderId",
        "createdAt", "updatedAt", "lastActivityAt", "discountAmountCents"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [basket.basketId, ...this.basketColumnValues(basket), now, now, now, basket.discountAmountCents],
    );
  }

  async delete(basketId: string): Promise<void> {
    // Clear related records first to avoid foreign key violations
    await this.clearItems(basketId);

    // Clear analytics events referencing this basket (may not exist in all environments)
    try {
      await query('DELETE FROM "analyticsReportEvent" WHERE "basketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping analyticsReportEvent cleanup', { basketId, error: (e as Error).message });
    }

    // Clear basket analytics (may not exist in all environments)
    try {
      await query('DELETE FROM "basketAnalytics" WHERE "basketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping basketAnalytics cleanup', { basketId, error: (e as Error).message });
    }

    // Clear basket history
    try {
      await query('DELETE FROM "basketHistory" WHERE "basketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping basketHistory cleanup', { basketId, error: (e as Error).message });
    }

    // Clear basket discounts
    try {
      await query('DELETE FROM "basketDiscount" WHERE "basketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping basketDiscount cleanup', { basketId, error: (e as Error).message });
    }

    // Clear basket merge records (both source and target)
    try {
      await query('DELETE FROM "basketMerge" WHERE "sourceBasketId" = $1 OR "targetBasketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping basketMerge cleanup', { basketId, error: (e as Error).message });
    }

    // Clear checkout sessions referencing this basket (to allow basket deletion without FK violation)
    try {
      await query('DELETE FROM "checkoutSession" WHERE "basketId" = $1', [basketId]);
    } catch (e) {
      logger.warn('Skipping checkoutSession cleanup', { basketId, error: (e as Error).message });
    }

    // Finally delete the basket
    await query('DELETE FROM basket WHERE "basketId" = $1', [basketId]);
  }

  async addItem(basketId: string, item: BasketItem): Promise<BasketItem> {
    const now = new Date().toISOString();
    const itemId = item.basketItemId || generateUUID();
    const totalPriceCents = item.unitPrice.cents * item.quantity;
    const discountAmountCents = 0;
    const taxAmountCents = 0;
    const finalPriceCents = totalPriceCents - discountAmountCents + taxAmountCents;

    await query(
      `INSERT INTO "basketItem" (
        "basketItemId", "basketId", "productId", "productVariantId",
        sku, name, quantity, "unitPriceCents", "totalPriceCents", "discountAmountCents",
        "taxAmountCents", "finalPriceCents", "imageUrl", attributes,
        "itemType", "isGift", "giftMessage", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        itemId,
        basketId,
        item.productId,
        item.productVariantId || null,
        item.sku,
        item.name,
        item.quantity,
        item.unitPrice.cents,
        totalPriceCents,
        discountAmountCents,
        taxAmountCents,
        finalPriceCents,
        item.imageUrl || null,
        item.attributes ? JSON.stringify(item.attributes) : null,
        item.itemType,
        item.isGift,
        item.giftMessage || null,
        now,
        now,
      ],
    );

    // Update basket last activity
    await query('UPDATE basket SET "lastActivityAt" = $1, "updatedAt" = $1 WHERE "basketId" = $2', [now, basketId]);

    return item;
  }

  async updateItem(item: BasketItem): Promise<BasketItem> {
    const now = new Date().toISOString();

    await query(
      `UPDATE "basketItem" SET
        quantity = $1,
        "unitPriceCents" = $2,
        attributes = $3,
        "isGift" = $4,
        "giftMessage" = $5,
        "updatedAt" = $6
      WHERE "basketItemId" = $7`,
      [
        item.quantity,
        item.unitPrice.cents,
        item.attributes ? JSON.stringify(item.attributes) : null,
        item.isGift,
        item.giftMessage || null,
        now,
        item.basketItemId,
      ],
    );

    // Update basket last activity
    await query('UPDATE basket SET "lastActivityAt" = $1, "updatedAt" = $1 WHERE "basketId" = $2', [now, item.basketId]);

    return item;
  }

  async removeItem(basketItemId: string): Promise<void> {
    const now = new Date().toISOString();

    // Get basket ID before deleting
    const item = await queryOne<DbBasketItem>('SELECT "basketId" FROM "basketItem" WHERE "basketItemId" = $1', [basketItemId]);

    await query('DELETE FROM "basketItem" WHERE "basketItemId" = $1', [basketItemId]);

    if (item) {
      await query('UPDATE basket SET "lastActivityAt" = $1, "updatedAt" = $1 WHERE "basketId" = $2', [now, item.basketId]);
    }
  }

  async getItems(basketId: string): Promise<BasketItem[]> {
    return this.getItemsWithCurrency(basketId, 'USD');
  }

  private async getItemsWithCurrency(basketId: string, currency: string): Promise<BasketItem[]> {
    const rows = await query<DbBasketItem[]>(
      'SELECT "basketItemId", "createdAt", "updatedAt", "basketId", "productId", "productVariantId", "sku", "name", "quantity", "unitPriceCents", "totalPriceCents", "discountAmountCents", "taxAmountCents", "finalPriceCents", "imageUrl", "attributes", "itemType", "isGift", "giftMessage", "sellerId" FROM "basketItem" WHERE "basketId" = $1 ORDER BY "createdAt" ASC',
      [basketId],
    );

    return (rows || []).map(row => this.mapToBasketItem(row, basketId, currency));
  }

  async clearItems(basketId: string): Promise<void> {
    await query('DELETE FROM "basketItem" WHERE "basketId" = $1', [basketId]);
  }

  async findAbandonedBaskets(olderThanDays: number): Promise<Basket[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const rows = await query<DbBasket[]>(
      `SELECT ${BASKET_COLUMNS} FROM "basket" WHERE status = 'active' 
       AND "lastActivityAt" < $1 
       ORDER BY "lastActivityAt" ASC`,
      [cutoffDate.toISOString()],
    );

    const baskets: Basket[] = [];
    for (const row of rows || []) {
      const items = await this.getItemsWithCurrency(row.basketId, row.currencyCode);
      baskets.push(this.mapToBasket(row, items));
    }

    return baskets;
  }

  async findExpiredBaskets(): Promise<Basket[]> {
    const now = new Date().toISOString();

    const rows = await query<DbBasket[]>(
      `SELECT ${BASKET_COLUMNS} FROM "basket" WHERE status = 'active' 
       AND "expiresAt" < $1 
       ORDER BY "expiresAt" ASC`,
      [now],
    );

    const baskets: Basket[] = [];
    for (const row of rows || []) {
      const items = await this.getItemsWithCurrency(row.basketId, row.currencyCode);
      baskets.push(this.mapToBasket(row, items));
    }

    return baskets;
  }

  async markAsAbandoned(basketId: string): Promise<void> {
    await query('UPDATE basket SET status = \'abandoned\', "updatedAt" = $1 WHERE "basketId" = $2', [new Date().toISOString(), basketId]);
  }

  async mergeBaskets(sessionBasketId: string, customerBasketId: string): Promise<Basket> {
    const sessionBasket = await this.findById(sessionBasketId);
    if (!sessionBasket) {
      throw new BasketNotFoundError(sessionBasketId);
    }

    const customerBasket = await this.findById(customerBasketId);
    if (!customerBasket) {
      throw new BasketNotFoundError(customerBasketId);
    }

    // Ensure both baskets are active and not expired
    if (!sessionBasket.isActive) {
      throw new BasketNotActiveError(sessionBasketId);
    }
    if (sessionBasket.isExpired) {
      throw new BasketExpiredError(sessionBasketId);
    }
    if (!customerBasket.isActive) {
      throw new BasketNotActiveError(customerBasketId);
    }
    if (customerBasket.isExpired) {
      throw new BasketExpiredError(customerBasketId);
    }

    // Add session basket items to customer basket
    for (const item of sessionBasket.items) {
      // Create a new BasketItem for the customer basket with new ID
      const newItem = BasketItem.create({
        basketItemId: generateUUID(),
        basketId: customerBasketId,
        productId: item.productId,
        productVariantId: item.productVariantId,
        sku: item.sku,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        imageUrl: item.imageUrl,
        attributes: item.attributes,
        itemType: item.itemType as 'physical' | 'digital' | 'subscription' | 'service',
        isGift: item.isGift,
        giftMessage: item.giftMessage,
      });
      customerBasket.addItem(newItem);
    }

    // Save merged basket and mark session basket as merged atomically
    await withTransaction(async () => {
      await this.save(customerBasket);

      await query('UPDATE basket SET status = \'merged\', "updatedAt" = $1 WHERE "basketId" = $2', [
        new Date().toISOString(),
        sessionBasketId,
      ]);
    });

    return customerBasket;
  }

  // Private helper methods
  private async syncItems(basket: Basket): Promise<void> {
    // Get current items in DB
    const existingItems = await query<DbBasketItem[]>('SELECT "basketItemId" FROM "basketItem" WHERE "basketId" = $1', [basket.basketId]);
    const existingIds = new Set((existingItems || []).map(i => i.basketItemId));

    // Track items to keep
    const itemsToKeep = new Set<string>();

    for (const item of basket.items) {
      if (existingIds.has(item.basketItemId)) {
        // Update existing
        await this.updateItem(item);
        itemsToKeep.add(item.basketItemId);
      } else {
        // Add new
        await this.addItem(basket.basketId, item);
        itemsToKeep.add(item.basketItemId);
      }
    }

    // Remove items no longer in basket
    Array.from(existingIds).forEach(async id => {
      if (!itemsToKeep.has(id)) {
        await this.removeItem(id);
      }
    });
  }

  private mapToBasket(row: DbBasket, items: BasketItem[]): Basket {
    // Rehydrate coupon information from metadata if present
    const md = (row.metadata as Record<string, unknown> | null) ?? undefined;
    const couponContainer: Record<string, unknown> | undefined =
      md && typeof md === 'object' && 'coupon' in md ? (md as Record<string, unknown>) : undefined;
    const couponRaw = couponContainer && (couponContainer.coupon as Record<string, unknown>);
    const coupon = couponRaw
      ? {
          couponCode: String(couponRaw.couponCode as string),
          discountType: (couponRaw.discountType as 'percentage' | 'fixed') || 'fixed',
          discountValue: Number(couponRaw.discountValue as number),
          appliedAt: new Date(String(couponRaw.appliedAt)),
        }
      : undefined;

    return Basket.reconstitute({
      basketId: row.basketId,
      customerId: row.customerId ?? undefined,
      sessionId: row.sessionId ?? undefined,
      storeId: row.storeId ?? undefined,
      channelId: row.channelId ?? undefined,
      status: row.status as BasketStatus,
      currency: row.currencyCode,
      items,
      metadata: md,
      coupon,
      discountAmountCents: row.discountAmountCents != null ? Number(row.discountAmountCents) : undefined,
      expiresAt: row.expiresAt ? new Date(row.expiresAt) : undefined,
      convertedToOrderId: row.convertedToOrderId ?? undefined,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      lastActivityAt: new Date(row.lastActivityAt),
    });
  }

  private mapToBasketItem(row: DbBasketItem, basketId: string, currency: string = 'USD'): BasketItem {
    return BasketItem.reconstitute({
      basketItemId: row.basketItemId,
      basketId: basketId,
      productId: row.productId,
      productVariantId: row.productVariantId ?? undefined,
      sku: row.sku,
      name: row.name,
      quantity: Number(row.quantity),
      unitPrice: Money.fromCents(Number(row.unitPriceCents), currency),
      imageUrl: row.imageUrl ?? undefined,
      attributes: (row.attributes as Record<string, unknown> | undefined) ?? undefined,
      itemType: (row.itemType as 'physical' | 'digital' | 'subscription' | 'service') || 'physical',
      isGift: Boolean(row.isGift),
      giftMessage: row.giftMessage ?? undefined,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    });
  }
}

// Export singleton instance
export default new BasketRepo();
