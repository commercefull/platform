/**
 * Shared response helpers for order controllers.
 */

import { jsonResponse } from 'libs/apiResponse';
import type { HttpRequest, HttpResponse } from 'libs/http';
import { resolveOrganizationId } from '../../../../libs/rbac/middleware';
import { manageSalesChannelsUseCase } from '../../../store/application/useCases/wired';

/**
 * The caller's organization id, normalized across token shapes (SEC-02).
 * Org-owner JWTs carry the org id in `id`; scoped staff carry `organizationId`.
 */
export function orgScopeId(req: HttpRequest): string | undefined {
  return resolveOrganizationId(req.user);
}

export function respond(req: HttpRequest, res: HttpResponse, data: unknown, statusCode: number = 200): void {
  jsonResponse(res, statusCode, { success: true, data });
}

export function respondError(req: HttpRequest, res: HttpResponse, message: string, statusCode: number = 500): void {
  jsonResponse(res, statusCode, { success: false, error: message });
}

/**
 * Rejects storeId/channelId values that do not exist, are inactive, do not
 * belong to the caller's organization, or are not assigned to each other.
 * Returns the response error string, or null when valid.
 */
export async function storeChannelError(
  req: HttpRequest,
  storeId: string | undefined,
  channelId: string | undefined,
): Promise<string | null> {
  if (!storeId && !channelId) return null;
  try {
    await manageSalesChannelsUseCase.assertStoreChannelAccess({
      organizationId: orgScopeId(req),
      storeId,
      channelId,
    });
    return null;
  } catch (err: unknown) {
    return (err as Error).message;
  }
}
