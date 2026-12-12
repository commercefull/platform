# Media Module

## Overview

The Media module handles image upload, processing, and storage. It supports multi-format image processing (original, WebP, thumbnail, responsive sizes) via Sharp, with pluggable storage backends (local, S3). The module also provides a GraphQL resolver for media queries and mutations.

---

## Use Cases

| ID         | Use Case               | Actor          | Purpose                                                                                          |
| ---------- | ---------------------- | -------------- | ------------------------------------------------------------------------------------------------ |
| UC-MED-001 | Upload Image           | Merchant/Admin | Upload and process a single image with automatic format conversion (WebP, thumbnail, responsive) |
| UC-MED-002 | Upload Multiple Images | Merchant/Admin | Upload and process multiple images in batch (up to 10)                                           |
| UC-MED-003 | Upload Media           | System/GraphQL | Create a media record with file metadata (used by GraphQL resolver)                              |
| UC-MED-004 | List Media             | Merchant/Admin | List media items with filtering by folder, type, tags, search, and pagination                    |
| UC-MED-005 | Delete Media           | Merchant/Admin | Delete a media asset, with usage check and optional force delete                                 |
| UC-MED-006 | List DAM Assets        | Merchant/Admin | List assets available in the configured DAM Platform instance                                    |
| UC-MED-007 | Import DAM Asset       | Merchant/Admin | Copy a checksum-verified DAM image into the normal media processing pipeline                     |
| UC-MED-008 | Link DAM Asset         | Merchant/Admin | Reference a published DAM asset by URL; the DAM hosts, transforms and serves the image           |

### GraphQL Endpoints

| ID         | Type     | Field         | Description                  |
| ---------- | -------- | ------------- | ---------------------------- |
| UC-MED-003 | Mutation | `uploadMedia` | Upload media via GraphQL     |
| UC-MED-004 | Query    | `media`       | List media items via GraphQL |
| UC-MED-005 | Mutation | `deleteMedia` | Delete media via GraphQL     |

---

## Domain Errors

| Error Class                        | Code                            | Status | Description                          |
| ---------------------------------- | ------------------------------- | ------ | ------------------------------------ |
| `MediaAssetNotFoundError`          | `media.asset_not_found`         | 404    | Media asset not found                |
| `MediaFolderNotFoundError`         | `media.folder_not_found`        | 404    | Media folder not found               |
| `MediaUploadFailedError`           | `media.upload_failed`           | 500    | Media upload failed                  |
| `InvalidMediaTypeError`            | `media.invalid_type`            | 400    | Invalid media type                   |
| `MediaFileTooLargeError`           | `media.file_too_large`          | 400    | File exceeds maximum size            |
| `DuplicateMediaNameError`          | `media.duplicate_name`          | 409    | Duplicate media name in folder       |
| `MediaValidationError`             | `media.validation_error`        | 400    | General validation error             |
| `MediaFileNotFoundError`           | `media.file_not_found`          | 404    | File not found                       |
| `DamIntegrationNotConfiguredError` | `media.dam_not_configured`      | 503    | DAM integration is not configured    |
| `DamIntegrationError`              | `media.dam_request_failed`      | 502    | DAM request failed                   |
| `InvalidDamAssetError`             | `media.invalid_dam_asset`       | 400    | Invalid DAM asset identifier or type |
| `DamAssetChecksumMismatchError`    | `media.dam_checksum_mismatch`   | 502    | DAM checksum verification failed     |
| `DamAssetNotPublishedError`        | `media.dam_asset_not_published` | 409    | DAM asset is not published           |

---

## Events Emitted

The media module does not currently emit domain events.

---

## Domain Entities

- **`Media`** — Aggregate root representing processed media files with multiple formats (`MediaFile[]`), thumbnail, alt text, tags, and metadata. Domain methods include `addProcessedFile`, `setThumbnail`, and `toJSON`.

## Domain Services

- **`ImageProcessingService`** — Interface for image processing (implemented by `SharpImageProcessingService`)
- **`StorageService`** — Interface for file storage (implemented by `StorageServiceFactory`)
- **`DamIntegrationService`** — Interface for server-side DAM Platform asset listing, thumbnail preview, and authenticated download

## Repository Ports

- **`MediaRepository`** — `save`, `findById`, `findByIds`, `findAll`, `delete`, `count`

## DAM Platform integration

Set `DAM_BASE_URL` and `DAM_API_TOKEN` to enable the integration. The token must have the DAM `assets:read` scope and is used only by server-side requests. HTTPS is required except for localhost development URLs.

The admin media library offers two ways to add media:

1. **Upload a file** — stored in platform storage and processed through the normal Sharp/WebP/thumbnail/responsive pipeline.
2. **Add from DAM** — links a published DAM asset by reference. No bytes are copied; the DAM hosts the master asset. Linking requires the asset to be `published` in the DAM; anything else is rejected with `DamAssetNotPublishedError`. Assets can be linked from the picker or by pasting a DAM asset URL. Unpublishing in the DAM revokes storefront access within the one-hour public cache window.

Linked media supports two delivery modes, selected with `DAM_DELIVERY_MODE`:

- **`public`** (default) — `originalUrl`, `thumbnailUrl` and responsive `processedFiles` point at openDAM's public delivery endpoint (`/public/assets/{id}/image` with width/format parameters). Storefront browsers load images directly from the DAM, so the DAM must be reachable from the public internet and absorbs all image bandwidth.
- **`proxy`** — URLs are platform-relative (`/media/dam/{assetId}/image?width=…&format=webp`) and served by the unauthenticated platform proxy route, which streams the rendition from the DAM server-side. The DAM can stay on a private network unreachable from the internet, publication gating is still enforced upstream (the proxy forwards to the DAM public endpoint), and all image traffic egresses through the platform's own domain/CDN. Proxy responses carry `Cache-Control: public, max-age=3600` and pass through the upstream ETag; high-traffic storefronts should cache these routes at the CDN. Transformation query parameters are whitelisted (`width`/`height` 16–4096, `format` webp/jpeg/png, `fit` inside/cover/contain, `quality` 1–100) — anything else is dropped before forwarding.

A copy-import path also remains available: imported DAM images are limited to 10 MB, checksum-verified when the DAM supplies `X-Checksum-SHA256`, and then passed through the same processing pipeline as directly uploaded images. Linked media records carry `source: 'dam'`, the DAM asset UUID and checksum in metadata for traceability.

The admin media upload page includes an authenticated picker at `/admin/content/media/upload` when the integration is configured. Business API clients can use the endpoints listed above.

## Provider Contract

`index.ts` exports:

- Use cases: `UploadMediaUseCase`, `ListMediaUseCase`, `DeleteMediaUseCase`, `ProcessImageUseCase`
- Repository port: `MediaRepository`
- Domain errors: all error classes listed above

---

## Owned Tables

| Table   | Purpose                                                            |
| ------- | ------------------------------------------------------------------ |
| `media` | Media asset records with processed files, thumbnails, and metadata |

---

## Integration Test Coverage

| Use Case   | Test File | Status |
| ---------- | --------- | ------ |
| UC-MED-001 | —         | ❌     |
| UC-MED-002 | —         | ❌     |
| UC-MED-003 | —         | ❌     |
| UC-MED-004 | —         | ❌     |
| UC-MED-005 | —         | ❌     |

> **Note**: No integration tests exist yet for this module.

---

<!-- GENERATED:ENDPOINTS:START -->

| Method | Endpoint                                             | Controller                                        | Description                  |
| ------ | ---------------------------------------------------- | ------------------------------------------------- | ---------------------------- |
| GET    | `/admin/content/media`                               | `asyncHandler(listMedia)`                         | —                            |
| GET    | `/admin/content/media/:mediaId`                      | `asyncHandler(viewMedia)`                         | —                            |
| POST   | `/admin/content/media/:mediaId`                      | `asyncHandler(updateMedia)`                       | —                            |
| DELETE | `/admin/content/media/:mediaId`                      | `asyncHandler(deleteMedia)`                       | —                            |
| GET    | `/admin/content/media/:mediaId/edit`                 | `asyncHandler(editMediaForm)`                     | —                            |
| POST   | `/admin/content/media/bulk-delete`                   | `asyncHandler(bulkDeleteMedia)`                   | —                            |
| GET    | `/admin/content/media/dam/assets`                    | `asyncHandler(listDamAssets)`                     | —                            |
| GET    | `/admin/content/media/dam/assets/:assetId/thumbnail` | `asyncHandler(damAssetThumbnail)`                 | —                            |
| POST   | `/admin/content/media/dam/import`                    | `asyncHandler(importDamAsset)`                    | —                            |
| POST   | `/admin/content/media/dam/link`                      | `asyncHandler(linkDamAsset)`                      | —                            |
| POST   | `/admin/content/media/folders`                       | `asyncHandler(createFolder)`                      | —                            |
| GET    | `/admin/content/media/upload`                        | `asyncHandler(uploadMediaForm)`                   | —                            |
| POST   | `/admin/content/media/upload`                        | `asyncHandler(uploadMedia)`                       | —                            |
| POST   | `/admin/content/media/upload-file`                   | `uploadMediaFileMiddleware`                       | —                            |
| GET    | `/business/media/dam/assets`                         | `asyncHandler(mediaController.listDamAssets)`     | DAM Platform integration     |
| GET    | `/business/media/dam/assets/:assetId/thumbnail`      | `asyncHandler(mediaController.damAssetThumbnail)` | —                            |
| POST   | `/business/media/dam/import`                         | `requirePermission('media', 'import')`            | —                            |
| POST   | `/business/media/dam/link`                           | `asyncHandler(mediaController.linkDamAsset)`      | —                            |
| POST   | `/business/media/download`                           | `asyncHandler(mediaController.downloadImage)`     | Download remote image by URL |
| POST   | `/business/media/upload`                             | `uploadSingle`                                    | Upload single image          |
| POST   | `/business/media/upload/batch`                       | `uploadMultiple`                                  | Upload multiple images       |
| GET    | `/media/dam/:assetId/image`                          | `asyncHandler(proxyDamImage)`                     | —                            |

<!-- GENERATED:ENDPOINTS:END -->
