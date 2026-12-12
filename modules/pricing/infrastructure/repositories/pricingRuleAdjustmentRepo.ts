import { query, queryOne } from '../../../../libs/db';
import { unixTimestamp } from '../../../../libs/date';
import { FailedToCreatePricingError } from '../../domain/errors/PricingErrors';
import type { PricingRuleAdjustment as DbPricingRuleAdjustment } from '../../../../libs/db/types';

import { PRICING_RULE_ADJUSTMENT_COLUMNS } from 'libs/db/columns';
export type RuleAdjustmentType = 'percentage' | 'fixed';

export type RuleAdjustment = DbPricingRuleAdjustment;

export type RuleAdjustmentCreateParams = Omit<RuleAdjustment, 'ruleAdjustmentId' | 'createdAt' | 'updatedAt'>;
export type RuleAdjustmentUpdateParams = Partial<Omit<RuleAdjustment, 'ruleAdjustmentId' | 'pricingRuleId' | 'createdAt' | 'updatedAt'>>;

export class RuleAdjustmentRepo {
  async findById(id: string): Promise<RuleAdjustment | null> {
    return await queryOne<DbPricingRuleAdjustment>(
      `SELECT ${PRICING_RULE_ADJUSTMENT_COLUMNS} FROM "pricingRuleAdjustment" WHERE "ruleAdjustmentId" = $1`,
      [id],
    );
  }

  async findByPricingRule(pricingRuleId: string): Promise<RuleAdjustment[]> {
    return (
      (await query<DbPricingRuleAdjustment[]>(
        `SELECT ${PRICING_RULE_ADJUSTMENT_COLUMNS} FROM "pricingRuleAdjustment" WHERE "pricingRuleId" = $1 ORDER BY "createdAt" ASC`,
        [pricingRuleId],
      )) || []
    );
  }

  async findByType(type: RuleAdjustmentType): Promise<RuleAdjustment[]> {
    return (
      (await query<DbPricingRuleAdjustment[]>(
        `SELECT ${PRICING_RULE_ADJUSTMENT_COLUMNS} FROM "pricingRuleAdjustment" WHERE "type" = $1 ORDER BY "value" DESC`,
        [type],
      )) || []
    );
  }

  async create(params: RuleAdjustmentCreateParams): Promise<RuleAdjustment> {
    const now = unixTimestamp();
    const result = await queryOne<DbPricingRuleAdjustment>(
      `INSERT INTO "pricingRuleAdjustment" ("pricingRuleId", "type", "value", "createdAt", "updatedAt") 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [params.pricingRuleId, params.type, params.value, now, now],
    );
    if (!result) throw new FailedToCreatePricingError('Failed to create rule adjustment');
    return result;
  }

  async update(id: string, params: RuleAdjustmentUpdateParams): Promise<RuleAdjustment | null> {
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

    return await queryOne<DbPricingRuleAdjustment>(
      `UPDATE "pricingRuleAdjustment" SET ${updateFields.join(', ')} WHERE "ruleAdjustmentId" = $${paramIndex} RETURNING *`,
      values,
    );
  }

  async delete(id: string): Promise<boolean> {
    const result = await queryOne<{ ruleAdjustmentId: string }>(
      `DELETE FROM "pricingRuleAdjustment" WHERE "ruleAdjustmentId" = $1 RETURNING "ruleAdjustmentId"`,
      [id],
    );
    return !!result;
  }

  async deleteByPricingRule(pricingRuleId: string): Promise<number> {
    const results = await query<{ ruleAdjustmentId: string }[]>(
      `DELETE FROM "pricingRuleAdjustment" WHERE "pricingRuleId" = $1 RETURNING "ruleAdjustmentId"`,
      [pricingRuleId],
    );
    return results ? results.length : 0;
  }

  async count(pricingRuleId?: string): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM "pricingRuleAdjustment"`;
    const params: unknown[] = [];
    if (pricingRuleId) {
      sql += ` WHERE "pricingRuleId" = $1`;
      params.push(pricingRuleId);
    }
    const result = await queryOne<{ count: string }>(sql, params);
    return result ? parseInt(result.count, 10) : 0;
  }
}
