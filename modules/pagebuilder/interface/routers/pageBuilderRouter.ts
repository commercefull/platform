/**
 * Page Builder Business Router
 * All routes under /business/page-builder
 * Mounted at /business, routes prefixed with /page-builder.
 */

import { createHttpRouter } from 'libs/http';
import { isOrganizationLoggedIn } from '../../../../libs/auth';
import { requireResourceAccess, requirePermission, requireStoreAccess } from '../../../../libs/rbac/middleware';
import { asyncHandler } from '../../../../libs/asyncHandler';
import { pageBuilderController } from '../controllers/pageBuilderController';

const router = createHttpRouter();

router.use('/page-builder', isOrganizationLoggedIn);
router.use('/page-builder', requireResourceAccess('content'), requireStoreAccess());

// Block types
router.get('/page-builder/block-types', asyncHandler(pageBuilderController.listBlockTypes));
router.get('/page-builder/block-types/:category', asyncHandler(pageBuilderController.listBlockTypesByCategory));

// Drafts
router.get('/page-builder/drafts', asyncHandler(pageBuilderController.listDrafts));
router.get('/page-builder/drafts/:draftId', asyncHandler(pageBuilderController.getDraft));
router.post('/page-builder/drafts', asyncHandler(pageBuilderController.createDraft));
router.patch('/page-builder/drafts/:draftId/title', asyncHandler(pageBuilderController.updateDraftTitle));
router.patch('/page-builder/drafts/:draftId/slug', asyncHandler(pageBuilderController.updateDraftSlug));
router.patch('/page-builder/drafts/:draftId/theme', asyncHandler(pageBuilderController.updateDraftTheme));
router.delete('/page-builder/drafts/:draftId', asyncHandler(pageBuilderController.deleteDraft));

// Blocks
router.post('/page-builder/drafts/:draftId/blocks', asyncHandler(pageBuilderController.addBlock));
router.patch('/page-builder/drafts/:draftId/blocks/:blockId', asyncHandler(pageBuilderController.updateBlock));
router.patch('/page-builder/drafts/:draftId/blocks/:blockId/move', asyncHandler(pageBuilderController.moveBlock));
router.delete('/page-builder/drafts/:draftId/blocks/:blockId', asyncHandler(pageBuilderController.removeBlock));
router.post('/page-builder/drafts/:draftId/regions/:region/reorder', asyncHandler(pageBuilderController.reorderBlocks));

// Publish
router.post(
  '/page-builder/drafts/:draftId/publish',
  requirePermission('content', 'publish'),
  asyncHandler(pageBuilderController.publishDraft),
);
router.post(
  '/page-builder/drafts/:draftId/unpublish',
  requirePermission('content', 'publish'),
  asyncHandler(pageBuilderController.unpublishDraft),
);

// Preview
router.get('/page-builder/drafts/:draftId/preview', asyncHandler(pageBuilderController.previewDraft));

export const pageBuilderBusinessRouter = router;
