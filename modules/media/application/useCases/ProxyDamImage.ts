/**
 * Deliver a DAM-hosted image through the platform (proxy delivery mode).
 * The DAM enforces publication gating itself on its public endpoint, so this
 * use case only validates and whitelists transformation parameters before
 * forwarding. Bytes are never persisted — delivery is a streamed pass-through
 * with caching headers set by the caller.
 */

import type { DamImageTransform, DamIntegrationService, DamPublicImage } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';

const FORMATS = new Set(['webp', 'jpeg', 'png']);
const FITS = new Set(['inside', 'cover', 'contain']);

export class ProxyDamImageUseCase {
  constructor(private readonly damIntegrationService: DamIntegrationService) {}

  async execute(assetId: string, query: Record<string, unknown>): Promise<DamPublicImage> {
    if (!this.damIntegrationService.isConfigured()) {
      throw new DamIntegrationNotConfiguredError();
    }

    const transform: DamImageTransform = {};

    const width = this.parseDimension(query.width);
    if (width) transform.width = width;
    const height = this.parseDimension(query.height);
    if (height) transform.height = height;

    if (typeof query.format === 'string' && FORMATS.has(query.format)) {
      transform.format = query.format as DamImageTransform['format'];
    }
    if (typeof query.fit === 'string' && FITS.has(query.fit)) {
      transform.fit = query.fit as DamImageTransform['fit'];
    }
    if (query.quality !== undefined) {
      const quality = Number(query.quality);
      if (Number.isInteger(quality) && quality >= 1 && quality <= 100) {
        transform.quality = quality;
      }
    }

    return this.damIntegrationService.fetchPublicImage(assetId, transform);
  }

  private parseDimension(value: unknown): number | undefined {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 16 || parsed > 4096) {
      return undefined;
    }
    return parsed;
  }
}
