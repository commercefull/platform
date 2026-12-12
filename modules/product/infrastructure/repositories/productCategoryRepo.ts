import { query, queryOne } from '../../../../libs/db';
import { FailedToCreateProductError } from '../../domain/errors/ProductErrors';

import type {
  ProductCategoryRow,
  ProductCategoryCreateParams,
  ProductCategoryUpdateParams,
} from '../../domain/repositories/ProductCatalogPorts';
import type { ProductCategory as DbProductCategory } from '../../../../libs/db/types';
import { PRODUCT_CATEGORY_COLUMNS } from 'libs/db/columns';
export type { ProductCategoryCreateParams, ProductCategoryUpdateParams } from '../../domain/repositories/ProductCatalogPorts';
export type ProductCategory = ProductCategoryRow;

class ProductCategoryRepo {
  async findAll(includeDeleted = false): Promise<ProductCategory[]> {
    const sql = includeDeleted
      ? `SELECT ${PRODUCT_CATEGORY_COLUMNS} FROM "productCategory" ORDER BY "position" ASC, "name" ASC`
      : `SELECT ${PRODUCT_CATEGORY_COLUMNS} FROM "productCategory" ORDER BY "position" ASC, "name" ASC`;
    return (await query<DbProductCategory[]>(sql)) || [];
  }

  async findById(productCategoryId: string): Promise<ProductCategory | null> {
    return queryOne<DbProductCategory>(`SELECT ${PRODUCT_CATEGORY_COLUMNS} FROM "productCategory" WHERE "productCategoryId" = $1`, [
      productCategoryId,
    ]);
  }

  async findBySlug(slug: string): Promise<ProductCategory | null> {
    return queryOne<DbProductCategory>(`SELECT ${PRODUCT_CATEGORY_COLUMNS} FROM "productCategory" WHERE "slug" = $1`, [slug]);
  }

  async create(params: ProductCategoryCreateParams): Promise<ProductCategory> {
    const now = new Date();
    const result = await queryOne<DbProductCategory>(
      `INSERT INTO "productCategory" ("name", "slug", "description", "parentId", "position", "isActive", "imageUrl", "metaTitle", "metaDescription", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        params.name,
        params.slug,
        params.description || null,
        params.parentId || null,
        params.position ?? 0,
        params.isActive ?? true,
        params.imageUrl || null,
        params.metaTitle || null,
        params.metaDescription || null,
        now,
        now,
      ],
    );
    if (!result) throw new FailedToCreateProductError();
    return result;
  }

  async update(productCategoryId: string, params: ProductCategoryUpdateParams): Promise<ProductCategory | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        fields.push(`"${key}" = $${i++}`);
        values.push(value);
      }
    }

    if (fields.length === 0) return this.findById(productCategoryId);

    fields.push(`"updatedAt" = $${i++}`);
    values.push(new Date(), productCategoryId);

    return queryOne<DbProductCategory>(
      `UPDATE "productCategory" SET ${fields.join(', ')} WHERE "productCategoryId" = $${i} RETURNING *`,
      values,
    );
  }

  async softDelete(productCategoryId: string): Promise<boolean> {
    const result = await queryOne<{ productCategoryId: string }>(
      `DELETE FROM "productCategory" WHERE "productCategoryId" = $1 RETURNING "productCategoryId"`,
      [new Date(), productCategoryId],
    );
    return !!result;
  }
}

export default new ProductCategoryRepo();
