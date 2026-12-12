import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';
import { migrationController } from '../controllers/migrationController';

const router = createHttpRouter();

router.use(['/jobs', '/errors'], isOrganizationLoggedIn);
router.use(['/jobs', '/errors'], requireResourceAccess('migration'), requireStoreAccess());

// Import job CRUD
router.post('/jobs', asyncHandler(migrationController.createJob));
router.get('/jobs', asyncHandler(migrationController.listJobs));
router.get('/jobs/:importJobId', requirePermission('migration', 'import'), asyncHandler(migrationController.getJob));
router.post('/jobs/:importJobId/start', requirePermission('migration', 'import'), asyncHandler(migrationController.startJob));
router.post('/jobs/:importJobId/complete', requirePermission('migration', 'import'), asyncHandler(migrationController.completeJob));
router.post('/jobs/:importJobId/fail', requirePermission('migration', 'import'), asyncHandler(migrationController.failJob));
router.post('/jobs/:importJobId/pause', requirePermission('migration', 'import'), asyncHandler(migrationController.pauseJob));
router.post('/jobs/:importJobId/cancel', requirePermission('migration', 'import'), asyncHandler(migrationController.cancelJob));
router.delete('/jobs/:importJobId', requirePermission('migration', 'import'), asyncHandler(migrationController.deleteJob));

// Import mappings
router.get('/jobs/:importJobId/mappings', requirePermission('migration', 'import'), asyncHandler(migrationController.getMappings));
router.post('/jobs/:importJobId/mappings', requirePermission('migration', 'import'), asyncHandler(migrationController.createMapping));
router.get('/jobs/:importJobId/mappings/lookup', requirePermission('migration', 'import'), asyncHandler(migrationController.lookupMapping));

// Import errors
router.get('/jobs/:importJobId/errors', requirePermission('migration', 'import'), asyncHandler(migrationController.getErrors));
router.post('/errors/:importErrorId/resolve', requirePermission('migration', 'import'), asyncHandler(migrationController.resolveError));

export { router as migrationBusinessRouter };
