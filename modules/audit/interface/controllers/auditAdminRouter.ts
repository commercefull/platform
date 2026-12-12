/**
 * Audit Admin Router
 *
 * Read-only audit log endpoints for admin/organization users.
 * Mounted at /business, routes prefixed with /audit.
 */

import { createHttpRouter } from 'libs/http';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission } from '../../../../libs/rbac/middleware';
import { AuditAdminController } from './auditAdminController';

const router = createHttpRouter();
const controller = new AuditAdminController();

router.use('/audit', isOrganizationLoggedIn);
router.use('/audit', requireResourceAccess('audit'));

router.get('/audit', controller.listLogs);
router.get('/audit/stats', controller.getStats);
router.get('/audit/verify', requirePermission('audit', 'update'), controller.verifyChain);
router.get('/audit/correlation/:correlationId', controller.findByCorrelationId);
router.get('/audit/:id', controller.getLog);

export const auditAdminRouter = router;
