import { jsonResponse, redirectResponse } from 'libs/apiResponse';
/**
 * Fraud Controller for Admin Hub
 * Manages fraud rules, blacklist entries, and fraud checks.
 * Epic F — condition-builder for FraudRule.conditions + risk-score simulator.
 */

import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { adminRespond } from '../../../../libs/adminRespond';
import { screenForFraudUseCase } from '../../application/wired';
import { manageFraudRecordsUseCase } from '../../application/useCases/wired';
import type { RuleAction, RuleType } from '../../application/wired';

// ============================================================================
// List Fraud Rules
// ============================================================================

export const listFraudRules = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const rules = await manageFraudRecordsUseCase.listRules(false);
  const pendingReviews = await manageFraudRecordsUseCase.getPendingReviews();

  adminRespond(req, res, 'payment/fraud/rules', {
    pageName: 'Fraud Rules',
    rules,
    pendingReviews,
    success: req.query.success || null,
    error: req.query.error || null,
  });
};

// ============================================================================
// Create Fraud Rule
// ============================================================================

export const createFraudRule = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { name, description, ruleType, action, riskScore, conditions, isActive } = body as {
      name: string;
      description?: string;
      ruleType?: RuleType;
      action?: RuleAction;
      riskScore: string;
      conditions?: unknown;
      isActive?: string | boolean;
    };

    // Parse conditions from condition-builder form data
    const parsedConditions = parseConditionsFromForm(conditions);

    await manageFraudRecordsUseCase.saveRule({
      fraudRuleId: '',
      name,
      description: description || undefined,
      ruleType: ruleType || 'custom',
      action: action || 'review',
      riskScore: parseInt(riskScore, 10) || 10,
      conditions: parsedConditions,
      isActive: isActive === 'true' || isActive === true,
    });

    redirectResponse(res, '/admin/payment/fraud/rules?success=Fraud rule created');
  } catch (error: unknown) {
    logger.warn('Error creating fraud rule:', error);
    redirectResponse(res, '/admin/payment/fraud/rules?error=' + encodeURIComponent((error as Error).message));
  }
};

// ============================================================================
// Update Fraud Rule
// ============================================================================

export const updateFraudRule = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { fraudRuleId } = req.params;
    const body = req.body as HttpRequestBody;
    const { name, description, ruleType, action, riskScore, conditions, isActive } = body as {
      name: string;
      description?: string;
      ruleType?: RuleType;
      action?: RuleAction;
      riskScore: string;
      conditions?: unknown;
      isActive?: string | boolean;
    };

    const existing = await manageFraudRecordsUseCase.getRule(fraudRuleId);
    if (!existing) {
      redirectResponse(res, '/admin/payment/fraud/rules?error=Fraud rule not found');
      return;
    }

    const parsedConditions = parseConditionsFromForm(conditions);

    await manageFraudRecordsUseCase.saveRule({
      ...existing,
      name,
      description: description || undefined,
      ruleType: ruleType || existing.ruleType,
      action: action || existing.action,
      riskScore: parseInt(riskScore, 10) || existing.riskScore,
      conditions: parsedConditions,
      isActive: isActive === 'true' || isActive === true,
    });

    redirectResponse(res, '/admin/payment/fraud/rules?success=Fraud rule updated');
  } catch (error: unknown) {
    logger.warn('Error updating fraud rule:', error);
    redirectResponse(res, '/admin/payment/fraud/rules?error=' + encodeURIComponent((error as Error).message));
  }
};

// ============================================================================
// Delete Fraud Rule
// ============================================================================

export const deleteFraudRule = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { fraudRuleId } = req.params;
    await manageFraudRecordsUseCase.deleteRule(fraudRuleId);
    jsonResponse(res, 200, { success: true });
  } catch (error: unknown) {
    logger.warn('Error deleting fraud rule:', error);
    jsonResponse(res, 500, { success: false, error: (error as Error).message });
  }
};

// ============================================================================
// Risk Score Simulator
// ============================================================================

export const simulateFraudScreening = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { email, ipAddress, billingCountry, shippingCountry, orderAmountCents, currency, paymentMethod, isFirstOrder, isGuestCheckout } =
      body as {
        email?: string;
        ipAddress?: string;
        billingCountry?: string;
        shippingCountry?: string;
        orderAmountCents: string;
        currency?: string;
        paymentMethod?: string;
        isFirstOrder?: string;
        isGuestCheckout?: string;
      };

    const result = await screenForFraudUseCase.execute({
      email: email || undefined,
      ipAddress: ipAddress || undefined,
      billingCountry: billingCountry || undefined,
      shippingCountry: shippingCountry || undefined,
      orderAmountCents: parseInt(orderAmountCents ?? '0') || 0,
      currency: currency || 'USD',
      paymentMethod: paymentMethod || undefined,
      isFirstOrder: isFirstOrder === 'true',
      isGuestCheckout: isGuestCheckout === 'true',
    });

    jsonResponse(res, 200, {
      success: true,
      decision: result.decision,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      triggeredRules: result.triggeredRules,
    });
  } catch (error: unknown) {
    logger.warn('Error simulating fraud screening:', error);
    jsonResponse(res, 500, { success: false, error: (error as Error).message });
  }
};

// ============================================================================
// Helper: Parse conditions from form data
// ============================================================================

function parseConditionsFromForm(conditions: unknown): Record<string, unknown> {
  if (!conditions || typeof conditions === 'string') {
    try {
      return conditions ? JSON.parse(conditions as string) : {};
    } catch {
      return {};
    }
  }
  // If conditions is an array of {attribute, operator, value} from the condition builder
  if (Array.isArray(conditions)) {
    return parseConditionArray(conditions);
  }
  return conditions as Record<string, unknown>;
}

function parseConditionArray(conditions: unknown[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const cond of conditions) {
    if (!cond || typeof cond !== 'object') continue;
    const c = cond as { attribute?: string; operator?: string; value?: string };
    if (c.attribute && c.operator) {
      result[c.attribute] = { operator: c.operator, value: normalizeConditionValue(c.operator, c.value) };
    }
  }
  return result;
}

function normalizeConditionValue(operator: string, value: unknown): unknown {
  // Try to parse numeric values
  if (value && typeof value === 'string' && !isNaN(Number(value))) {
    return Number(value);
  }
  // Handle 'in' operator (comma-separated)
  if (operator === 'in' && typeof value === 'string') {
    return value.split(',').map(v => v.trim());
  }
  return value;
}
