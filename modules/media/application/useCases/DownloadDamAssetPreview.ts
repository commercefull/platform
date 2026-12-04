/**
 * Download a thumbnail preview for an asset in the configured DAM instance.
 */

import type { DamAssetPreview, DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';

export class DownloadDamAssetPreviewUseCase {
  constructor(private readonly damIntegrationService: DamIntegrationService) {}

  async execute(assetId: string): Promise<DamAssetPreview> {
    if (!this.damIntegrationService.isConfigured()) {
      throw new DamIntegrationNotConfiguredError();
    }

    return this.damIntegrationService.downloadAssetPreview(assetId);
  }
}
