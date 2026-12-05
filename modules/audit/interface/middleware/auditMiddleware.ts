/**
 * Audit Middleware
 *
 * Express middleware that automatically records audit log entries for
 * mutating HTTP requests (POST, PUT, PATCH, DELETE) on /business and
 * /admin routes.
 *
 * The middleware runs AFTER the route handler completes successfully,
 * capturing the actor from req.user and the resource from the response
 * or request params.
 */

import type { HttpNext, HttpRequest, HttpResponse } from 'libs/http';
import { recordAuditLogUseCase } from '../../application/useCases/wired';
import type { AuditAction, ActorType, ResourceType } from '../../domain/enums/AuditAction';
import { logCaughtError } from '../../../../libs/errors';

interface AuditConfig {
  action: AuditAction;
  resourceType: ResourceType;
  resourceIdParam?: string;
  resourceNameField?: string;
}

/**
 * Map HTTP method + route path to an audit config.
 * This is used for automatic audit logging on mutating routes.
 */
function inferAuditConfig(req: HttpRequest): AuditConfig | null {
  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return null;
  }

  const baseUrl = (req as unknown as { baseUrl?: string }).baseUrl || '';
  const routePath = req.route?.path || req.path || '';
  const fullPath = routePath.startsWith(baseUrl) ? routePath : `${baseUrl}${routePath}`;
  const segments = fullPath.split('/').filter(Boolean);

  // Strip leading /business or /admin prefix if present
  const offset = segments[0] === 'business' || segments[0] === 'admin' ? 1 : 0;
  const resourceSegment = segments[offset];
  const resourceId = segments[offset + 1];

  if (!resourceSegment) return null;

  const resourceType = inferResourceType(resourceSegment);
  if (!resourceType) return null;

  const action = inferAction(method, resourceType, !!resourceId);
  if (!action) return null;

  return {
    action,
    resourceType,
    resourceIdParam: resourceId ? resourceId.replace(/^:/, '') : undefined,
  };
}

function inferResourceType(segment: string): ResourceType | null {
  const map: Record<string, ResourceType> = {
    products: 'product',
    orders: 'order',
    inventory: 'inventory',
    dispatches: 'dispatch',
    customers: 'customer',
    users: 'user',
    auth: 'user',
    config: 'config',
    configuration: 'config',
    payments: 'payment',
    stores: 'store',
    webhooks: 'webhook',
  };
  return map[segment] ?? null;
}

function inferAction(method: string, resourceType: ResourceType, hasId: boolean): AuditAction | null {
  if (method === 'POST') return `${resourceType}.${hasId ? 'update' : 'create'}` as AuditAction;
  if (method === 'PUT' || method === 'PATCH') return `${resourceType}.update` as AuditAction;
  if (method === 'DELETE') return `${resourceType}.delete` as AuditAction;
  return null;
}

/**
 * Express middleware that records an audit entry after a mutating request.
 * Only logs if the response status is 2xx.
 */
export function auditMiddleware(req: HttpRequest, res: HttpResponse, next: HttpNext): void {
  const config = inferAuditConfig(req);
  if (!config) {
    return next();
  }

  // Hook into response finish to capture the result
  const originalSend = res.send.bind(res);
  res.send = function (body: unknown): HttpResponse {
    // Restore original send
    res.send = originalSend;

    // Only audit successful mutations
    if (res.statusCode >= 200 && res.statusCode < 300) {
      recordRequestAudit(req, res, config, body);
    }

    return originalSend(body);
  } as typeof res.send;

  next();
}

function resolveActor(req: HttpRequest): { actorId: string; actorType: ActorType; actorEmail?: string; actorName?: string } {
  const user = req.user;
  return {
    actorId: user?.userId || user?.id || 'anonymous',
    actorType: (user?.type as ActorType) || 'system',
    actorEmail: user?.email,
    actorName: user?.name,
  };
}

// Extract resource name from response body if available
function extractResourceName(body: unknown): string | undefined {
  try {
    const obj = typeof body === 'string' ? (JSON.parse(body) as Record<string, unknown>) : (body as Record<string, unknown> | null);
    if (!obj || typeof obj !== 'object') return undefined;
    return (obj.name as string) || (obj.productName as string) || (obj.orderNumber as string) || (obj.title as string);
  } catch {
    // Ignore parse errors
    return undefined;
  }
}

function recordRequestAudit(req: HttpRequest, res: HttpResponse, config: AuditConfig, body: unknown): void {
  const user = req.user;
  const resourceId = config.resourceIdParam
    ? (req.params[config.resourceIdParam] as string) || (req.params.id as string)
    : (req.params.id as string) || undefined;

  // Fire-and-forget — audit logging must not block the response
  recordAuditLogUseCase
    .execute({
      ...resolveActor(req),
      action: config.action,
      resourceType: config.resourceType,
      resourceId,
      resourceName: extractResourceName(body),
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      correlationId: (req.headers['x-correlation-id'] as string) || undefined,
      organizationId: user?.organizationId,
      storeId: user?.storeId,
      metadata: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        body: sanitizeBody(req.body),
      },
    })
    .catch((err: unknown) => {
      logCaughtError('Audit middleware failed to record entry', err, { action: config.action });
    });
}

const SENSITIVE_FIELDS = ['password', 'token', 'secret', 'apikey', 'creditcard', 'cvv', 'privatekey', 'authorization'];

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > 5 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(item => sanitizeValue(item, depth + 1));
  }
  const sanitized: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_FIELDS.some(f => lowerKey.includes(f))) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeValue(entry, depth + 1);
    }
  }
  return sanitized;
}

/**
 * Remove sensitive fields recursively from the request body before storing in audit log.
 */
function sanitizeBody(body: unknown): Record<string, unknown> | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined;
  return sanitizeValue(body, 0) as Record<string, unknown>;
}

/**
 * Manual audit logging helper for use in use cases or controllers
 * where automatic middleware doesn't capture enough context.
 */
export interface RecordAuditParams {
  action: AuditAction;
  resourceType: ResourceType;
  actor: { id: string; type: ActorType; email?: string; name?: string; organizationId?: string; storeId?: string };
  resource: { id?: string; name?: string };
  metadata?: Record<string, unknown>;
  req?: HttpRequest;
}

export async function recordAudit(params: RecordAuditParams): Promise<void> {
  const { action, resourceType, actor, resource, metadata, req } = params;
  await recordAuditLogUseCase.execute({
    actorId: actor.id,
    actorType: actor.type,
    actorEmail: actor.email,
    actorName: actor.name,
    action,
    resourceType,
    resourceId: resource.id,
    resourceName: resource.name,
    ipAddress: req?.ip || req?.socket.remoteAddress,
    userAgent: req?.headers['user-agent'],
    correlationId: (req?.headers['x-correlation-id'] as string) || undefined,
    organizationId: actor.organizationId,
    storeId: actor.storeId,
    metadata,
  });
}
