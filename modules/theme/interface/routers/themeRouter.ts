/**
 * Theme Business Router
 * All routes require organization authentication.
 * Mounted at /business, routes prefixed with /theme.
 */

import { createHttpRouter } from 'libs/http';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';
import { themeController } from '../controllers/themeController';

const router = createHttpRouter();
router.use('/theme', isOrganizationLoggedIn, requireResourceAccess('content'), requireStoreAccess());

// Theme CRUD
router.get('/theme', isOrganizationLoggedIn, themeController.listThemes);
router.get('/theme/built-in', isOrganizationLoggedIn, themeController.listBuiltInThemes);
router.get('/theme/slug/:slug', isOrganizationLoggedIn, themeController.getThemeBySlug);
router.get('/theme/:themeId', isOrganizationLoggedIn, themeController.getTheme);
router.post('/theme', isOrganizationLoggedIn, themeController.createTheme);
router.put('/theme/:themeId', isOrganizationLoggedIn, themeController.updateTheme);
router.delete('/theme/:themeId', isOrganizationLoggedIn, themeController.deleteTheme);
router.post('/theme/:themeId/activate', requirePermission('content', 'update'), isOrganizationLoggedIn, themeController.activateTheme);
router.post('/theme/:themeId/archive', requirePermission('content', 'update'), isOrganizationLoggedIn, themeController.archiveTheme);

// Theme overrides
router.get('/theme/overrides/store/:storeId', isOrganizationLoggedIn, requireStoreAccess(), themeController.getOverrideByStore);
router.get('/theme/overrides/organization/:organizationId', isOrganizationLoggedIn, themeController.getOverridesByOrganization);
router.post('/theme/overrides', isOrganizationLoggedIn, themeController.createOverride);
router.put('/theme/overrides/:overrideId', isOrganizationLoggedIn, themeController.updateOverride);
router.delete('/theme/overrides/:overrideId', isOrganizationLoggedIn, themeController.deleteOverride);

// Theme assignment
router.post(
  '/theme/assign/:storeId',
  requirePermission('content', 'update'),
  isOrganizationLoggedIn,
  requireStoreAccess(),
  themeController.assignTheme,
);
router.delete(
  '/theme/assign/:storeId',
  requirePermission('content', 'update'),
  isOrganizationLoggedIn,
  requireStoreAccess(),
  themeController.unassignTheme,
);
router.get(
  '/theme/assignment/:storeId',
  requirePermission('content', 'update'),
  isOrganizationLoggedIn,
  requireStoreAccess(),
  themeController.getAssignment,
);

// Resolve theme for storefront rendering
router.get('/theme/resolve/:storeId', isOrganizationLoggedIn, requireStoreAccess(), themeController.resolveTheme);

// Admin: seed built-in themes
router.post('/theme/seed/built-in', isOrganizationLoggedIn, themeController.seedBuiltInThemes);

export const themeBusinessRouter = router;
