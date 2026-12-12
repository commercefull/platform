/**
 * Tax Calculation Line Repository
 * CRUD operations for tax calculation line items
 */

import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreateTaxError } from '../../domain/errors/TaxErrors';
import type { TaxCalculationLine as DbTaxCalculationLine } from '../../../../libs/db/types';

import { TAX_CALCULATION_LINE_COLUMNS } from 'libs/db/columns';
type TaxCalculationLine = DbTaxCalculationLine;

type TaxCalculationLineCreateParams = Omit<TaxCalculationLine, 'taxCalculationLineId' | 'createdAt' | 'updatedAt'>;
type TaxCalculationLineUpdateParams = Partial<
  Omit<TaxCalculationLine, 'taxCalculationLineId' | 'calculationId' | 'createdAt' | 'updatedAt'>
>;

class TaxCalculationLineRepo {
  async findById(id: string): Promise<TaxCalculationLine | null> {
    return await queryOne<DbTaxCalculationLine>(
      `SELECT ${TAX_CALCULATION_LINE_COLUMNS} FROM "taxCalculationLine" WHERE "taxCalculationLineId" = $1`,
      [id],
    );
  }

  async findByCalculation(calculationId: string): Promise<TaxCalculationLine[]> {
    return (
      (await query<DbTaxCalculationLine[]>(
        `SELECT ${TAX_CALCULATION_LINE_COLUMNS} FROM "taxCalculationLine" WHERE "calculationId" = $1 ORDER BY "createdAt" ASC`,
        [calculationId],
      )) || []
    );
  }

  async findByLineItem(lineItemId: string): Promise<TaxCalculationLine[]> {
    return (
      (await query<DbTaxCalculationLine[]>(
        `SELECT ${TAX_CALCULATION_LINE_COLUMNS} FROM "taxCalculationLine" WHERE "lineItemId" = $1 ORDER BY "createdAt" DESC`,
        [lineItemId],
      )) || []
    );
  }

  async create(params: TaxCalculationLineCreateParams): Promise<TaxCalculationLine> {
    const now = unixTimestamp();
    const result = await queryOne<DbTaxCalculationLine>(
      `INSERT INTO "taxCalculationLine" (
        "calculationId", "lineItemId", "lineItemType", "productId", "productVariantId", "sku",
        "name", "quantity", "unitPriceCents", "lineTotalCents", "discountAmountCents", "taxableAmountCents",
        "taxExemptAmountCents", "taxCategoryId", "taxCategoryCode", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
      [
        params.calculationId,
        params.lineItemId || null,
        params.lineItemType,
        params.productId || null,
        params.productVariantId || null,
        params.sku || null,
        params.name,
        params.quantity || 1,
        params.unitPriceCents,
        params.lineTotalCents,
        params.discountAmountCents || 0,
        params.taxableAmountCents,
        params.taxExemptAmountCents || 0,
        params.taxCategoryId || null,
        params.taxCategoryCode || null,
        now,
        now,
      ],
    );
    if (!result) throw new FailedToCreateTaxError('Failed to create tax calculation line');
    return result;
  }

  async update(id: string, params: TaxCalculationLineUpdateParams): Promise<TaxCalculationLine | null> {
    const updateFields: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`"${key}" = $${paramIndex++}`);
        values.push(value);
      }
    });

    if (updateFields.length === 0) return this.findById(id);

    updateFields.push(`"updatedAt" = $${paramIndex++}`);
    values.push(unixTimestamp(), id);

    return await queryOne<DbTaxCalculationLine>(
      `UPDATE "taxCalculationLine" SET ${updateFields.join(', ')} WHERE "taxCalculationLineId" = $${paramIndex} RETURNING *`,
      values,
    );
  }

  async delete(id: string): Promise<boolean> {
    const result = await queryOne<{ taxCalculationLineId: string }>(
      `DELETE FROM "taxCalculationLine" WHERE "taxCalculationLineId" = $1 RETURNING "taxCalculationLineId"`,
      [id],
    );
    return !!result;
  }

  async deleteByCalculation(calculationId: string): Promise<number> {
    const results = await query<{ taxCalculationLineId: string }[]>(
      `DELETE FROM "taxCalculationLine" WHERE "calculationId" = $1 RETURNING "taxCalculationLineId"`,
      [calculationId],
    );
    return results ? results.length : 0;
  }

  async count(calculationId?: string): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM "taxCalculationLine"`;
    const params: unknown[] = [];

    if (calculationId) {
      sql += ` WHERE "calculationId" = $1`;
      params.push(calculationId);
    }

    const result = await queryOne<{ count: string }>(sql, params);
    return result ? parseInt(result.count, 10) : 0;
  }
}

export default new TaxCalculationLineRepo();
