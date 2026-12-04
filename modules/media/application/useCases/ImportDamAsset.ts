/**
 * Import a DAM asset into the platform media pipeline.
 * The original asset is downloaded server-side, checksum-verified when the DAM
 * supplies a digest, then processed like any other platform image.
 */

import { createHash } from 'crypto';
import type { ProcessImageResult, ProcessImageUseCase } from './ProcessImage';
import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError, DamAssetChecksumMismatchError, InvalidDamAssetError } from '../../domain/errors/MediaErrors';

export interface ImportDamAssetCommand {
  assetId: string;
  altText?: string;
  title?: string;
  description?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

export class ImportDamAssetUseCase {
  constructor(
    private readonly damIntegrationService: DamIntegrationService,
    private readonly processImageUseCase: ProcessImageUseCase,
  ) {}

  async execute(command: ImportDamAssetCommand): Promise<ProcessImageResult> {
    if (!this.damIntegrationService.isConfigured()) {
      throw new DamIntegrationNotConfiguredError();
    }

    const downloaded = await this.damIntegrationService.downloadAsset(command.assetId);

    if (!ALLOWED_IMAGE_TYPES.has(downloaded.mimeType)) {
      throw new InvalidDamAssetError(`DAM asset is not an importable image: ${downloaded.mimeType}`);
    }

    if (downloaded.sha256) {
      const actual = createHash('sha256').update(downloaded.buffer).digest('hex');
      if (actual !== downloaded.sha256.toLowerCase()) {
        throw new DamAssetChecksumMismatchError(command.assetId);
      }
    }

    return this.processImageUseCase.execute({
      file: {
        buffer: downloaded.buffer,
        originalname: downloaded.filename,
        mimetype: downloaded.mimeType,
        size: downloaded.buffer.length,
      },
      altText: command.altText,
      title: command.title,
      description: command.description,
      tags: command.tags,
      metadata: {
        ...command.metadata,
        damAssetId: command.assetId,
        damChecksumSha256: downloaded.sha256,
        importedFrom: 'dam-platform',
        importedAt: new Date().toISOString(),
      },
    });
  }
}
