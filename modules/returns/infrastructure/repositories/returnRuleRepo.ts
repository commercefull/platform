/**
 * Return Rule Repository
 * Read operations for return rules (Epic I).
 */

import { query, queryOne } from '../../../../libs/db';
import { ReturnRule, type ReturnRuleProps, type ReturnRuleScope, type RefundMethod } from '../../domain/entities/ReturnRule';
import type { AttributeCondition } from '../../../../libs/rules/conditions';
import type { ReturnRule as DbReturnRule } from '../../../../libs/db/types';

import { RETURN_RULE_COLUMNS } from 'libs/db/columns';
type ReturnRuleRow = DbReturnRule;

function mapToEntity(row: ReturnRuleRow): ReturnRule {
  return new ReturnRule({
    returnRuleId: row.returnRuleId,
    name: row.name,
    description: row.description ?? undefined,
    scope: row.scope as ReturnRuleScope,
    categoryId: row.categoryId ?? undefined,
    productId: row.productId ?? undefined,
    returnWindowDays: row.returnWindowDays ?? undefined,
    restockingFeePercent: row.restockingFeePercent ? parseFloat(row.restockingFeePercent) : undefined,
    restockingFeeFlatCents: row.restockingFeeFlatCents ?? undefined,
    returnShippingCostCents: row.returnShippingCostCents ?? undefined,
    customerPaysReturnShipping: row.customerPaysReturnShipping,
    autoApprove: row.autoApprove,
    requiresManualReview: row.requiresManualReview,
    requiresInspection: row.requiresInspection,
    refundMethod: row.refundMethod as RefundMethod,
    conditions: (row.conditions as AttributeCondition[] | null) ?? null,
    priority: row.priority,
    isActive: row.isActive,
  });
}

async function findActiveRules(): Promise<ReturnRule[]> {
  const rows = await query<DbReturnRule[]>(
    `SELECT ${RETURN_RULE_COLUMNS} FROM "returnRule" WHERE "isActive" = true ORDER BY "priority" DESC`,
  );
  return (rows || []).map(mapToEntity);
}

async function findByScope(scope: ReturnRuleScope, activeOnly = true): Promise<ReturnRule[]> {
  let sql = `SELECT ${RETURN_RULE_COLUMNS} FROM "returnRule" WHERE "scope" = $1`;
  const params: unknown[] = [scope];
  if (activeOnly) {
    sql += ` AND "isActive" = true`;
  }
  sql += ` ORDER BY "priority" DESC`;
  const rows = await query<ReturnRuleRow[]>(sql, params);
  return (rows || []).map(mapToEntity);
}

async function findByCategory(categoryId: string, activeOnly = true): Promise<ReturnRule[]> {
  let sql = `SELECT ${RETURN_RULE_COLUMNS} FROM "returnRule" WHERE "scope" = 'category' AND "categoryId" = $1`;
  const params: unknown[] = [categoryId];
  if (activeOnly) {
    sql += ` AND "isActive" = true`;
  }
  const rows = await query<ReturnRuleRow[]>(sql, params);
  return (rows || []).map(mapToEntity);
}

async function findByProduct(productId: string, activeOnly = true): Promise<ReturnRule[]> {
  let sql = `SELECT ${RETURN_RULE_COLUMNS} FROM "returnRule" WHERE "scope" = 'product' AND "productId" = $1`;
  const params: unknown[] = [productId];
  if (activeOnly) {
    sql += ` AND "isActive" = true`;
  }
  const rows = await query<ReturnRuleRow[]>(sql, params);
  return (rows || []).map(mapToEntity);
}

async function findById(returnRuleId: string): Promise<ReturnRule | null> {
  const row = await queryOne<DbReturnRule>(`SELECT ${RETURN_RULE_COLUMNS} FROM "returnRule" WHERE "returnRuleId" = $1`, [returnRuleId]);
  return row ? mapToEntity(row) : null;
}

type CreateReturnRuleInput = Omit<ReturnRuleProps, 'returnRuleId'>;

async function create(input: CreateReturnRuleInput): Promise<ReturnRule> {
  const row = await queryOne<DbReturnRule>(
    `INSERT INTO "returnRule" (
      "name", "description", "scope", "categoryId", "productId",
      "returnWindowDays", "restockingFeePercent", "restockingFeeFlatCents", "returnShippingCostCents",
      "customerPaysReturnShipping", "autoApprove", "requiresManualReview", "requiresInspection",
      "refundMethod", "conditions", "priority", "isActive"
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
    [
      input.name,
      input.description ?? null,
      input.scope,
      input.categoryId ?? null,
      input.productId ?? null,
      input.returnWindowDays ?? null,
      input.restockingFeePercent ?? 0,
      input.restockingFeeFlatCents ?? 0,
      input.returnShippingCostCents ?? 0,
      input.customerPaysReturnShipping,
      input.autoApprove,
      input.requiresManualReview,
      input.requiresInspection,
      input.refundMethod,
      input.conditions ? JSON.stringify(input.conditions) : null,
      input.priority,
      input.isActive,
    ],
  );
  if (!row) throw new Error('Failed to create return rule');
  return mapToEntity(row);
}

export default {
  findActiveRules,
  findByScope,
  findByCategory,
  findByProduct,
  findById,
  create,
};
