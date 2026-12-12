import { query, queryOne } from '../../../../libs/db';
import { FailedToCreateProductError } from '../../domain/errors/ProductErrors';

import type { ProductReviewMedia, ProductReviewMediaCreateParams } from '../../domain/repositories/ProductCatalogPorts';
import type { ProductReviewMedia as DbProductReviewMedia } from '../../../../libs/db/types';
import { PRODUCT_REVIEW_MEDIA_COLUMNS } from 'libs/db/columns';
export type { ProductReviewMedia } from '../../domain/repositories/ProductCatalogPorts';

class ProductReviewMediaRepo {
  async findByReview(productReviewId: string): Promise<ProductReviewMedia[]> {
    return (
      (await query<DbProductReviewMedia[]>(
        `SELECT ${PRODUCT_REVIEW_MEDIA_COLUMNS} FROM "productReviewMedia" WHERE "reviewId" = $1 ORDER BY "createdAt" ASC`,
        [productReviewId],
      )) || []
    );
  }

  async create(params: ProductReviewMediaCreateParams): Promise<ProductReviewMedia> {
    const now = new Date();
    const result = await queryOne<DbProductReviewMedia>(
      `INSERT INTO "productReviewMedia" ("reviewId", "url", "type", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [params.reviewId, params.url, params.type, now, now],
    );
    if (!result) throw new FailedToCreateProductError();
    return result;
  }

  async delete(productReviewMediaId: string): Promise<boolean> {
    const result = await queryOne<{ productReviewMediaId: string }>(
      `DELETE FROM "productReviewMedia" WHERE "productReviewMediaId" = $1 RETURNING "productReviewMediaId"`,
      [productReviewMediaId],
    );
    return !!result;
  }
}

export default new ProductReviewMediaRepo();
