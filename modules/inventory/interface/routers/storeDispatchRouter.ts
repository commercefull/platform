import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';
import {
  createStoreDispatch,
  listStoreDispatches,
  getStoreDispatch,
  approveStoreDispatch,
  dispatchFromStore,
  receiveStoreDispatch,
  cancelStoreDispatch,
} from '../controllers/StoreDispatchController';

const router = createHttpRouter();
router.use('/dispatches', isOrganizationLoggedIn);
router.use('/dispatches', requireResourceAccess('dispatch'), requireStoreAccess());

router.post('/dispatches', requirePermission('dispatch', 'update'), asyncHandler(createStoreDispatch));
router.get('/dispatches', requirePermission('dispatch', 'update'), asyncHandler(listStoreDispatches));
router.get('/dispatches/:dispatchId', requirePermission('dispatch', 'update'), asyncHandler(getStoreDispatch));
router.put('/dispatches/:dispatchId/approve', requirePermission('dispatch', 'approve'), asyncHandler(approveStoreDispatch));
router.put('/dispatches/:dispatchId/dispatch', requirePermission('dispatch', 'update'), asyncHandler(dispatchFromStore));
router.put('/dispatches/:dispatchId/receive', requirePermission('dispatch', 'update'), asyncHandler(receiveStoreDispatch));
router.put('/dispatches/:dispatchId/cancel', requirePermission('dispatch', 'update'), asyncHandler(cancelStoreDispatch));

export const storeDispatchRouter = router;
export default router;
