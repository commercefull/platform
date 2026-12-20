/**
 * RBAC Permission Middleware
 *
 * Express middleware for router-level permission enforcement.
 * Backward-compatible with the old requirePermission() from auth.ts.
 *
 * For use-case-level enforcement, use checkPermission() or
 * assertPermission() from checkPermission.ts instead.
 */

import type { HttpNext, HttpRequest, HttpResponse } from '../http';
import type { Resource, Action, PermissionContext } from './types';
import { checkPermission } from './checkPermission';
import { jsonResponse, redirectResponse, sendResponse } from '../apiResponse';
import { refreshOrgPoliciesIfStale } from './rolePolicyRepository';

const isJsonRequest = (req: HttpRequest): boolean => {
  return Boolean(req.xhr || req.headers.accept?.indexOf('json') !== -1);
};

/**
 * Resolve the storeId referenced by the request (params, body, or query).
 */
function resolveRequestStoreId(req: HttpRequest): string | undefined {
  const fromParams = (req.params as Record<string, string | undefined> | undefined)?.storeId;
  const fromBody = (req.body as Record<string, unknown> | undefined)?.storeId;
  const fromQuery = (req.query as Record<string, string | undefined> | undefined)?.storeId;
  return fromParams || (fromBody as string | undefined) || fromQuery;
}

function resolveRequestOrganizationId(req: HttpRequest): string | undefined {
  const fromParams = (req.params as Record<string, string | undefined> | undefined)?.organizationId;
  const fromBody = (req.body as Record<string, unknown> | undefined)?.organizationId;
  const fromQuery = (req.query as Record<string, string | undefined> | undefined)?.organizationId;
  return fromParams || (fromBody as string | undefined) || fromQuery;
}

/**
 * Whether the principal is an organization-scoped identity (org-owner JWT,
 * org staff session, or `type: 'organization'` token variant).
 */
function isOrgPrincipal(user: HttpRequest['user']): boolean {
  const userType = (user as Record<string, unknown> | undefined)?.userType;
  return user?.role === 'organization' || user?.type === 'organization' || userType === 'organization';
}

/**
 * Normalize the caller's organization id across the platform's token shapes:
 * org-owner JWTs carry the org id in `id`/`subjectId`, `LoginOrganization`
 * tokens carry `organizationId` directly, and sessions hydrate it from the
 * session record. Without this, tenant scoping silently no-ops on the most
 * common token shape (SEC-02).
 */
export function resolveOrganizationId(user: HttpRequest['user']): string | undefined {
  if (!user) return undefined;
  if (user.organizationId) return user.organizationId;
  if (!isOrgPrincipal(user)) return undefined;
  const extra = user as Record<string, unknown>;
  return user.id || user.userId || (extra.sub as string | undefined) || (extra.subjectId as string | undefined);
}

/**
 * Build a PermissionContext from an Express request.
 */
export function buildContextFromRequest(req: HttpRequest): PermissionContext {
  const user = req.user ?? {};
  const inferredUserType: PermissionContext['userType'] =
    (user.type as PermissionContext['userType']) || (user.role === 'customer' ? 'customer' : 'organization');
  return {
    userId: user.userId || user.id || '',
    role: user.role || (isOrgPrincipal(user) ? 'organization' : ''),
    userType: inferredUserType,
    organizationId: resolveOrganizationId(user),
    storeId: user.storeId,
    storeIds: user.storeIds,
    permissions: user.permissions,
    resourceStoreId: resolveRequestStoreId(req),
    resourceOrganizationId: resolveRequestOrganizationId(req),
  };
}

/**
 * Middleware that requires the user to have the specified permission.
 *
 * Backward-compatible with the old requirePermission() from auth.ts.
 * Uses the new policy engine first, then falls back to legacy checks.
 *
 * @example
 * ```ts
 * router.post('/products', requirePermission('product', 'create'), handler);
 * ```
 */
export function requirePermission(resource: Resource, action: Action) {
  return async (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
    if (!req.user) {
      return denyRequest(req, res, 401, 'Authentication required');
    }

    await refreshOrgPoliciesIfStale();
    const ctx = buildContextFromRequest(req);
    const result = checkPermission(ctx, resource, action);

    if (result.allowed) {
      return next();
    }

    return denyRequest(req, res, 403, 'Insufficient permissions', result.reason);
  };
}

/**
 * Send a JSON or plain-text denial response depending on the request type.
 */
function denyRequest(req: HttpRequest, res: HttpResponse, status: number, message: string, reason?: string) {
  if (isJsonRequest(req)) {
    return jsonResponse(res, status, { success: false, message, ...(reason ? { reason } : {}) });
  }
  if (status === 401) {
    return sendResponse(res, status, 'Authentication required');
  }
  return sendResponse(res, status, 'Forbidden');
}

const METHOD_ACTIONS: Record<string, Action> = {
  GET: 'view',
  HEAD: 'view',
  OPTIONS: 'view',
  POST: 'create',
  PUT: 'update',
  PATCH: 'update',
  DELETE: 'delete',
};

/**
 * Resource-level RBAC guard deriving the action from the HTTP method:
 * GET/HEAD→view, POST→create, PUT/PATCH→update, DELETE→delete.
 * Mount after the router's authentication middleware:
 *
 * ```ts
 * router.use(isOrganizationLoggedIn);
 * router.use(requireResourceAccess('order'));
 * ```
 *
 * Routes needing a finer-grained action (refund, publish, adjust, approve)
 * layer a route-level `requirePermission(resource, action)` on top — both
 * checks must pass.
 */
export function requireResourceAccess(resource: Resource) {
  return async function rbacResourceAccess(req: HttpRequest, res: HttpResponse, next: HttpNext) {
    if (!req.user) {
      return denyRequest(req, res, 401, 'Authentication required');
    }
    await refreshOrgPoliciesIfStale();
    const action = METHOD_ACTIONS[req.method.toUpperCase()] ?? 'manage';
    const result = checkPermission(buildContextFromRequest(req), resource, action);
    if (result.allowed) {
      return next();
    }
    return denyRequest(req, res, 403, 'Insufficient permissions', result.reason);
  };
}

/**
 * Middleware that requires store-scoped access.
 * Combines permission check with store ownership verification.
 *
 * @example
 * ```ts
 * router.put('/stores/:storeId/inventory', requireStoreAccess('inventory', 'adjust'), handler);
 * ```
 */
export function requireStoreAccess(resource?: Resource, action?: Action) {
  return (req: HttpRequest, res: HttpResponse, next: HttpNext) => {
    if (!req.user) {
      if (isJsonRequest(req)) {
        return jsonResponse(res, 401, { success: false, message: 'Authentication required' });
      }
      return redirectResponse(res, '/admin/login');
    }

    const user = req.user;
    const ctx = buildContextFromRequest(req);

    // Check permission if resource+action specified
    if (resource && action) {
      const result = checkPermission(ctx, resource, action);
      if (!result.allowed) {
        return denyRequest(req, res, 403, 'Insufficient permissions', result.reason);
      }
    }

    // Store scoping: non-admins with store assignments can only access their assigned stores
    const targetStoreId = resolveRequestStoreId(req);
    const hasStoreScope = Boolean(user.storeId || (user.storeIds && user.storeIds.length > 0));
    if (targetStoreId && hasStoreScope && targetStoreId !== user.storeId && !user.storeIds?.includes(targetStoreId)) {
      return denyRequest(req, res, 403, 'Access denied to this store');
    }

    return next();
  };
}
