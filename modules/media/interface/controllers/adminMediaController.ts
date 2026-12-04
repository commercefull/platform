import { jsonResponse, redirectResponse, sendResponse, setHeader } from 'libs/apiResponse';
/**
 * Media Controller for Admin Hub
 * Handles Media Library management
 */

import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { adminRespond } from '../../../../libs/adminRespond';
import multer from 'multer';
import {
  damIntegrationService,
  downloadDamAssetPreviewUseCase,
  importDamAssetUseCase,
  linkDamAssetUseCase,
  listDamAssetsUseCase,
  processImageUseCase,
} from '../../application/wired';

interface AdminDamImportBody {
  assetId?: string;
  altText?: string;
  title?: string;
  description?: string;
}

const UUID_IN_TEXT_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Accepts a bare UUID or a pasted DAM URL containing one. */
function extractAssetId(input: string | undefined): string | null {
  if (!input) return null;
  const match = input.trim().match(UUID_IN_TEXT_PATTERN);
  return match ? match[0] : null;
}

interface AdminDamLinkBody {
  assetId?: string;
  assetUrl?: string;
  altText?: string;
  title?: string;
  description?: string;
}

const adminUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/') && file.mimetype !== 'image/svg+xml') {
      cb(null, true);
    } else {
      cb(new Error('Only non-SVG image files are allowed'));
    }
  },
});

/** Multer middleware for the admin library upload form. */
export const uploadMediaFileMiddleware = adminUpload.single('image');

/** Upload a device file into the platform media pipeline from the admin library. */
export const uploadMediaFile = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const file = (req as HttpRequest & { file?: Express.Multer.File }).file;
  if (!file) {
    jsonResponse(res, 400, { success: false, message: 'No image file provided' });
    return;
  }

  const body = req.body as { altText?: string; title?: string; description?: string };
  const result = await processImageUseCase.execute({
    file: {
      buffer: file.buffer,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
    },
    altText: body.altText,
    title: body.title,
    description: body.description,
    metadata: { source: 'upload' },
  });

  jsonResponse(res, 201, {
    success: true,
    data: {
      media: result.media.toJSON(),
      urls: result.urls,
    },
  });
};

/** JSON endpoint used by the authenticated admin DAM picker. */
export const listDamAssets = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const assets = await listDamAssetsUseCase.execute(Number(req.query.limit || 50));
  jsonResponse(res, 200, { success: true, data: { assets } });
};

/** Authenticated server-side thumbnail proxy used by the admin picker. */
export const damAssetThumbnail = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const preview = await downloadDamAssetPreviewUseCase.execute(req.params.assetId);
  setHeader(res, 'content-type', preview.mimeType);
  setHeader(res, 'cache-control', 'private, max-age=300');
  sendResponse(res, 200, preview.buffer);
};

/** Import the selected DAM asset through the normal image processing pipeline. */
export const importDamAsset = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const body = req.body as AdminDamImportBody;
  if (!body.assetId) {
    jsonResponse(res, 400, { success: false, message: 'No DAM asset ID provided' });
    return;
  }

  const result = await importDamAssetUseCase.execute({
    assetId: body.assetId,
    altText: body.altText,
    title: body.title,
    description: body.description,
  });

  jsonResponse(res, 201, {
    success: true,
    data: {
      media: result.media.toJSON(),
      urls: result.urls,
    },
  });
};

/** Link a published DAM asset by reference; the DAM hosts and serves the image. */
export const linkDamAsset = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const body = req.body as AdminDamLinkBody;
  const assetId = extractAssetId(body.assetId) || extractAssetId(body.assetUrl);
  if (!assetId) {
    jsonResponse(res, 400, { success: false, message: 'No valid DAM asset ID or URL provided' });
    return;
  }

  const result = await linkDamAssetUseCase.execute({
    assetId,
    altText: body.altText,
    title: body.title,
    description: body.description,
  });

  jsonResponse(res, 201, {
    success: true,
    data: {
      media: result.media.toJSON(),
      urls: result.urls,
    },
  });
};

export const listMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'content/media/index', {
    pageName: 'Media Library',
    media: [],
    folders: [],
    pagination: { total: 0, page: 1, pages: 1 },
    success: req.query.success || null,
  });
};

export const uploadMediaForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'content/media/upload', {
    pageName: 'Upload Media',
    folders: [],
    damConfigured: damIntegrationService.isConfigured(),
  });
};

export const uploadMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    redirectResponse(res, '/admin/content/media?success=Media uploaded successfully');
  } catch (error: unknown) {
    logger.warn('Error uploading media:', error);
    adminRespond(req, res, 'content/media/upload', {
      pageName: 'Upload Media',
      folders: [],
      error: (error as Error).message || 'Failed to upload media',
    });
  }
};

export const viewMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'content/media/view', {
    pageName: 'Media Details',
    media: null,
    success: req.query.success || null,
  });
};

export const editMediaForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'content/media/edit', {
    pageName: 'Edit Media',
    media: null,
  });
};

export const updateMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const { mediaId } = req.params;
    redirectResponse(res, `/admin/content/media/${mediaId}?success=Media updated successfully`);
  } catch (error: unknown) {
    logger.warn('Error updating media:', error);
    adminRespond(req, res, 'content/media/edit', {
      pageName: 'Edit Media',
      media: null,
      error: (error as Error).message || 'Failed to update media',
      formData: req.body as HttpRequestBody,
    });
  }
};

export const deleteMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  jsonResponse(res, 200, { success: true, message: 'Media deleted successfully' });
};

export const bulkDeleteMedia = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  jsonResponse(res, 200, { success: true, message: 'Media items deleted successfully' });
};

export const createFolder = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  jsonResponse(res, 200, { success: true, message: 'Folder created successfully' });
};
