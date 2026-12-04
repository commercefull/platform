# Page Builder Module

## Overview

The Page Builder module provides a drag-and-drop page editor with a block schema registry, live preview with theme engine integration, and multi-region layout support.

---

## Public API (`index.ts`)

| Export                | Type    | Description                                            |
| --------------------- | ------- | ------------------------------------------------------ |
| `PageDraft`           | Entity  | Draft page with placed blocks in regions               |
| `PageDraftRepository` | Port    | Repository interface                                   |
| `BlockSchemaRegistry` | Service | Registry of 14 built-in block types with field schemas |
| `PageBuilderErrors`   | Errors  | Domain error classes                                   |

---

## Domain Entities

| Entity      | Description                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `PageDraft` | `draftId`, `organizationId`, `storeId`, name, blocks (header/main/sidebar/footer regions), status (draft/published/archived), version |

## Block Types

| Block              | Category | Description                            |
| ------------------ | -------- | -------------------------------------- |
| `heading`          | content  | Heading text with level                |
| `text`             | content  | Plain text block                       |
| `rich-text`        | content  | Rich text editor block                 |
| `image`            | content  | Single image with alt text             |
| `hero-banner`      | content  | Full-width hero banner                 |
| `spacer`           | layout   | Vertical spacing block                 |
| `video`            | content  | Embedded video                         |
| `html`             | content  | Raw HTML block                         |
| `product-grid`     | commerce | Product grid with configurable columns |
| `product-carousel` | commerce | Horizontal product carousel            |
| `category-grid`    | commerce | Category grid                          |
| `call-to-action`   | content  | CTA button block                       |
| `divider`          | layout   | Horizontal divider                     |
| `container`        | layout   | Container for nested blocks            |

## Domain Errors

| Error                        | Code                                 | Status |
| ---------------------------- | ------------------------------------ | ------ |
| `PageDraftNotFoundError`     | `pagebuilder.draft_not_found`        | 404    |
| `PageBuilderValidationError` | `pagebuilder.validation_error`       | 400    |
| `BlockValidationError`       | `pagebuilder.block_validation_error` | 400    |

## Events

| Direction  | Events                                                                                                                                                                                                                                                                                                |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishes  | `pagebuilder.draft.created`, `pagebuilder.draft.updated`, `pagebuilder.draft.deleted`, `pagebuilder.draft.published`, `pagebuilder.draft.unpublished`, `pagebuilder.block.added`, `pagebuilder.block.removed`, `pagebuilder.block.moved`, `pagebuilder.block.updated`, `pagebuilder.blocks.reordered` |
| Subscribes | (none)                                                                                                                                                                                                                                                                                                |

## Tables

| Table                  | Description                                     |
| ---------------------- | ----------------------------------------------- |
| `pagebuilderPageDraft` | Draft pages with JSONB blocks and region layout |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                         | Controller                                                     | Description |
| ------ | ---------------------------------------------------------------- | -------------------------------------------------------------- | ----------- |
| GET    | `/admin/page-builder`                                            | `asyncHandler(listPageBuilderDrafts)`                          | —           |
| GET    | `/admin/page-builder/:draftId`                                   | `asyncHandler(pageBuilderEditor)`                              | —           |
| DELETE | `/admin/page-builder/:draftId`                                   | `asyncHandler(deleteDraft)`                                    | —           |
| GET    | `/admin/page-builder/:draftId/preview`                           | `asyncHandler(pageBuilderPreview)`                             | —           |
| POST   | `/admin/page-builder/:draftId/publish`                           | `asyncHandler(publishDraft)`                                   | —           |
| GET    | `/admin/page-builder/create`                                     | `asyncHandler(createDraftForm)`                                | —           |
| POST   | `/admin/page-builder/create`                                     | `asyncHandler(createDraft)`                                    | —           |
| GET    | `/business/page-builder/block-types`                             | `asyncHandler(pageBuilderController.listBlockTypes)`           | Block types |
| GET    | `/business/page-builder/block-types/:category`                   | `asyncHandler(pageBuilderController.listBlockTypesByCategory)` | —           |
| GET    | `/business/page-builder/drafts`                                  | `asyncHandler(pageBuilderController.listDrafts)`               | Drafts      |
| POST   | `/business/page-builder/drafts`                                  | `asyncHandler(pageBuilderController.createDraft)`              | —           |
| GET    | `/business/page-builder/drafts/:draftId`                         | `asyncHandler(pageBuilderController.getDraft)`                 | —           |
| DELETE | `/business/page-builder/drafts/:draftId`                         | `asyncHandler(pageBuilderController.deleteDraft)`              | —           |
| POST   | `/business/page-builder/drafts/:draftId/blocks`                  | `asyncHandler(pageBuilderController.addBlock)`                 | Blocks      |
| PATCH  | `/business/page-builder/drafts/:draftId/blocks/:blockId`         | `asyncHandler(pageBuilderController.updateBlock)`              | —           |
| DELETE | `/business/page-builder/drafts/:draftId/blocks/:blockId`         | `asyncHandler(pageBuilderController.removeBlock)`              | —           |
| PATCH  | `/business/page-builder/drafts/:draftId/blocks/:blockId/move`    | `asyncHandler(pageBuilderController.moveBlock)`                | —           |
| GET    | `/business/page-builder/drafts/:draftId/preview`                 | `asyncHandler(pageBuilderController.previewDraft)`             | Preview     |
| POST   | `/business/page-builder/drafts/:draftId/publish`                 | `asyncHandler(pageBuilderController.publishDraft)`             | Publish     |
| POST   | `/business/page-builder/drafts/:draftId/regions/:region/reorder` | `asyncHandler(pageBuilderController.reorderBlocks)`            | —           |
| PATCH  | `/business/page-builder/drafts/:draftId/slug`                    | `asyncHandler(pageBuilderController.updateDraftSlug)`          | —           |
| PATCH  | `/business/page-builder/drafts/:draftId/theme`                   | `asyncHandler(pageBuilderController.updateDraftTheme)`         | —           |
| PATCH  | `/business/page-builder/drafts/:draftId/title`                   | `asyncHandler(pageBuilderController.updateDraftTitle)`         | —           |
| POST   | `/business/page-builder/drafts/:draftId/unpublish`               | `asyncHandler(pageBuilderController.unpublishDraft)`           | —           |

<!-- GENERATED:ENDPOINTS:END -->
