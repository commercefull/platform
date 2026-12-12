import { queryOne, query } from '../../../../libs/db';
import { Table, ProductAttributeOption } from '../../../../libs/db/types';
import { FailedToCreateProductError } from '../../domain/errors/ProductErrors';
import type { ProductAttributeOption as DbProductAttributeOption } from '../../../../libs/db/types';

import { PRODUCT_ATTRIBUTE_OPTION_COLUMNS } from 'libs/db/columns';
// Use ProductAttributeOption type directly from libs/db/types.ts
export type { ProductAttributeOption };

type CreateProps = Pick<ProductAttributeOption, 'attributeId' | 'value' | 'label' | 'position'>;
type UpdateProps = Partial<CreateProps>;

export class AttributeOptionRepo {
  async findOne(id: string): Promise<ProductAttributeOption | null> {
    return queryOne<DbProductAttributeOption>(
      `SELECT ${PRODUCT_ATTRIBUTE_OPTION_COLUMNS} FROM "${Table.ProductAttributeOption}" WHERE "productAttributeOptionId" = $1`,
      [id],
    );
  }

  async findByValue(attributeId: string, value: string): Promise<ProductAttributeOption | null> {
    return queryOne<DbProductAttributeOption>(
      `SELECT ${PRODUCT_ATTRIBUTE_OPTION_COLUMNS} FROM "${Table.ProductAttributeOption}" WHERE "attributeId" = $1 AND "value" = $2`,
      [attributeId, value],
    );
  }

  async findByAttribute(attributeId: string): Promise<ProductAttributeOption[]> {
    return (
      (await query<DbProductAttributeOption[]>(
        `SELECT ${PRODUCT_ATTRIBUTE_OPTION_COLUMNS} FROM "${Table.ProductAttributeOption}" WHERE "attributeId" = $1 ORDER BY "position" ASC`,
        [attributeId],
      )) || []
    );
  }

  async create(props: CreateProps): Promise<ProductAttributeOption> {
    const now = new Date();
    const row = await queryOne<DbProductAttributeOption>(
      `INSERT INTO "${Table.ProductAttributeOption}" 
       ("attributeId", "value", "label", "position", "createdAt", "updatedAt") 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [props.attributeId, props.value, props.label, props.position, now, now],
    );

    if (!row) {
      throw new FailedToCreateProductError();
    }
    return row;
  }

  async bulkCreate(options: CreateProps[]): Promise<ProductAttributeOption[]> {
    if (options.length === 0) return [];

    const now = new Date();
    const valueGroups = options.map((_, i) => {
      const offset = i * 6;
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6})`;
    });

    const values = options.flatMap(opt => [opt.attributeId, opt.value, opt.label, opt.position, now, now]);

    return (
      (await query<DbProductAttributeOption[]>(
        `INSERT INTO "${Table.ProductAttributeOption}" 
       ("attributeId", "value", "label", "position", "createdAt", "updatedAt") 
       VALUES ${valueGroups.join(', ')} 
       RETURNING *`,
        values,
      )) || []
    );
  }

  async update(id: string, props: UpdateProps): Promise<ProductAttributeOption | null> {
    const now = new Date();
    const updates: string[] = ['"updatedAt" = $1'];
    const values: unknown[] = [now];
    let paramIndex = 2;

    for (const [key, value] of Object.entries(props)) {
      if (value !== undefined) {
        updates.push(`"${key}" = $${paramIndex++}`);
        values.push(value);
      }
    }

    values.push(id);
    return queryOne<DbProductAttributeOption>(
      `UPDATE "${Table.ProductAttributeOption}" 
       SET ${updates.join(', ')} 
       WHERE "productAttributeOptionId" = $${paramIndex} 
       RETURNING *`,
      values,
    );
  }

  async delete(id: string): Promise<ProductAttributeOption | null> {
    return queryOne<DbProductAttributeOption>(
      `DELETE FROM "${Table.ProductAttributeOption}" WHERE "productAttributeOptionId" = $1 RETURNING *`,
      [id],
    );
  }

  async deleteByAttribute(attributeId: string): Promise<number> {
    const existing = await this.findByAttribute(attributeId);
    const count = existing.length;
    await query(`DELETE FROM "${Table.ProductAttributeOption}" WHERE "attributeId" = $1`, [attributeId]);
    return count;
  }
}
