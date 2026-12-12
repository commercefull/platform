import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../libs/asyncHandler';
import { isAdminLoggedIn } from '../../libs/auth';
import { requireResourceAccess, requireStoreAccess } from '../../libs/rbac/middleware';
import { getAdminDashboard, getAdminLogin, getAdminProfile, postAdminLogin, postAdminLogout } from '../../modules/identity';
import { registerCatalogRoutes } from './routes/catalog';
import { registerCommerceRoutes } from './routes/commerce';
import { registerOperationsRoutes } from './routes/operations';
import { registerMarketingRoutes } from './routes/marketing';
import { registerProgramsRoutes } from './routes/programs';
import { registerSystemRoutes } from './routes/system';

const router = createHttpRouter();

// ============================================================================
// Public Routes (no auth required)
// ============================================================================

// GET: admin login page
router.get('/login', asyncHandler(getAdminLogin));

// POST: admin login form submission
router.post('/login', asyncHandler(postAdminLogin));

// POST: admin logout
router.post('/logout', asyncHandler(postAdminLogout));

// ============================================================================
// Protected Routes (admin auth required)
// ============================================================================

// Apply authentication middleware to all routes below
router.use(isAdminLoggedIn);

// GET: admin dashboard (home)
router.get('/', asyncHandler(getAdminDashboard));

// GET: admin profile
router.get('/profile', asyncHandler(getAdminProfile));

// SEC-02: per-prefix RBAC guards — every admin path namespace maps to the
// resource it manages; default role policies decide allow/deny (deny-wins).
// Keep this map in sync with the prefixes registered in web/admin/routes/.
const adminPrefixResources: Array<[string, string]> = [
  ['/analytics', 'analytics'],
  ['/api', 'analytics'],
  ['/audit', 'audit'],
  ['/automation', 'automation'],
  ['/b2b', 'customer'],
  ['/baskets', 'order'],
  ['/catalog', 'product'],
  ['/configuration', 'config'],
  ['/content', 'content'],
  ['/customers', 'customer'],
  ['/dispatches', 'dispatch'],
  ['/fulfillments', 'fulfillment'],
  ['/gdpr', 'gdpr'],
  ['/integrations', 'integration'],
  ['/inventory', 'inventory'],
  ['/loyalty', 'promotion'],
  ['/marketing', 'promotion'],
  ['/marketplace', 'marketplace'],
  ['/markets', 'store'],
  ['/membership', 'membership'],
  ['/migration', 'migration'],
  ['/notifications', 'notification'],
  ['/operations', 'organization'],
  ['/orders', 'order'],
  ['/organizations', 'organization'],
  ['/page-builder', 'content'],
  ['/payment', 'payment'],
  ['/payments', 'payment'],
  ['/products', 'product'],
  ['/programs', 'promotion'],
  ['/promotions', 'promotion'],
  ['/recommendations', 'product'],
  ['/reporting', 'reporting'],
  ['/returns', 'order'],
  ['/roles', 'user'],
  ['/segments', 'customer'],
  ['/settings', 'config'],
  ['/shipping', 'shipping'],
  ['/stores', 'store'],
  ['/subscription', 'subscription'],
  ['/suppliers', 'supplier'],
  ['/support', 'support'],
  ['/tax', 'tax'],
  ['/themes', 'content'],
  ['/tracking', 'tracking'],
  ['/users', 'user'],
  ['/warehouses', 'warehouse'],
  ['/webhooks', 'webhook'],
];

for (const [prefix, resource] of adminPrefixResources) {
  router.use(prefix, requireResourceAccess(resource), requireStoreAccess());
}

// Route groups (see web/admin/routes/)
registerCatalogRoutes(router);
registerCommerceRoutes(router);
registerOperationsRoutes(router);
registerProgramsRoutes(router);
registerMarketingRoutes(router);
registerSystemRoutes(router);

export const adminRouter = router;
