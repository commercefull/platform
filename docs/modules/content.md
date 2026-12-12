# Content Feature

## Overview

The Content feature provides a headless CMS for managing dynamic pages, content blocks, and templates. It enables merchants to create and manage landing pages, blog posts, and other content without code changes.

---

## Use Cases

| ID         | Use Case            | Actor          | Purpose                                                                    |
| ---------- | ------------------- | -------------- | -------------------------------------------------------------------------- |
| UC-CNT-001 | List Content Types  | Merchant/Admin | List all content type definitions with their field schemas                 |
| UC-CNT-002 | Create Content Type | Merchant/Admin | Define a new content type with custom fields (text, richtext, image, etc.) |
| UC-CNT-003 | Get Content Type    | Merchant/Admin | Retrieve a content type by ID or slug                                      |
| UC-CNT-004 | Update Content Type | Merchant/Admin | Update an existing content type's fields or description                    |
| UC-CNT-005 | Delete Content Type | Merchant/Admin | Permanently delete a content type definition                               |
| UC-CNT-006 | List Pages          | Merchant/Admin | List all content pages with optional type/status filtering                 |
| UC-CNT-007 | Create Page         | Merchant/Admin | Create a new content page in draft or published status with typed content  |
| UC-CNT-008 | Get Page            | Merchant/Admin | Retrieve a specific content page by ID                                     |
| UC-CNT-009 | Get Full Page       | Merchant/Admin | Retrieve a page with all its content blocks included                       |
| UC-CNT-010 | Update Page         | Merchant/Admin | Update an existing page's title, content, metadata, or status              |
| UC-CNT-011 | Delete Page         | Merchant/Admin | Permanently delete a content page                                          |
| UC-CNT-012 | Get Page Blocks     | Merchant/Admin | List all content blocks associated with a page                             |
| UC-CNT-013 | Create Block        | Merchant/Admin | Add a content block (hero, text, image, gallery, CTA, products) to a page  |
| UC-CNT-014 | Get Block           | Merchant/Admin | Retrieve a specific content block by ID                                    |
| UC-CNT-015 | Update Block        | Merchant/Admin | Update an existing content block's type, content, or sort order            |
| UC-CNT-016 | Delete Block        | Merchant/Admin | Permanently delete a content block from a page                             |
| UC-CNT-017 | Reorder Blocks      | Merchant/Admin | Reorder content blocks on a page by providing a new block ID sequence      |
| UC-CNT-018 | List Templates      | Merchant/Admin | List all available content templates                                       |
| UC-CNT-019 | Create Template     | Merchant/Admin | Create a reusable page template with layout and default blocks             |
| UC-CNT-020 | Get Template        | Merchant/Admin | Retrieve a specific content template by ID                                 |
| UC-CNT-021 | Update Template     | Merchant/Admin | Update an existing template's layout or default blocks                     |
| UC-CNT-022 | Delete Template     | Merchant/Admin | Permanently delete a content template                                      |

## Events Emitted

| Event                    | Trigger        | Payload      |
| ------------------------ | -------------- | ------------ |
| `content.page.created`   | Page created   | pageId, slug |
| `content.page.published` | Page published | pageId       |
| `content.page.updated`   | Page updated   | pageId       |
| `content.page.deleted`   | Page deleted   | pageId       |

---

## Integration Test Coverage

| Use Case                 | Test File                             | Status |
| ------------------------ | ------------------------------------- | ------ |
| UC-CNT-001 to UC-CNT-005 | `content/content.test.ts`             | ✅     |
| UC-CNT-006 to UC-CNT-011 | `content/blocks.test.ts`              | ✅     |
| UC-CNT-012 to UC-CNT-017 | `content/blockValidation.test.ts`     | ✅     |
| UC-CNT-018 to UC-CNT-022 | `content/categories.test.ts`          | ✅     |
| Pages                    | `content/pages/pages.test.ts`         | ✅     |
| Page Actions             | `content/pageActions.test.ts`         | ✅     |
| Page Translations        | `content/pageTranslations.test.ts`    | ✅     |
| Page Versions            | `content/pageVersions.test.ts`        | ✅     |
| Navigation               | `content/navigation.test.ts`          | ✅     |
| Redirects                | `content/redirects/redirects.test.ts` | ✅     |
| Templates                | `content/templates/templates.test.ts` | ✅     |
| Media                    | `content/media/media.test.ts`         | ✅     |
| Categorization           | `content/categorization.test.ts`      | ✅     |
| Customer Content         | `content/customerContent.test.ts`     | ✅     |
| Media & Redirects        | `content/mediaAndRedirects.test.ts`   | ✅     |

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                                      | Controller                                                   | Description                                                             |
| ------ | ------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| GET    | `/admin/content/blocks`                                       | `asyncHandler(listContentBlocks)`                            | —                                                                       |
| POST   | `/admin/content/blocks`                                       | `asyncHandler(createContentBlock)`                           | —                                                                       |
| POST   | `/admin/content/blocks/:blockId`                              | `asyncHandler(updateContentBlock)`                           | —                                                                       |
| DELETE | `/admin/content/blocks/:blockId`                              | `asyncHandler(deleteContentBlock)`                           | —                                                                       |
| GET    | `/admin/content/blocks/:blockId/edit`                         | `asyncHandler(editContentBlockForm)`                         | —                                                                       |
| GET    | `/admin/content/blocks/create`                                | `asyncHandler(createContentBlockForm)`                       | —                                                                       |
| GET    | `/admin/content/media`                                        | `asyncHandler(listContentMedia)`                             | —                                                                       |
| GET    | `/admin/content/pages`                                        | `asyncHandler(listContentPages)`                             | —                                                                       |
| POST   | `/admin/content/pages`                                        | `asyncHandler(createContentPage)`                            | —                                                                       |
| GET    | `/admin/content/pages/:pageId`                                | `asyncHandler(viewContentPage)`                              | —                                                                       |
| POST   | `/admin/content/pages/:pageId`                                | `asyncHandler(updateContentPage)`                            | —                                                                       |
| DELETE | `/admin/content/pages/:pageId`                                | `asyncHandler(deleteContentPage)`                            | —                                                                       |
| GET    | `/admin/content/pages/:pageId/edit`                           | `asyncHandler(editContentPageForm)`                          | —                                                                       |
| POST   | `/admin/content/pages/:pageId/publish`                        | `asyncHandler(publishContentPage)`                           | —                                                                       |
| POST   | `/admin/content/pages/:pageId/reorder-blocks`                 | `asyncHandler(reorderContentBlocks)`                         | —                                                                       |
| GET    | `/admin/content/pages/create`                                 | `asyncHandler(createContentPageForm)`                        | —                                                                       |
| GET    | `/admin/content/templates`                                    | `asyncHandler(listContentTemplates)`                         | —                                                                       |
| GET    | `/admin/marketing/seo`                                        | `asyncHandler(listSEOSettings)`                              | —                                                                       |
| POST   | `/admin/marketing/seo`                                        | `asyncHandler(updateSEOSettings)`                            | —                                                                       |
| GET    | `/admin/marketing/seo/robots.txt`                             | `asyncHandler(generateRobotsTxt)`                            | —                                                                       |
| GET    | `/admin/marketing/seo/sitemap.xml`                            | `asyncHandler(generateSitemap)`                              | —                                                                       |
| POST   | `/business/content/blocks`                                    | `asyncHandler(contentController.createBlock)`                | —                                                                       |
| GET    | `/business/content/blocks/:id`                                | `asyncHandler(contentController.getBlockById)`               | —                                                                       |
| PUT    | `/business/content/blocks/:id`                                | `asyncHandler(contentController.updateBlock)`                | —                                                                       |
| DELETE | `/business/content/blocks/:id`                                | `asyncHandler(contentController.deleteBlock)`                | —                                                                       |
| GET    | `/business/content/categories`                                | `asyncHandler(contentController.getCategories)`              | Content Category routes                                                 |
| POST   | `/business/content/categories`                                | `asyncHandler(contentController.createCategory)`             | —                                                                       |
| GET    | `/business/content/categories/:categoryId/pages`              | `asyncHandler(contentController.getPagesByCategory)`         | —                                                                       |
| GET    | `/business/content/categories/:id`                            | `asyncHandler(contentController.getCategoryById)`            | —                                                                       |
| PUT    | `/business/content/categories/:id`                            | `asyncHandler(contentController.updateCategory)`             | —                                                                       |
| DELETE | `/business/content/categories/:id`                            | `asyncHandler(contentController.deleteCategory)`             | —                                                                       |
| POST   | `/business/content/categories/:id/move`                       | `asyncHandler(contentController.moveCategory)`               | —                                                                       |
| GET    | `/business/content/categories/tree`                           | `asyncHandler(contentController.getCategoryTree)`            | —                                                                       |
| GET    | `/business/content/media`                                     | `asyncHandler(contentController.getMedia)`                   | Content Media routes                                                    |
| POST   | `/business/content/media`                                     | `asyncHandler(contentController.uploadMedia)`                | —                                                                       |
| GET    | `/business/content/media-folders`                             | `asyncHandler(contentController.getMediaFolders)`            | Media Folder routes                                                     |
| POST   | `/business/content/media-folders`                             | `asyncHandler(contentController.createMediaFolder)`          | —                                                                       |
| PUT    | `/business/content/media-folders/:id`                         | `asyncHandler(contentController.updateMediaFolder)`          | —                                                                       |
| DELETE | `/business/content/media-folders/:id`                         | `asyncHandler(contentController.deleteMediaFolder)`          | —                                                                       |
| GET    | `/business/content/media-folders/tree`                        | `asyncHandler(contentController.getMediaFolderTree)`         | —                                                                       |
| GET    | `/business/content/media/:id`                                 | `asyncHandler(contentController.getMediaById)`               | —                                                                       |
| PUT    | `/business/content/media/:id`                                 | `asyncHandler(contentController.updateMedia)`                | —                                                                       |
| DELETE | `/business/content/media/:id`                                 | `asyncHandler(contentController.deleteMedia)`                | —                                                                       |
| GET    | `/business/content/media/:mediaId/usage`                      | `asyncHandler(contentController.getMediaUsage)`              | Media Usage routes                                                      |
| GET    | `/business/content/media/:mediaId/usage/count`                | `asyncHandler(contentController.getMediaUsageCount)`         | —                                                                       |
| POST   | `/business/content/media/move`                                | `asyncHandler(contentController.moveMediaToFolder)`          | —                                                                       |
| POST   | `/business/content/media/usage`                               | `asyncHandler(contentController.trackMediaUsage)`            | —                                                                       |
| GET    | `/business/content/media/usage/:entityType/:entityId`         | `asyncHandler(contentController.getMediaUsageByEntity)`      | —                                                                       |
| DELETE | `/business/content/media/usage/:usageId`                      | `asyncHandler(contentController.untrackMediaUsage)`          | —                                                                       |
| PUT    | `/business/content/navigation-items/:id`                      | `asyncHandler(contentController.updateNavigationItem)`       | —                                                                       |
| DELETE | `/business/content/navigation-items/:id`                      | `asyncHandler(contentController.deleteNavigationItem)`       | —                                                                       |
| GET    | `/business/content/navigations`                               | `asyncHandler(contentController.getNavigations)`             | Content Navigation routes                                               |
| POST   | `/business/content/navigations`                               | `asyncHandler(contentController.createNavigation)`           | —                                                                       |
| GET    | `/business/content/navigations/:id`                           | `asyncHandler(contentController.getNavigationById)`          | —                                                                       |
| PUT    | `/business/content/navigations/:id`                           | `asyncHandler(contentController.updateNavigation)`           | —                                                                       |
| DELETE | `/business/content/navigations/:id`                           | `asyncHandler(contentController.deleteNavigation)`           | —                                                                       |
| GET    | `/business/content/navigations/:id/items`                     | `asyncHandler(contentController.getNavigationWithItems)`     | —                                                                       |
| POST   | `/business/content/navigations/:navigationId/items`           | `asyncHandler(contentController.addNavigationItem)`          | Navigation Item routes                                                  |
| POST   | `/business/content/navigations/:navigationId/items/reorder`   | `asyncHandler(contentController.reorderNavigationItems)`     | —                                                                       |
| GET    | `/business/content/pages`                                     | `asyncHandler(contentController.getPages)`                   | Content Page routes                                                     |
| POST   | `/business/content/pages`                                     | `asyncHandler(contentController.createPage)`                 | —                                                                       |
| GET    | `/business/content/pages/:id`                                 | `asyncHandler(contentController.getPageById)`                | —                                                                       |
| PUT    | `/business/content/pages/:id`                                 | `asyncHandler(contentController.updatePage)`                 | —                                                                       |
| DELETE | `/business/content/pages/:id`                                 | `asyncHandler(contentController.deletePage)`                 | —                                                                       |
| POST   | `/business/content/pages/:id/duplicate`                       | `asyncHandler(contentController.duplicatePage)`              | —                                                                       |
| GET    | `/business/content/pages/:id/full`                            | `asyncHandler(contentController.getFullPageById)`            | —                                                                       |
| GET    | `/business/content/pages/:id/publications`                    | `asyncHandler(contentController.getPagePublications)`        | Page publication assignments (store/channel/locale scoping)             |
| POST   | `/business/content/pages/:id/publications`                    | `asyncHandler(contentController.createPagePublication)`      | —                                                                       |
| DELETE | `/business/content/pages/:id/publications/:publicationId`     | `asyncHandler(contentController.deletePagePublication)`      | —                                                                       |
| POST   | `/business/content/pages/:id/publish`                         | `requirePermission('content', 'publish')`                    | Page Actions routes                                                     |
| POST   | `/business/content/pages/:id/schedule`                        | `asyncHandler(contentController.schedulePage)`               | —                                                                       |
| POST   | `/business/content/pages/:id/unpublish`                       | `requirePermission('content', 'publish')`                    | —                                                                       |
| GET    | `/business/content/pages/:pageId/blocks`                      | `asyncHandler(contentController.getPageBlocks)`              | Content Block routes                                                    |
| POST   | `/business/content/pages/:pageId/blocks/reorder`              | `asyncHandler(contentController.reorderBlocks)`              | —                                                                       |
| GET    | `/business/content/pages/:pageId/categories`                  | `asyncHandler(contentController.getPageCategories)`          | Categorization routes                                                   |
| POST   | `/business/content/pages/:pageId/categories`                  | `asyncHandler(contentController.assignPageToCategory)`       | —                                                                       |
| DELETE | `/business/content/pages/:pageId/categories/:categoryId`      | `asyncHandler(contentController.removePageFromCategory)`     | —                                                                       |
| POST   | `/business/content/pages/:pageId/categories/primary`          | `asyncHandler(contentController.setPrimaryCategory)`         | —                                                                       |
| GET    | `/business/content/pages/:pageId/translations`                | `asyncHandler(contentController.getPageTranslations)`        | Page Translation routes                                                 |
| POST   | `/business/content/pages/:pageId/translations`                | `asyncHandler(contentController.createPageTranslation)`      | —                                                                       |
| GET    | `/business/content/pages/:pageId/translations/:localeId`      | `asyncHandler(contentController.getPageTranslationByLocale)` | —                                                                       |
| GET    | `/business/content/pages/:pageId/versions`                    | `asyncHandler(contentController.getPageVersions)`            | Page Version routes                                                     |
| POST   | `/business/content/pages/:pageId/versions`                    | `asyncHandler(contentController.createPageVersion)`          | —                                                                       |
| POST   | `/business/content/pages/:pageId/versions/:versionId/restore` | `asyncHandler(contentController.restorePageVersion)`         | —                                                                       |
| GET    | `/business/content/redirects`                                 | `asyncHandler(contentController.getRedirects)`               | Content Redirect routes                                                 |
| POST   | `/business/content/redirects`                                 | `asyncHandler(contentController.createRedirect)`             | —                                                                       |
| GET    | `/business/content/redirects/:id`                             | `asyncHandler(contentController.getRedirectById)`            | —                                                                       |
| PUT    | `/business/content/redirects/:id`                             | `asyncHandler(contentController.updateRedirect)`             | —                                                                       |
| DELETE | `/business/content/redirects/:id`                             | `asyncHandler(contentController.deleteRedirect)`             | —                                                                       |
| GET    | `/business/content/templates`                                 | `asyncHandler(contentController.getTemplates)`               | Content Template routes                                                 |
| POST   | `/business/content/templates`                                 | `asyncHandler(contentController.createTemplate)`             | —                                                                       |
| GET    | `/business/content/templates/:id`                             | `asyncHandler(contentController.getTemplateById)`            | —                                                                       |
| PUT    | `/business/content/templates/:id`                             | `asyncHandler(contentController.updateTemplate)`             | —                                                                       |
| DELETE | `/business/content/templates/:id`                             | `asyncHandler(contentController.deleteTemplate)`             | —                                                                       |
| POST   | `/business/content/templates/:id/duplicate`                   | `asyncHandler(contentController.duplicateTemplate)`          | —                                                                       |
| PUT    | `/business/content/translations/:translationId`               | `asyncHandler(contentController.updatePageTranslation)`      | —                                                                       |
| DELETE | `/business/content/translations/:translationId`               | `asyncHandler(contentController.deletePageTranslation)`      | —                                                                       |
| GET    | `/business/content/types`                                     | `asyncHandler(contentController.getContentTypes)`            | Content Type routes                                                     |
| POST   | `/business/content/types`                                     | `asyncHandler(contentController.createContentType)`          | —                                                                       |
| GET    | `/business/content/types/:id`                                 | `asyncHandler(contentController.getContentTypeById)`         | —                                                                       |
| PUT    | `/business/content/types/:id`                                 | `asyncHandler(contentController.updateContentType)`          | —                                                                       |
| DELETE | `/business/content/types/:id`                                 | `asyncHandler(contentController.deleteContentType)`          | —                                                                       |
| GET    | `/business/content/types/slug/:slug`                          | `asyncHandler(contentController.getContentTypeBySlug)`       | —                                                                       |
| DELETE | `/business/content/versions/:versionId`                       | `asyncHandler(contentController.deletePageVersion)`          | —                                                                       |
| GET    | `/customer/content/navigations/:slug`                         | `asyncHandler(getNavigationBySlug)`                          | —                                                                       |
| GET    | `/customer/content/pages`                                     | `asyncHandler(getPublishedPages)`                            | Public content routes (no auth required, only published/active content) |
| GET    | `/customer/content/pages/:slug`                               | `asyncHandler(getPublishedPageBySlug)`                       | —                                                                       |
| GET    | `/customer/content/types`                                     | `asyncHandler(getActiveContentTypes)`                        | —                                                                       |

<!-- GENERATED:ENDPOINTS:END -->
