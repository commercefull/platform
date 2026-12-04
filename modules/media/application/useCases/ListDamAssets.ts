/**
 * List assets available from the configured DAM Platform instance.
 */

import type { DamAsset, DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';

export class ListDamAssetsUseCase {
  constructor(private readonly damIntegrationService: DamIntegrationService) {}

  async execute(limit = 50): Promise<DamAsset[]> {
    if (!this.damIntegrationService.isConfigured()) {
      throw new DamIntegrationNotConfiguredError();
    }

    const boundedLimit = Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
    return this.damIntegrationService.listAssets(boundedLimit);
  }
}
