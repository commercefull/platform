/**
 * Media HTTP Router
 * Defines routes for media operations
 */

import { createHttpRouter } from 'libs/http';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { MediaController } from './MediaController';
import { isOrganizationLoggedIn } from '../../../../libs/auth';

const router = createHttpRouter();
const mediaController = new MediaController();

router.use(isOrganizationLoggedIn);

// Upload single image
router.post('/media/upload', mediaController.uploadSingle, asyncHandler(mediaController.uploadImage));

// Upload multiple images
router.post('/media/upload/batch', mediaController.uploadMultiple, asyncHandler(mediaController.uploadImages));

// Download remote image by URL
router.post('/media/download', asyncHandler(mediaController.downloadImage));

// DAM Platform integration
router.get('/media/dam/assets', asyncHandler(mediaController.listDamAssets));
router.get('/media/dam/assets/:assetId/thumbnail', asyncHandler(mediaController.damAssetThumbnail));
router.post('/media/dam/import', asyncHandler(mediaController.importDamAsset));
router.post('/media/dam/link', asyncHandler(mediaController.linkDamAsset));

export { router as mediaRouter };
