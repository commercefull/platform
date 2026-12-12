import { query, queryOne } from '../../../../libs/db';
import { withTransaction } from '../../../../libs/db';
import {
  Table,
  PromotionProductDiscount,
  PromotionProductDiscountItem,
  PromotionProductDiscountCustomerGroup,
} from '../../../../libs/db/types';
import { FailedToCreatePromotionError, DiscountNotFoundError } from '../../domain/errors/PromotionErrors';
import { buildOrderClause } from '../../../../libs/db/searchHelpers';

// ORDER BY cannot be parameterized — sort keys must come from this allowlist (SEC-01).
const DISCOUNT_SORTABLE_COLUMNS = ['name', 'discountType', 'priority', 'startDate', 'endDate', 'createdAt', 'updatedAt'] as const;
import type { PromotionProductDiscount as DbPromotionProductDiscount } from '../../../../libs/db/types';
import type { PromotionProductDiscountItem as DbPromotionProductDiscountItem } from '../../../../libs/db/types';
import type { PromotionProductDiscountCustomerGroup as DbPromotionProductDiscountCustomerGroup } from '../../../../libs/db/types';

// Table name constants
const DISCOUNT_TABLE = Table.PromotionProductDiscount;
const DISCOUNT_ITEM_TABLE = Table.PromotionProductDiscountItem;
const DISCOUNT_CUSTOMER_GROUP_TABLE = Table.PromotionProductDiscountCustomerGroup;

/**
 * Discount types
 */
export type DiscountType = 'percentage' | 'fixed_amount';

/**
 * Discount applies to types
 */
export type AppliesTo = 'specific_products' | 'all_products';

/**
 * Input for creating a product discount
 */
export interface CreateProductDiscountInput {
  promotionId?: string;
  name: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  currencyCode?: string;
  startDate?: Date;
  endDate?: Date;
  isActive?: boolean;
  priority?: number;
  appliesTo?: AppliesTo;
  minimumQuantity?: number;
  maximumQuantity?: number;
  minimumAmountCents?: number;
  maximumDiscountAmountCents?: number;
  stackable?: boolean;
  displayOnProductPage?: boolean;
  displayInListing?: boolean;
  badgeText?: string;
  badgeStyle?: Record<string, unknown>;
  organizationId?: string;
}

/**
 * Input for updating a product discount
 */
export type UpdateProductDiscountInput = Partial<CreateProductDiscountInput>;

/**
 * Input for creating a discount item
 */
export interface CreateDiscountItemInput {
  promotionProductDiscountId: string;
  productId?: string;
  productVariantId?: string;
  productCategoryId?: string;
  itemType: 'product' | 'variant' | 'category';
}

// `||`-style defaulting kept out of the create params to keep complexity low.
function fallback<T>(value: T | undefined | null, defaultValue: T): T {
  return value || defaultValue;
}

function discountInsertValues(input: CreateProductDiscountInput, now: Date): unknown[] {
  return [
    fallback(input.promotionId, null),
    input.name,
    fallback(input.description, null),
    input.discountType,
    input.discountValue,
    fallback(input.currencyCode, 'USD'),
    fallback(input.startDate, now),
    fallback(input.endDate, null),
    input.isActive !== false,
    fallback(input.priority, 0),
    fallback(input.appliesTo, 'specific_products'),
    fallback(input.minimumQuantity, 1),
    fallback(input.maximumQuantity, null),
    fallback(input.minimumAmountCents, null),
    fallback(input.maximumDiscountAmountCents, null),
    fallback(input.stackable, false),
    input.displayOnProductPage !== false,
    input.displayInListing !== false,
    fallback(input.badgeText, null),
    input.badgeStyle ? JSON.stringify(input.badgeStyle) : null,
    fallback(input.organizationId, null),
    now,
    now,
  ];
}

/**
 * Repository for managing product discounts
 */
class DiscountRepo {
  /**
   * Create a new product discount
   */
  async create(input: CreateProductDiscountInput): Promise<PromotionProductDiscount> {
    const now = new Date();

    const discount = await queryOne<DbPromotionProductDiscount>(
      `INSERT INTO "${DISCOUNT_TABLE}" (
        "promotionId", "name", "description", "discountType", "discountValue",
        "currencyCode", "startDate", "endDate", "isActive", "priority",
        "appliesTo", "minimumQuantity", "maximumQuantity", "minimumAmountCents",
        "maximumDiscountAmountCents", "stackable", "displayOnProductPage", "displayInListing",
        "badgeText", "badgeStyle", "organizationId", "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
      ) RETURNING *`,
      discountInsertValues(input, now),
    );

    if (!discount) {
      throw new FailedToCreatePromotionError('Failed to create product discount');
    }

    return discount;
  }

  /**
   * Update an existing product discount
   */
  async update(id: string, input: UpdateProductDiscountInput): Promise<PromotionProductDiscount> {
    const updateFields: string[] = [];
    const params: unknown[] = [id];
    let paramIndex = 2;

    const allowedFields = [
      'promotionId',
      'name',
      'description',
      'discountType',
      'discountValue',
      'currencyCode',
      'startDate',
      'endDate',
      'isActive',
      'priority',
      'appliesTo',
      'minimumQuantity',
      'maximumQuantity',
      'minimumAmountCents',
      'maximumDiscountAmountCents',
      'stackable',
      'displayOnProductPage',
      'displayInListing',
      'badgeText',
      'badgeStyle',
      'organizationId',
    ];

    for (const [key, value] of Object.entries(input)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex}`);
        if (key === 'badgeStyle' && typeof value === 'object') {
          params.push(JSON.stringify(value));
        } else {
          params.push(value);
        }
        paramIndex++;
      }
    }

    updateFields.push(`"updatedAt" = $${paramIndex}`);
    params.push(new Date());

    if (updateFields.length === 1) {
      const discount = await this.findById(id);
      if (!discount) {
        throw new DiscountNotFoundError(id);
      }
      return discount;
    }

    const discount = await queryOne<DbPromotionProductDiscount>(
      `UPDATE "${DISCOUNT_TABLE}" SET ${updateFields.join(', ')} 
       WHERE "promotionProductDiscountId" = $1 RETURNING *`,
      params,
    );

    if (!discount) {
      throw new DiscountNotFoundError(id);
    }

    return discount;
  }

  /**
   * Find a product discount by ID
   */
  async findById(id: string): Promise<PromotionProductDiscount | null> {
    return await queryOne<DbPromotionProductDiscount>(`SELECT * FROM "${DISCOUNT_TABLE}" WHERE "promotionProductDiscountId" = $1`, [id]);
  }

  /**
   * Find all product discounts with filters
   */
  async findAll(
    filters: {
      promotionId?: string;
      organizationId?: string;
      isActive?: boolean;
      discountType?: DiscountType;
      startBefore?: Date;
      endAfter?: Date;
    } = {},
    options: {
      limit?: number;
      offset?: number;
      orderBy?: string;
      direction?: 'ASC' | 'DESC';
    } = {},
  ): Promise<PromotionProductDiscount[]> {
    const { promotionId, organizationId, isActive, discountType, startBefore, endAfter } = filters;
    const { limit = 50, offset = 0, orderBy = 'priority', direction = 'DESC' } = options;

    let sql = `SELECT * FROM "${DISCOUNT_TABLE}" WHERE 1=1`;
    const params: unknown[] = [];
    let paramIndex = 1;

    if (promotionId) {
      sql += ` AND "promotionId" = $${paramIndex}`;
      params.push(promotionId);
      paramIndex++;
    }

    if (organizationId) {
      sql += ` AND "organizationId" = $${paramIndex}`;
      params.push(organizationId);
      paramIndex++;
    }

    if (isActive !== undefined) {
      sql += ` AND "isActive" = $${paramIndex}`;
      params.push(isActive);
      paramIndex++;
    }

    if (discountType) {
      sql += ` AND "discountType" = $${paramIndex}`;
      params.push(discountType);
      paramIndex++;
    }

    if (startBefore) {
      sql += ` AND "startDate" <= $${paramIndex}`;
      params.push(startBefore);
      paramIndex++;
    }

    if (endAfter) {
      sql += ` AND ("endDate" IS NULL OR "endDate" >= $${paramIndex})`;
      params.push(endAfter);
      paramIndex++;
    }

    sql += ` ORDER BY ${buildOrderClause(orderBy, direction, DISCOUNT_SORTABLE_COLUMNS, 'priority')} LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    return (await query<DbPromotionProductDiscount[]>(sql, params)) || [];
  }

  /**
   * Find active product discounts
   */
  async findActive(organizationId?: string): Promise<PromotionProductDiscount[]> {
    const now = new Date();

    return this.findAll(
      {
        organizationId,
        isActive: true,
        startBefore: now,
        endAfter: now,
      },
      {
        orderBy: 'priority',
        direction: 'DESC',
      },
    );
  }

  /**
   * Delete a product discount
   */
  async delete(id: string): Promise<boolean> {
    return withTransaction(async tx => {
      // Delete related items first
      await tx.query(`DELETE FROM "${DISCOUNT_ITEM_TABLE}" WHERE "promotionProductDiscountId" = $1`, [id]);
      await tx.query(`DELETE FROM "${DISCOUNT_CUSTOMER_GROUP_TABLE}" WHERE "promotionProductDiscountId" = $1`, [id]);

      const result = await tx.queryOne<{ promotionProductDiscountId: string }>(
        `DELETE FROM "${DISCOUNT_TABLE}" WHERE "promotionProductDiscountId" = $1 RETURNING "promotionProductDiscountId"`,
        [id],
      );

      return !!result;
    });
  }

  // DISCOUNT ITEM METHODS

  /**
   * Add an item to a discount
   */
  async addItem(input: CreateDiscountItemInput): Promise<PromotionProductDiscountItem> {
    const now = new Date();

    const item = await queryOne<DbPromotionProductDiscountItem>(
      `INSERT INTO "${DISCOUNT_ITEM_TABLE}" (
        "promotionProductDiscountId", "productId", "productVariantId",
        "productCategoryId", "itemType", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        input.promotionProductDiscountId,
        input.productId || null,
        input.productVariantId || null,
        input.productCategoryId || null,
        input.itemType,
        now,
        now,
      ],
    );

    if (!item) {
      throw new FailedToCreatePromotionError('Failed to add discount item');
    }

    return item;
  }

  /**
   * Find items by discount ID
   */
  async findItemsByDiscountId(discountId: string): Promise<PromotionProductDiscountItem[]> {
    return (
      (await query<DbPromotionProductDiscountItem[]>(`SELECT * FROM "${DISCOUNT_ITEM_TABLE}" WHERE "promotionProductDiscountId" = $1`, [
        discountId,
      ])) || []
    );
  }

  /**
   * Remove an item from a discount
   */
  async removeItem(itemId: string): Promise<boolean> {
    const result = await queryOne<{ promotionProductDiscountItemId: string }>(
      `DELETE FROM "${DISCOUNT_ITEM_TABLE}" WHERE "promotionProductDiscountItemId" = $1 RETURNING "promotionProductDiscountItemId"`,
      [itemId],
    );
    return !!result;
  }

  // CUSTOMER GROUP METHODS

  /**
   * Add a customer group to a discount
   */
  async addCustomerGroup(discountId: string, customerGroupId: string): Promise<PromotionProductDiscountCustomerGroup> {
    const now = new Date();

    const group = await queryOne<DbPromotionProductDiscountCustomerGroup>(
      `INSERT INTO "${DISCOUNT_CUSTOMER_GROUP_TABLE}" (
        "promotionProductDiscountId", "customerGroupId", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4) RETURNING *`,
      [discountId, customerGroupId, now, now],
    );

    if (!group) {
      throw new FailedToCreatePromotionError('Failed to add customer group to discount');
    }

    return group;
  }

  /**
   * Find customer groups by discount ID
   */
  async findCustomerGroupsByDiscountId(discountId: string): Promise<PromotionProductDiscountCustomerGroup[]> {
    return (
      (await query<DbPromotionProductDiscountCustomerGroup[]>(
        `SELECT * FROM "${DISCOUNT_CUSTOMER_GROUP_TABLE}" WHERE "promotionProductDiscountId" = $1`,
        [discountId],
      )) || []
    );
  }

  /**
   * Remove a customer group from a discount
   */
  async removeCustomerGroup(groupId: string): Promise<boolean> {
    const result = await queryOne<{ promotionProductDiscountCustomerGroupId: string }>(
      `DELETE FROM "${DISCOUNT_CUSTOMER_GROUP_TABLE}" WHERE "promotionProductDiscountCustomerGroupId" = $1 RETURNING "promotionProductDiscountCustomerGroupId"`,
      [groupId],
    );
    return !!result;
  }

  // BUSINESS LOGIC METHODS

  /**
   * Find discounts applicable to a product
   */
  async findDiscountsForProduct(productId: string, organizationId?: string): Promise<PromotionProductDiscount[]> {
    const now = new Date();

    let sql = `
      SELECT DISTINCT d.* FROM "${DISCOUNT_TABLE}" d
      LEFT JOIN "${DISCOUNT_ITEM_TABLE}" i ON d."promotionProductDiscountId" = i."promotionProductDiscountId"
      WHERE d."isActive" = true
        AND d."startDate" <= $1
        AND (d."endDate" IS NULL OR d."endDate" >= $1)
        AND (
          d."appliesTo" = 'all_products'
          OR (d."appliesTo" = 'specific_products' AND i."productId" = $2)
        )
    `;

    const params: unknown[] = [now, productId];
    let paramIndex = 3;

    if (organizationId) {
      sql += ` AND d."organizationId" = $${paramIndex}`;
      params.push(organizationId);
    }

    sql += ` ORDER BY d."priority" DESC`;

    return (await query<DbPromotionProductDiscount[]>(sql, params)) || [];
  }

  /**
   * Find discounts applicable to a category
   */
  async findDiscountsForCategory(categoryId: string, organizationId?: string): Promise<PromotionProductDiscount[]> {
    const now = new Date();

    let sql = `
      SELECT DISTINCT d.* FROM "${DISCOUNT_TABLE}" d
      LEFT JOIN "${DISCOUNT_ITEM_TABLE}" i ON d."promotionProductDiscountId" = i."promotionProductDiscountId"
      WHERE d."isActive" = true
        AND d."startDate" <= $1
        AND (d."endDate" IS NULL OR d."endDate" >= $1)
        AND (
          d."appliesTo" = 'all_products'
          OR (d."appliesTo" = 'specific_products' AND i."productCategoryId" = $2)
        )
    `;

    const params: unknown[] = [now, categoryId];
    let paramIndex = 3;

    if (organizationId) {
      sql += ` AND d."organizationId" = $${paramIndex}`;
      params.push(organizationId);
    }

    sql += ` ORDER BY d."priority" DESC`;

    return (await query<DbPromotionProductDiscount[]>(sql, params)) || [];
  }

  /**
   * Calculate discount amount for a given price
   */
  calculateDiscount(discount: PromotionProductDiscount, priceCents: number, quantity: number = 1): number {
    // Check minimum quantity
    if (discount.minimumQuantity && quantity < discount.minimumQuantity) {
      return 0;
    }

    // Check maximum quantity
    const applicableQuantity = discount.maximumQuantity ? Math.min(quantity, discount.maximumQuantity) : quantity;

    // Check minimum amount
    const totalPriceCents = priceCents * applicableQuantity;
    if (discount.minimumAmountCents && totalPriceCents < Number(discount.minimumAmountCents)) {
      return 0;
    }

    let discountAmountCents: number;

    if (discount.discountType === 'percentage') {
      discountAmountCents = Math.round((totalPriceCents * Number(discount.discountValue)) / 100);
    } else {
      discountAmountCents = Math.round(Number(discount.discountValue)) * applicableQuantity;
    }

    // Apply maximum discount cap
    if (discount.maximumDiscountAmountCents && discountAmountCents > Number(discount.maximumDiscountAmountCents)) {
      discountAmountCents = Number(discount.maximumDiscountAmountCents);
    }

    return Math.min(discountAmountCents, totalPriceCents);
  }
}

// Export singleton instance
export default new DiscountRepo();
