/**
 * GDPR Admin/Business Router
 * Routes for admin operations on GDPR requests
 */

import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import {
  listDataRequests,
  getDataRequest,
  getOverdueRequests,
  getGdprStatistics,
  verifyIdentity,
  processExportRequest,
  processDeletionRequest,
  rejectRequest,
  getCookieConsentStatistics,
} from '../controllers/GdprController';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';

const router = createHttpRouter();

// Apply merchant authentication to all routes
router.use('/gdpr', isOrganizationLoggedIn);
router.use('/gdpr', requireResourceAccess('gdpr'), requireStoreAccess());

// ============================================================================
// GDPR Data Request Management (Admin)
// ============================================================================

// List all GDPR requests
router.get('/gdpr/requests', asyncHandler(listDataRequests));

// Get GDPR statistics
router.get('/gdpr/statistics', asyncHandler(getGdprStatistics));

// Get overdue requests
router.get('/gdpr/requests/overdue', asyncHandler(getOverdueRequests));

// Get a specific request
router.get('/gdpr/requests/:gdprDataRequestId', asyncHandler(getDataRequest));

// Verify customer identity
router.post('/gdpr/requests/:gdprDataRequestId/verify', requirePermission('gdpr', 'update'), asyncHandler(verifyIdentity));

// Process export request
router.post('/gdpr/requests/:gdprDataRequestId/export', requirePermission('gdpr', 'export'), asyncHandler(processExportRequest));

// Process deletion request
router.post('/gdpr/requests/:gdprDataRequestId/delete', asyncHandler(processDeletionRequest));

// Reject a request
router.post('/gdpr/requests/:gdprDataRequestId/reject', requirePermission('gdpr', 'approve'), asyncHandler(rejectRequest));

// ============================================================================
// Cookie Consent Statistics (Admin)
// ============================================================================

// Get cookie consent statistics
router.get('/gdpr/cookies/statistics', asyncHandler(getCookieConsentStatistics));

export const gdprBusinessRouter = router;
