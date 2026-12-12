import { jsonResponse } from 'libs/apiResponse';
/**
 * GDPR Controller
 * Handles HTTP requests for GDPR-related operations
 */

import type { HttpNext, HttpRequest, HttpResponse } from 'libs/http';
import { GdprRequestType, GdprRequestStatus } from '../../domain/entities/GdprDataRequest';
import { CookiePreferences } from '../../domain/entities/GdprCookieConsent';

// Type for async route handlers
type AsyncHandler = (req: HttpRequest, res: HttpResponse, _next: HttpNext) => Promise<void>;
import { CreateDataRequestCommand } from '../../application/useCases/CreateDataRequest';
import {
  ProcessExportRequestCommand,
  ProcessDeletionRequestCommand,
  RejectRequestCommand,
  VerifyIdentityCommand,
} from '../../application/useCases/ProcessDataRequest';
import { RecordCookieConsentCommand, UpdateCookieConsentCommand } from '../../application/useCases/ManageCookieConsent';
import {
  createDataRequestUseCase,
  manageCookieConsentUseCase,
  manageGdprRequestsUseCase,
  processDataRequestUseCase,
} from '../../application/useCases/wired';
import { parsePagination } from 'libs/validation';

// ============================================================================
// ============================================================================
// Request Body Interfaces
// ============================================================================

interface CreateDataRequestBody {
  customerId?: string;
  requestType: string;
  reason?: string;
  requestedData?: string[];
}

interface _ListDataRequestsQuery {
  customerId?: string;
  requestType?: string;
  status?: string;
  isOverdue?: string;
  limit?: string;
  offset?: string;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}

interface VerifyIdentityBody {
  verificationMethod: string;
}

interface ProcessExportBody {
  format?: 'json' | 'csv' | 'xml';
}

interface ProcessDeletionBody {
  notes?: string;
}

interface RejectRequestBody {
  reason: string;
}

interface RecordCookieConsentBody {
  sessionId?: string;
  preferences: CookiePreferences;
  browserFingerprint?: string;
  country?: string;
  region?: string;
  consentBannerVersion?: string;
  consentMethod?: 'banner' | 'settings' | 'api';
}

interface UpdateCookieConsentBody {
  preferences: CookiePreferences;
}

interface AcceptRejectCookieBody {
  sessionId?: string;
}

// ============================================================================
// GDPR Data Request Controllers
// ============================================================================

/**
 * Create a new GDPR data request (customer endpoint)
 */
export const createDataRequest: AsyncHandler = async (req, res, _next) => {
  const body = req.body as CreateDataRequestBody;
  const customerId = req.user?.id || req.user?.customerId || req.user?.customerId || body.customerId;
  if (!customerId) {
    jsonResponse(res, 401, { success: false, error: 'Authentication required' });
    return;
  }

  // Validate requestType
  const validTypes = ['access', 'export', 'deletion', 'rectification', 'objection', 'restriction'];
  if (!body.requestType || !validTypes.includes(body.requestType)) {
    jsonResponse(res, 400, { success: false, error: 'Invalid or missing requestType. Valid types: ' + validTypes.join(', ') });
    return;
  }

  const command = new CreateDataRequestCommand({
    customerId,
    requestType: body.requestType as GdprRequestType,
    reason: body.reason || '',
    requestedData: body.requestedData,
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
  });

  const result = await createDataRequestUseCase.execute(command);
  jsonResponse(res, 201, { success: true, data: result });
};

/**
 * Get customer's GDPR requests
 */
export const getMyDataRequests: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.id || req.user?.customerId || req.user?.customerId;
  if (!customerId) {
    jsonResponse(res, 401, { error: 'Authentication required' });
    return;
  }

  const requests = await manageGdprRequestsUseCase.findByCustomerId(customerId);
  jsonResponse(res, 200, { success: true, data: requests.map(r => r.toJSON()) });
};

/**
 * Cancel a GDPR request (customer endpoint)
 */
export const cancelDataRequest: AsyncHandler = async (req, res, _next) => {
  const customerId = req.user?.id || req.user?.customerId || req.user?.customerId;
  const { gdprDataRequestId } = req.params;

  const request = await manageGdprRequestsUseCase.findById(gdprDataRequestId);
  if (!request) {
    jsonResponse(res, 404, { error: 'Request not found' });
    return;
  }

  if (request.customerId !== customerId) {
    jsonResponse(res, 403, { error: 'Access denied' });
    return;
  }

  request.cancel();
  await manageGdprRequestsUseCase.save(request);

  jsonResponse(res, 200, { success: true, data: { status: request.status }, message: 'Request cancelled' });
};

// ============================================================================
// Admin Controllers
// ============================================================================

/**
 * List all GDPR requests (admin)
 */
export const listDataRequests: AsyncHandler = async (req, res, _next) => {
  const filters = {
    customerId: req.query.customerId as string | undefined,
    requestType: req.query.requestType as GdprRequestType | undefined,
    status: req.query.status as GdprRequestStatus | undefined,
    isOverdue: req.query.isOverdue === 'true',
  };

  const pagination = {
    limit: parsePagination(req.query, 20).limit,
    offset: parsePagination(req.query, 20).offset,
    orderBy: (req.query.orderBy as string) || 'createdAt',
    orderDirection: (req.query.orderDirection as 'asc' | 'desc') || 'desc',
  };

  const result = await manageGdprRequestsUseCase.findAll(filters, pagination);
  jsonResponse(res, 200, {
    success: true,
    ...result,
    data: result.data.map(r => r.toJSON()),
  });
};

/**
 * Get a single GDPR request (admin)
 */
export const getDataRequest: AsyncHandler = async (req, res, _next) => {
  const request = await manageGdprRequestsUseCase.findById(req.params.gdprDataRequestId);
  if (!request) {
    jsonResponse(res, 404, { success: false, error: 'Request not found' });
    return;
  }
  jsonResponse(res, 200, { success: true, data: request.toJSON() });
};

/**
 * Get overdue requests (admin)
 */
export const getOverdueRequests: AsyncHandler = async (req, res, _next) => {
  const requests = await manageGdprRequestsUseCase.findOverdueRequests();
  jsonResponse(res, 200, { success: true, data: requests.map(r => r.toJSON()), total: requests.length });
};

/**
 * Get GDPR statistics (admin)
 */
export const getGdprStatistics: AsyncHandler = async (req, res, _next) => {
  const [byStatus, byType, avgProcessingTime] = await Promise.all([
    manageGdprRequestsUseCase.countByStatus(),
    manageGdprRequestsUseCase.countByType(),
    manageGdprRequestsUseCase.getAverageProcessingTime(),
  ]);

  jsonResponse(res, 200, {
    success: true,
    data: {
      totalRequests: Object.values(byStatus).reduce((a, b) => a + b, 0),
      pendingRequests: byStatus.pending || 0,
      byStatus,
      byType,
      averageProcessingTimeDays: avgProcessingTime,
    },
  });
};

/**
 * Verify identity for a request (admin)
 */
export const verifyIdentity: AsyncHandler = async (req, res, _next) => {
  const useCase = processDataRequestUseCase;
  const command = new VerifyIdentityCommand(req.params.gdprDataRequestId, (req.body as VerifyIdentityBody).verificationMethod);

  const result = await useCase.verifyIdentity(command);
  jsonResponse(res, 200, { success: true, data: { isVerified: true, ...result } });
};

/**
 * Process an export request (admin)
 */
export const processExportRequest: AsyncHandler = async (req, res, _next) => {
  const adminId = req.user?.userId || req.user?.id || '';
  const useCase = processDataRequestUseCase;
  const command = new ProcessExportRequestCommand(
    req.params.gdprDataRequestId,
    adminId || '',
    (req.body as ProcessExportBody).format || 'json',
  );

  const result = await useCase.processExport(command);
  jsonResponse(res, 200, { success: true, data: result });
};

/**
 * Process a deletion request (admin)
 */
export const processDeletionRequest: AsyncHandler = async (req, res, _next) => {
  const adminId = req.user?.userId || req.user?.id || '';
  const useCase = processDataRequestUseCase;
  const command = new ProcessDeletionRequestCommand(req.params.gdprDataRequestId, adminId || '', (req.body as ProcessDeletionBody).notes);

  const result = await useCase.processDeletion(command);
  jsonResponse(res, 200, { success: true, data: result });
};

/**
 * Reject a request (admin)
 */
export const rejectRequest: AsyncHandler = async (req, res, _next) => {
  const adminId = req.user?.userId || req.user?.id || '';
  const useCase = processDataRequestUseCase;
  const command = new RejectRequestCommand(req.params.gdprDataRequestId, adminId || '', (req.body as RejectRequestBody).reason);

  const result = await useCase.reject(command);
  jsonResponse(res, 200, { success: true, data: result });
};

// ============================================================================
// Cookie Consent Controllers
// ============================================================================

/**
 * Record cookie consent (public)
 */
export const recordCookieConsent: AsyncHandler = async (req, res, _next) => {
  const body = req.body as RecordCookieConsentBody;
  const command = new RecordCookieConsentCommand({
    sessionId: body.sessionId || req.sessionID,
    preferences: body.preferences,
    customerId: req.user?.customerId,
    browserFingerprint: body.browserFingerprint,
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
    country: body.country,
    region: body.region,
    consentBannerVersion: body.consentBannerVersion,
    consentMethod: body.consentMethod,
  });

  const result = await manageCookieConsentUseCase.recordConsent(command);
  jsonResponse(res, 200, { success: true, data: { cookieConsentId: result.gdprCookieConsentId, ...result.preferences } });
};

/**
 * Get current cookie consent (public)
 */
export const getCookieConsent: AsyncHandler = async (req, res, _next) => {
  const sessionId = (req.query.sessionId as string) || req.sessionID;
  const result = await manageCookieConsentUseCase.getConsent(sessionId);

  if (!result) {
    jsonResponse(res, 404, { success: false, error: 'No consent found' });
    return;
  }
  jsonResponse(res, 200, { success: true, data: { cookieConsentId: result.gdprCookieConsentId, ...result.preferences } });
};

/**
 * Accept all cookies (public)
 */
export const acceptAllCookies: AsyncHandler = async (req, res, _next) => {
  const body = req.body as AcceptRejectCookieBody;
  const sessionId = body.sessionId || req.sessionID;
  const result = await manageCookieConsentUseCase.acceptAll(sessionId);
  jsonResponse(res, 200, {
    success: true,
    data: {
      cookieConsentId: result.gdprCookieConsentId,
      necessaryCookies: true,
      analyticsCookies: true,
      marketingCookies: true,
      preferenceCookies: true,
    },
  });
};

/**
 * Reject all optional cookies (public)
 */
export const rejectAllCookies: AsyncHandler = async (req, res, _next) => {
  const body = req.body as AcceptRejectCookieBody;
  const sessionId = body.sessionId || req.sessionID;
  const result = await manageCookieConsentUseCase.rejectAll(sessionId);
  jsonResponse(res, 200, {
    success: true,
    data: {
      cookieConsentId: result.gdprCookieConsentId,
      necessaryCookies: true,
      analyticsCookies: false,
      marketingCookies: false,
      preferenceCookies: false,
    },
  });
};

/**
 * Update cookie preferences (public)
 */
export const updateCookieConsent: AsyncHandler = async (req, res, _next) => {
  const body = req.body as UpdateCookieConsentBody;
  const command = new UpdateCookieConsentCommand(req.params.cookieConsentId, body.preferences);

  const result = await manageCookieConsentUseCase.updateConsent(command);
  jsonResponse(res, 200, { success: true, data: { cookieConsentId: result.gdprCookieConsentId, ...result.preferences } });
};

/**
 * Get cookie consent statistics (admin)
 */
export const getCookieConsentStatistics: AsyncHandler = async (req, res, _next) => {
  const [stats, byCountry] = await Promise.all([
    manageCookieConsentUseCase.getConsentStatistics(),
    manageCookieConsentUseCase.getConsentByCountry(),
  ]);

  jsonResponse(res, 200, { success: true, data: { totalConsents: stats.total, ...stats, byCountry } });
};
