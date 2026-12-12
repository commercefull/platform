import { queryOne, query } from '../../../../libs/db';
import { Table, ProductAttributeValue } from '../../../../libs/db/types';
import type { ProductAttributeValue as DbProductAttributeValue } from '../../../../libs/db/types';

import { PRODUCT_ATTRIBUTE_VALUE_COLUMNS } from 'libs/db/columns';
// Use ProductAttributeValue type directly from libs/db/types.ts
export type { ProductAttributeValue };

export class ProductAttributeRepo {
  async findOne(id: string): Promise<ProductAttributeValue | null> {
    return queryOne<DbProductAttributeValue>(
      `SELECT ${PRODUCT_ATTRIBUTE_VALUE_COLUMNS} FROM "${Table.ProductAttributeValue}" WHERE "productAttributeValueId" = $1`,
      [id],
    );
  }

  async findByAttribute(attributeId: string): Promise<ProductAttributeValue[]> {
    return (
      (await query<DbProductAttributeValue[]>(
        `SELECT ${PRODUCT_ATTRIBUTE_VALUE_COLUMNS} FROM "${Table.ProductAttributeValue}" WHERE "attributeId" = $1 ORDER BY "position" ASC`,
        [attributeId],
      )) || []
    );
  }
}
