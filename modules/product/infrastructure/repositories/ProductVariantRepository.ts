/**
 * Product Variant Repository Implementation
 * PostgreSQL implementation for product variants
 */

import { query, queryOne } from '../../../../libs/db';
import { ProductVariant, VariantAttribute } from '../../domain/entities/ProductVariant';
import { Dimensions } from '../../domain/valueObjects/Dimensions';
import { ProductVariant as DbProductVariant } from '../../../../libs/db/types';
import { PaginationOptions, PaginatedResult } from 'libs/types/pagination';
import { keysetPredicate, nextCursorFor } from '../../../../libs/db/pagination';

import { PRODUCT_VARIANT_COLUMNS } from 'libs/db/columns';
interface VariantAttributeRow {
  attributeId: string;
  attributeName: string;
  value: string | null;
  displayValue: string | null;
}

export interface ProductVariantFilters {
  productId?: string;
  sku?: string;
  isActive?: boolean;
  isDefault?: boolean;
  inStock?: boolean;
  attributes?: Record<string, string>;
}

export class ProductVariantRepository {
  async findById(variantId: string): Promise<ProductVariant | null> {
    const row = await queryOne<DbProductVariant>(
      'SELECT "productVariantId", "createdAt", "updatedAt", "productId", "sku", "name", "status", "isDefault", "weight", "length", "width", "height", "optionValues", "inventoryPolicy", "barcode", "mpn", "position" FROM "productVariant" WHERE "productVariantId" = $1',
      [variantId],
    );

    if (!row) return null;

    const attributes = await this.getVariantAttributes(row.productVariantId);

    return this.mapToProductVariant(row, attributes);
  }

  async findByProductId(productId: string): Promise<ProductVariant[]> {
    const rows = await query<DbProductVariant[]>(
      'SELECT "productVariantId", "createdAt", "updatedAt", "productId", "sku", "name", "status", "isDefault", "weight", "length", "width", "height", "optionValues", "inventoryPolicy", "barcode", "mpn", "position" FROM "productVariant" WHERE "productId" = $1 ORDER BY "position" ASC, "createdAt" ASC',
      [productId],
    );

    const variants: ProductVariant[] = [];
    for (const row of rows || []) {
      const attributes = await this.getVariantAttributes(row.productVariantId);
      variants.push(this.mapToProductVariant(row, attributes));
    }

    return variants;
  }

  async findBySku(sku: string): Promise<ProductVariant | null> {
    const row = await queryOne<DbProductVariant>(
      'SELECT "productVariantId", "createdAt", "updatedAt", "productId", "sku", "name", "status", "isDefault", "weight", "length", "width", "height", "optionValues", "inventoryPolicy", "barcode", "mpn", "position" FROM "productVariant" WHERE sku = $1',
      [sku],
    );

    if (!row) return null;

    const attributes = await this.getVariantAttributes(row.productVariantId);

    return this.mapToProductVariant(row, attributes);
  }

  async findDefaultVariant(productId: string): Promise<ProductVariant | null> {
    const row = await queryOne<DbProductVariant>(
      'SELECT "productVariantId", "createdAt", "updatedAt", "productId", "sku", "name", "status", "isDefault", "weight", "length", "width", "height", "optionValues", "inventoryPolicy", "barcode", "mpn", "position" FROM "productVariant" WHERE "productId" = $1 AND "isDefault" = true AND status = \'active\'',
      [productId],
    );

    if (!row) return null;

    const attributes = await this.getVariantAttributes(row.productVariantId);

    return this.mapToProductVariant(row, attributes);
  }

  async findAll(filters?: ProductVariantFilters, pagination?: PaginationOptions): Promise<PaginatedResult<ProductVariant>> {
    const limit = pagination?.limit || 20;
    const offset = pagination?.offset || 0;

    const { whereClause, params } = this.buildWhereClause(filters);

    if (pagination?.cursor) {
      const rows = await query<DbProductVariant[]>(
        `SELECT ${PRODUCT_VARIANT_COLUMNS} FROM "productVariant" ${whereClause}${keysetPredicate('productVariantId', params.length + 1)}
         ORDER BY "productVariantId" DESC
         LIMIT $${params.length + 2}`,
        [...params, pagination.cursor, limit],
      );
      const variants: ProductVariant[] = [];
      for (const row of rows || []) {
        const attributes = await this.getVariantAttributes(row.productVariantId);
        variants.push(this.mapToProductVariant(row, attributes));
      }
      return {
        data: variants,
        total: -1,
        limit,
        offset: 0,
        hasMore: variants.length === limit,
        length: variants.length,
        nextCursor: nextCursorFor(variants, v => v.variantId, limit),
      };
    }

    const countResult = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM "productVariant" ${whereClause}`, params);
    const total = parseInt(countResult?.count || '0');

    const rows = await query<DbProductVariant[]>(
      `SELECT ${PRODUCT_VARIANT_COLUMNS} FROM "productVariant" ${whereClause}
       ORDER BY "position" ASC, "createdAt" ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );

    const variants: ProductVariant[] = [];
    for (const row of rows || []) {
      const attributes = await this.getVariantAttributes(row.productVariantId);
      variants.push(this.mapToProductVariant(row, attributes));
    }

    return {
      data: variants,
      total,
      limit,
      offset,
      hasMore: offset + variants.length < total,
      length: total,
    };
  }

  async save(variant: ProductVariant): Promise<ProductVariant> {
    const now = new Date().toISOString();

    const existing = await queryOne<{ productVariantId: string }>(
      'SELECT "productVariantId" FROM "productVariant" WHERE "productVariantId" = $1',
      [variant.variantId],
    );

    if (existing) {
      await query(
        `UPDATE "productVariant" SET
          sku = $1, name = $2,
          weight = $3, length = $4, width = $5, height = $6,
          "isDefault" = $7, status = $8, position = $9,
          "optionValues" = $10, barcode = $11, mpn = $12, "updatedAt" = $13
        WHERE "productVariantId" = $14`,
        [
          variant.sku,
          variant.name,
          variant.dimensions.weight ? String(variant.dimensions.weight) : null,
          variant.dimensions.length ? String(variant.dimensions.length) : null,
          variant.dimensions.width ? String(variant.dimensions.width) : null,
          variant.dimensions.height ? String(variant.dimensions.height) : null,
          variant.isDefault,
          variant.isActive ? 'active' : 'inactive',
          variant.position,
          {},
          variant.barcode ?? null,
          null,
          now,
          variant.variantId,
        ],
      );
    } else {
      await query(
        `INSERT INTO "productVariant" (
          "productVariantId", "productId", sku, name,
          weight, length, width, height,
          "isDefault", status, position, "optionValues", barcode, mpn, "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          variant.variantId,
          variant.productId,
          variant.sku,
          variant.name,
          variant.dimensions.weight ? String(variant.dimensions.weight) : null,
          variant.dimensions.length ? String(variant.dimensions.length) : null,
          variant.dimensions.width ? String(variant.dimensions.width) : null,
          variant.dimensions.height ? String(variant.dimensions.height) : null,
          variant.isDefault,
          variant.isActive ? 'active' : 'inactive',
          variant.position,
          {},
          variant.barcode ?? null,
          null,
          now,
          now,
        ],
      );
    }

    await query(`UPDATE "productVariant" SET "inventoryPolicy" = $1 WHERE "productVariantId" = $2`, [
      variant.inventoryPolicy,
      variant.variantId,
    ]);

    // Sync attributes
    await this.syncVariantAttributes(variant);

    return variant;
  }

  async delete(variantId: string): Promise<void> {
    const now = new Date().toISOString();
    await query('UPDATE "productVariant" SET status = \'archived\', "updatedAt" = $1 WHERE "productVariantId" = $2', [now, variantId]);
  }

  // Helper methods
  private async getVariantAttributes(variantId: string): Promise<VariantAttribute[]> {
    const rows = await query<VariantAttributeRow[]>(
      `SELECT pav."attributeId", pa."name" AS "attributeName", pav."value", pav."valueText" AS "displayValue"
       FROM "productAttributeValueMap" pav
       JOIN "productAttribute" pa ON pa."productAttributeId" = pav."attributeId"
       WHERE pav."productVariantId" = $1
       ORDER BY pa."name" ASC`,
      [variantId],
    );

    return (rows || []).map(row => ({
      attributeId: row.attributeId,
      attributeName: row.attributeName,
      value: row.value ?? row.displayValue ?? '',
      displayValue: row.displayValue ?? undefined,
    }));
  }

  private async syncVariantAttributes(variant: ProductVariant): Promise<void> {
    // Remove existing attributes
    await query('DELETE FROM "productAttributeValueMap" WHERE "productVariantId" = $1', [variant.variantId]);

    // Insert new attributes
    for (const attr of variant.attributes) {
      await query(
        `INSERT INTO "productAttributeValueMap" (
          "productId", "productVariantId", "attributeId", "value", "valueText", "isSystem", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, false, NOW(), NOW())`,
        [variant.productId, variant.variantId, attr.attributeId, attr.value, attr.displayValue || attr.value],
      );
    }
  }

  private buildWhereClause(filters?: ProductVariantFilters): { whereClause: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters?.productId) {
      conditions.push('"productId" = $' + (params.length + 1));
      params.push(filters.productId);
    }

    if (filters?.sku) {
      conditions.push('sku = $' + (params.length + 1));
      params.push(filters.sku);
    }

    if (filters?.isActive !== undefined) {
      conditions.push('status = $' + (params.length + 1));
      params.push(filters.isActive ? 'active' : 'inactive');
    }

    if (filters?.isDefault !== undefined) {
      conditions.push('"isDefault" = $' + (params.length + 1));
      params.push(filters.isDefault);
    }

    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }

  private mapToProductVariant(row: DbProductVariant, attributes: VariantAttribute[]): ProductVariant {
    return ProductVariant.reconstitute({
      variantId: row.productVariantId,
      productId: row.productId,
      sku: row.sku,
      name: row.name ?? '',
      dimensions: Dimensions.create({
        weight: row.weight ? parseFloat(row.weight) : undefined,
        length: row.length ? parseFloat(row.length) : undefined,
        width: row.width ? parseFloat(row.width) : undefined,
        height: row.height ? parseFloat(row.height) : undefined,
      }),
      attributes,
      stockQuantity: 0,
      lowStockThreshold: 5,
      inventoryPolicy:
        ((row as DbProductVariant & { inventoryPolicy?: 'tracked' | 'unlimited' | 'backorderable' }).inventoryPolicy as
          'tracked' | 'unlimited' | 'backorderable' | undefined) ?? 'tracked',
      isDefault: Boolean(row.isDefault),
      isActive: row.status === 'active',
      position: row.position ?? 0,
      barcode: row.barcode ?? undefined,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    });
  }
}

export default new ProductVariantRepository();
