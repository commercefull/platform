/**
 * Link a DAM-hosted asset without copying bytes.
 * In 'public' mode the media record references openDAM's public delivery URLs
 * directly; in 'proxy' mode it references platform-relative proxy URLs and the
 * platform streams bytes from the DAM server-side, so the DAM never needs to
 * be exposed to the public internet. Either way the DAM hosts the master asset
 * and the platform stores only metadata. The asset must already be published
 * in the DAM, because both delivery paths enforce publication.
 */

import { Media } from '../../domain/entities/Media';
import type { MediaRepository } from '../../domain/repositories/MediaRepository';
import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamAssetNotPublishedError, DamIntegrationNotConfiguredError, InvalidDamAssetError } from '../../domain/errors/MediaErrors';
import { generateUUID } from '../../../../libs/uuid';

export interface LinkDamAssetCommand {
  assetId: string;
  altText?: string;
  title?: string;
  description?: string;
  tags?: string[];
}

export interface LinkDamAssetResult {
  media: Media;
  urls: {
    original: string;
    thumbnail: string;
    responsive: Record<string, string>;
  };
}

const RESPONSIVE_WIDTHS: ReadonlyArray<{ width: number; suffix: string }> = [
  { width: 320, suffix: '_sm' },
  { width: 640, suffix: '_md' },
  { width: 1024, suffix: '_lg' },
  { width: 1600, suffix: '_xl' },
];

const THUMBNAIL_WIDTH = 300;

export type DamDeliveryMode = 'public' | 'proxy';

export class LinkDamAssetUseCase {
  constructor(
    private readonly damIntegrationService: DamIntegrationService,
    private readonly mediaRepository: MediaRepository,
    private readonly deliveryMode: DamDeliveryMode = 'public',
  ) {}

  async execute(command: LinkDamAssetCommand): Promise<LinkDamAssetResult> {
    if (!this.damIntegrationService.isConfigured()) {
      throw new DamIntegrationNotConfiguredError();
    }

    const asset = await this.damIntegrationService.getAsset(command.assetId);

    if (!asset.mimeType.startsWith('image/') || asset.mimeType === 'image/svg+xml') {
      throw new InvalidDamAssetError(`DAM asset is not a linkable image: ${asset.mimeType}`);
    }

    if (asset.publicationStatus !== 'published') {
      throw new DamAssetNotPublishedError(command.assetId);
    }
    if (this.deliveryMode === 'public' && !asset.publicImageUrl) {
      throw new DamAssetNotPublishedError(command.assetId);
    }

    const baseImageUrl = this.deliveryMode === 'proxy' ? `/media/dam/${asset.id}/image` : asset.publicImageUrl!;

    const mediaId = generateUUID();
    const responsive: Record<string, string> = {};
    const processedFiles = [];

    for (const { width, suffix } of RESPONSIVE_WIDTHS) {
      const url = this.variantUrl(baseImageUrl, width);
      responsive[suffix] = url;
      processedFiles.push({ url, format: 'webp', width, size: 0 });
    }

    const thumbnailUrl = this.variantUrl(baseImageUrl, THUMBNAIL_WIDTH);

    const media = Media.create({
      mediaId,
      originalName: asset.filename,
      mimeType: asset.mimeType,
      size: asset.sizeBytes,
      originalUrl: baseImageUrl,
      processedFiles,
      thumbnailUrl,
      altText: command.altText,
      title: command.title || asset.title,
      description: command.description,
      tags: command.tags,
      metadata: {
        source: 'dam',
        damDeliveryMode: this.deliveryMode,
        damAssetId: asset.id,
        damChecksumSha256: asset.sha256,
        linkedAt: new Date().toISOString(),
      },
    });

    await this.mediaRepository.save(media);

    return {
      media,
      urls: { original: baseImageUrl, thumbnail: thumbnailUrl, responsive },
    };
  }

  private variantUrl(publicImageUrl: string, width: number): string {
    const separator = publicImageUrl.includes('?') ? '&' : '?';
    return `${publicImageUrl}${separator}width=${width}&format=webp`;
  }
}
