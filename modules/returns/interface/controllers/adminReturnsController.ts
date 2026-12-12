import { redirectResponse } from 'libs/apiResponse';
/**
 * Returns Controller
 * Handles returns, exchanges & store credit management for the Admin Hub
 */

import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { logger } from '../../../../libs/logger';
import { adminRespond } from '../../../../libs/adminRespond';
import type { ReturnCarrier, ReturnType } from '../../domain/entities/ReturnRequest';
import {
  createReturnRequestUseCase,
  approveReturnRequestUseCase,
  denyReturnRequestUseCase,
  markReturnInTransitUseCase,
  markReturnReceivedUseCase,
  completeReturnInspectionUseCase,
  completeReturnRequestUseCase,
  cancelReturnRequestUseCase,
  getReturnRequestUseCase,
  listReturnRequestsUseCase,
  getStoreCreditBalanceUseCase,
  getStoreCreditLedgerUseCase,
} from '../../application/useCases/wired';
import { parsePagination } from 'libs/validation';

// ============================================================================
// List Returns
// ============================================================================

export const listReturns = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const status = req.query.status as string | undefined;
  const limit = parsePagination(req.query, 50).limit;
  const offset = req.query.offset ? parsePagination(req.query).offset : 0;
  const cursor = req.query.cursor as string | undefined;
  const result = await listReturnRequestsUseCase.execute(status, limit, offset, undefined, cursor);

  adminRespond(req, res, 'operations/returns/index', {
    pageName: 'Returns',
    returns: result.returns.map(r => r.toJSON()),
    nextCursor: result.nextCursor,
    filters: { status, limit, offset },
    success: req.query.success || null,
  });
};

// ============================================================================
// View Return
// ============================================================================

export const viewReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { returnId } = req.params;
  const returnRequest = await getReturnRequestUseCase.execute(returnId);

  if (!returnRequest) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Return request not found',
    });
    return;
  }

  adminRespond(req, res, 'operations/returns/view', {
    pageName: `Return: ${returnRequest.returnNumber}`,
    returnRequest: returnRequest.toJSON(),
    success: req.query.success || null,
    error: req.query.error || null,
  });
};

// ============================================================================
// Create Return
// ============================================================================

export const createReturnForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'operations/returns/create', {
    pageName: 'Create Return Request',
  });
};

export const createReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { orderId, customerId, returnType, returnReason, customerNotes, returnCarrier, returnShippingPaid, requiresInspection, items } =
      body as {
        orderId: string;
        customerId?: string;
        returnType: ReturnType;
        returnReason?: string;
        customerNotes?: string;
        returnCarrier?: ReturnCarrier;
        returnShippingPaid?: string;
        requiresInspection?: string;
        items?: unknown;
      };

    const parsedItems = typeof items === 'string' ? JSON.parse(items) : items;

    const result = await createReturnRequestUseCase.execute({
      orderId,
      customerId: customerId || undefined,
      returnType,
      returnReason: returnReason || undefined,
      customerNotes: customerNotes || undefined,
      returnCarrier: returnCarrier || undefined,
      returnShippingPaid: returnShippingPaid === 'true',
      requiresInspection: requiresInspection !== 'false',
      items: parsedItems,
    });

    redirectResponse(res, `/admin/returns/${result.orderReturnId}?success=Return request created successfully`);
  } catch (error: unknown) {
    logger.warn('Error creating return request:', error);
    adminRespond(req, res, 'operations/returns/create', {
      pageName: 'Create Return Request',
      error: (error as Error).message || 'Failed to create return request',
      formData: req.body as HttpRequestBody,
    });
  }
};

// ============================================================================
// Return Workflow Actions
// ============================================================================

export const approveReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    const body = req.body as HttpRequestBody;
    await approveReturnRequestUseCase.execute(returnId, body?.rmaNumber as string | undefined);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return approved successfully`);
  } catch (error: unknown) {
    logger.warn('Error approving return:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to approve return`);
  }
};

export const denyReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    const body = req.body as HttpRequestBody;
    await denyReturnRequestUseCase.execute(returnId, body?.reason as string | undefined);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return denied`);
  } catch (error: unknown) {
    logger.warn('Error denying return:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to deny return`);
  }
};

export const markInTransit = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    const body = req.body as HttpRequestBody;
    await markReturnInTransitUseCase.execute(returnId, body?.trackingNumber as string | undefined, body?.trackingUrl as string | undefined);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return marked as in transit`);
  } catch (error: unknown) {
    logger.warn('Error marking return in transit:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to update return`);
  }
};

export const markReceived = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    await markReturnReceivedUseCase.execute(returnId);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return marked as received`);
  } catch (error: unknown) {
    logger.warn('Error marking return received:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to update return`);
  }
};

export const completeInspection = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    const body = req.body as HttpRequestBody;
    const passedItems = body?.passedItems
      ? typeof body.passedItems === 'string'
        ? JSON.parse(body.passedItems)
        : body.passedItems
      : undefined;
    const failedItems = body?.failedItems
      ? typeof body.failedItems === 'string'
        ? JSON.parse(body.failedItems)
        : body.failedItems
      : undefined;
    await completeReturnInspectionUseCase.execute(returnId, passedItems, failedItems);
    redirectResponse(res, `/admin/returns/${returnId}?success=Inspection completed`);
  } catch (error: unknown) {
    logger.warn('Error completing inspection:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to complete inspection`);
  }
};

export const completeReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    await completeReturnRequestUseCase.execute(returnId);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return completed successfully`);
  } catch (error: unknown) {
    logger.warn('Error completing return:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to complete return`);
  }
};

export const cancelReturn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { returnId } = req.params;
    const body = req.body as HttpRequestBody;
    await cancelReturnRequestUseCase.execute(returnId, body?.reason as string | undefined);
    redirectResponse(res, `/admin/returns/${returnId}?success=Return cancelled`);
  } catch (error: unknown) {
    logger.warn('Error cancelling return:', error);
    redirectResponse(res, `/admin/returns/${req.params.returnId}?error=Failed to cancel return`);
  }
};

// ============================================================================
// Store Credit
// ============================================================================

export const viewStoreCredit = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.query.customerId as string;

  if (customerId) {
    const [balanceCents, ledger] = await Promise.all([
      getStoreCreditBalanceUseCase.execute(customerId),
      getStoreCreditLedgerUseCase.execute(customerId),
    ]);

    adminRespond(req, res, 'operations/returns/store-credit', {
      pageName: 'Store Credit',
      customerId,
      balanceCents,
      ledger: ledger.map(e => e.toJSON()),
      success: req.query.success || null,
    });
  } else {
    adminRespond(req, res, 'operations/returns/store-credit', {
      pageName: 'Store Credit',
      customerId: null,
      balanceCents: null,
      ledger: [],
      success: req.query.success || null,
    });
  }
};
