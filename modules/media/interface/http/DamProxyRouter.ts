/**
 * Public DAM image proxy router.
 * Mounted unauthenticated at the platform edge. Storefront browsers load
 * DAM-hosted images through these routes when DAM_DELIVERY_MODE=proxy, which
 * allows the DAM itself to remain unreachable from the public internet.
 * Publication gating is enforced upstream by the DAM's public endpoint.
 */

import { createHttpRouter } from 'libs/http';
import type { HttpRequest, HttpResponse } from 'libs/http';
import { sendResponse, setHeader } from 'libs/apiResponse';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { proxyDamImageUseCase } from '../../application/wired';

const router = createHttpRouter();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function proxyDamImage(req: HttpRequest, res: HttpResponse): Promise<void> {
  const assetId = req.params.assetId;
  if (!UUID_PATTERN.test(assetId)) {
    sendResponse(res, 404, 'Not found');
    return;
  }

  const image = await proxyDamImageUseCase.execute(assetId, req.query as Record<string, unknown>);

  setHeader(res, 'content-type', image.mimeType);
  setHeader(res, 'cache-control', 'public, max-age=3600');
  if (image.etag) {
    setHeader(res, 'etag', image.etag);
  }
  sendResponse(res, 200, image.buffer);
}

router.get('/media/dam/:assetId/image', asyncHandler(proxyDamImage));

export { router as damProxyRouter };
