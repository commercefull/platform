/**
 * Assortment Customer Controller
 *
 * Public storefront reads: published collections and collection pages.
 */

import { jsonResponse } from 'libs/apiResponse';
import type { HttpRequest, HttpResponse } from 'libs/http';
import { browseCollectionsUseCase } from '../../application/useCases/wired';
import { parsePagination } from 'libs/validation';

function scope(res: HttpResponse): { storeId?: string; channelId?: string } | undefined {
  const storeId = (res.locals.storeId as string | undefined) || undefined;
  const channelId = (res.locals.channelId as string | undefined) || undefined;
  return storeId || channelId ? { storeId, channelId } : undefined;
}

export const listCollections = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { organizationId } = req.query as Record<string, string | undefined>;
  const collections = await browseCollectionsUseCase.list(organizationId, scope(res));
  jsonResponse(res, 200, { success: true, data: collections });
};

export const getCollectionBySlug = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const query = req.query as Record<string, string | undefined>;
  const limit = parsePagination({ limit: query.limit }, 50).limit;
  const offset = parsePagination({ offset: query.offset }).offset;
  const page = await browseCollectionsUseCase.getBySlug(req.params.slug, limit, offset, undefined, scope(res));
  jsonResponse(res, 200, { success: true, data: page });
};
