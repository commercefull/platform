import { query, queryOne } from '../../../../libs/db';
import { FailedToCreateProductError } from '../../domain/errors/ProductErrors';

import type { ProductQaStatus, ProductQa, ProductQaCreateParams } from '../../domain/repositories/ProductCatalogPorts';
import type { ProductQa as DbProductQa } from '../../../../libs/db/types';
import { PRODUCT_QA_COLUMNS } from 'libs/db/columns';
export type { ProductQaStatus, ProductQa } from '../../domain/repositories/ProductCatalogPorts';

class ProductQaRepo {
  async findByProduct(productId: string, status?: ProductQaStatus): Promise<ProductQa[]> {
    let sql = `SELECT ${PRODUCT_QA_COLUMNS} FROM "productQa" WHERE "productId" = $1`;
    const params: unknown[] = [productId];

    if (status) {
      sql += ` AND "status" = $2`;
      params.push(status);
    }

    sql += ` ORDER BY "createdAt" DESC`;
    return (await query<DbProductQa[]>(sql, params)) || [];
  }

  async findById(productQaId: string): Promise<ProductQa | null> {
    return queryOne<DbProductQa>(`SELECT ${PRODUCT_QA_COLUMNS} FROM "productQa" WHERE "productQaId" = $1`, [productQaId]);
  }

  async create(params: ProductQaCreateParams): Promise<ProductQa> {
    const now = new Date();
    const result = await queryOne<DbProductQa>(
      `INSERT INTO "productQa" ("productId", "customerId", "question", "status", "askerName", "askerEmail", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        params.productId,
        params.customerId || null,
        params.question,
        params.status || 'pending',
        params.askerName || null,
        params.askerEmail || null,
        now,
        now,
      ],
    );
    if (!result) throw new FailedToCreateProductError();
    return result;
  }

  async updateStatus(productQaId: string, status: ProductQaStatus): Promise<ProductQa | null> {
    return queryOne<DbProductQa>(`UPDATE "productQa" SET "status" = $1, "updatedAt" = $2 WHERE "productQaId" = $3 RETURNING *`, [
      status,
      new Date(),
      productQaId,
    ]);
  }
}

export default new ProductQaRepo();
