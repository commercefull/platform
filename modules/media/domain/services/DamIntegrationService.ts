/**
 * Port for the external DAM Platform integration.
 * Implementations keep DAM credentials server-side and expose only governed assets.
 */

export interface DamAsset {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  assetType: string;
  sizeBytes: number;
  sha256: string;
  processingStatus: string;
  publicationStatus?: string;
  publicImageUrl?: string;
}

export interface DownloadedDamAsset {
  assetId: string;
  buffer: Buffer;
  filename: string;
  mimeType: string;
  sha256?: string;
}

export interface DamAssetPreview {
  buffer: Buffer;
  mimeType: string;
}

export interface DamPublicImage {
  buffer: Buffer;
  mimeType: string;
  etag?: string;
}

/** Transformation parameters forwarded to the DAM public delivery endpoint. */
export interface DamImageTransform {
  width?: number;
  height?: number;
  format?: 'webp' | 'jpeg' | 'png';
  fit?: 'inside' | 'cover' | 'contain';
  quality?: number;
}

export interface DamIntegrationService {
  isConfigured(): boolean;
  listAssets(limit: number): Promise<DamAsset[]>;
  getAsset(assetId: string): Promise<DamAsset>;
  downloadAsset(assetId: string): Promise<DownloadedDamAsset>;
  downloadAssetPreview(assetId: string): Promise<DamAssetPreview>;
  fetchPublicImage(assetId: string, transform: DamImageTransform): Promise<DamPublicImage>;
}
