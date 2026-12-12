import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import {
  getOrganizations,
  createOrganization,
  getOrganizationById,
  updateOrganization,
  deleteOrganization,
  getOrganizationStores,
  getOrganizationAddresses,
  addOrganizationAddress,
  updateOrganizationAddress,
  getOrganizationPaymentInfo,
  addOrganizationPaymentInfo,
  updateOrganizationPaymentInfo,
} from '../controllers/organizationBusinessController';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission } from '../../../../libs/rbac/middleware';

const router = createHttpRouter();

router.use('/organizations', isOrganizationLoggedIn);
router.use('/organizations', requireResourceAccess('organization'));

router.get('/organizations', asyncHandler(getOrganizations));
router.post('/organizations', asyncHandler(createOrganization));
router.get('/organizations/:id', asyncHandler(getOrganizationById));
router.put('/organizations/:id', asyncHandler(updateOrganization));
router.delete('/organizations/:id', asyncHandler(deleteOrganization));
router.get('/organizations/:id/stores', asyncHandler(getOrganizationStores));

router.get('/organizations/:organizationId/addresses', asyncHandler(getOrganizationAddresses));
router.post('/organizations/:organizationId/addresses', asyncHandler(addOrganizationAddress));
router.put('/organizations/:organizationId/addresses/:addressId', asyncHandler(updateOrganizationAddress));

router.get(
  '/organizations/:organizationId/payment-info',
  requirePermission('organization', 'update'),
  asyncHandler(getOrganizationPaymentInfo),
);
router.post(
  '/organizations/:organizationId/payment-info',
  requirePermission('organization', 'update'),
  asyncHandler(addOrganizationPaymentInfo),
);
router.put(
  '/organizations/:organizationId/payment-info/:paymentInfoId',
  requirePermission('organization', 'update'),
  asyncHandler(updateOrganizationPaymentInfo),
);

export const organizationBusinessRouter = router;
