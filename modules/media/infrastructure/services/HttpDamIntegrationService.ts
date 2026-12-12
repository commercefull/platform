/**
 * HTTP client for DAM Platform's bearer-token integration API.
 * Credentials are read only on the server and are never exposed to browsers.
 */

import type {
  DamAsset,
  DamAssetPreview,
  DamIntegrationService,
  DamImageTransform,
  DamPublicImage,
  DownloadedDamAsset,
} from '../../domain/services/DamIntegrationService';
import {
  DamAssetNotFoundError,
  DamIntegrationError,
  DamIntegrationNotConfiguredError,
  InvalidDamAssetError,
} from '../../domain/errors/MediaErrors';

const MAX_DAM_DOWNLOAD_SIZE = 10 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 10_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type FetchLike = typeof fetch;

interface DamAssetPayload {
  id?: unknown;
  title?: unknown;
  filename?: unknown;
  mime_type?: unknown;
  asset_type?: unknown;
  size_bytes?: unknown;
  sha256?: unknown;
  processing_status?: unknown;
  publication_status?: unknown;
  public_image_url?: unknown;
}

export class HttpDamIntegrationService implements DamIntegrationService {
  private readonly baseUrl?: string;
  private readonly token?: string;

  constructor(
    baseUrl = process.env.DAM_BASE_URL,
    token = process.env.DAM_API_TOKEN,
    private readonly fetchImpl: FetchLike = fetch,
  ) {
    if (baseUrl && token && this.isValidBaseUrl(baseUrl)) {
      this.baseUrl = baseUrl.replace(/\/+$/, '');
      this.token = token;
    }
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.token);
  }

  async listAssets(limit: number): Promise<DamAsset[]> {
    const response = await this.request(`/api/v1/assets?limit=${encodeURIComponent(String(limit))}`);
    let payload: { assets?: DamAssetPayload[] };

    try {
      payload = (await response.json()) as { assets?: DamAssetPayload[] };
    } catch {
      throw new DamIntegrationError('asset list response was not valid JSON');
    }

    if (!Array.isArray(payload.assets)) {
      throw new DamIntegrationError('asset list response did not contain an assets array');
    }

    return payload.assets.map(asset => this.mapAsset(asset));
  }

  async getAsset(assetId: string): Promise<DamAsset> {
    if (!UUID_PATTERN.test(assetId)) {
      throw new InvalidDamAssetError('asset id must be a UUID');
    }

    const response = await this.request(`/api/v1/assets/${encodeURIComponent(assetId)}`);
    let payload: { asset?: DamAssetPayload };

    try {
      payload = (await response.json()) as { asset?: DamAssetPayload };
    } catch {
      throw new DamIntegrationError('asset response was not valid JSON');
    }

    if (!payload.asset) {
      throw new DamIntegrationError('asset response did not contain an asset');
    }

    return this.mapAsset(payload.asset);
  }

  async downloadAsset(assetId: string): Promise<DownloadedDamAsset> {
    if (!UUID_PATTERN.test(assetId)) {
      throw new InvalidDamAssetError('asset id must be a UUID');
    }

    const response = await this.request(`/api/v1/assets/${encodeURIComponent(assetId)}/download`);
    const contentLength = Number(response.headers.get('content-length') || 0);

    if (contentLength > MAX_DAM_DOWNLOAD_SIZE) {
      throw new DamIntegrationError('asset exceeds the 10 MB import limit');
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_DAM_DOWNLOAD_SIZE) {
      throw new DamIntegrationError('asset exceeds the 10 MB import limit');
    }

    const mimeType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
    const sha256 = response.headers.get('x-checksum-sha256')?.trim().toLowerCase() || undefined;

    return {
      assetId,
      buffer,
      filename: this.extractFilename(response.headers.get('content-disposition'), assetId, mimeType),
      mimeType,
      sha256,
    };
  }

  /**
   * Fetch a rendition from the DAM's unauthenticated public delivery endpoint.
   * No bearer token is attached: publication gating is enforced by the DAM itself,
   * so unpublished or missing assets surface as DamAssetNotFoundError.
   */
  async fetchPublicImage(assetId: string, transform: DamImageTransform): Promise<DamPublicImage> {
    if (!UUID_PATTERN.test(assetId)) {
      throw new InvalidDamAssetError('asset id must be a UUID');
    }
    if (!this.baseUrl) {
      throw new DamIntegrationNotConfiguredError();
    }

    let response: Response;
    try {
      response = await this.fetchImpl(
        `${this.baseUrl}/public/assets/${encodeURIComponent(assetId)}/image${this.transformQuery(transform)}`,
        {
          headers: { accept: 'image/*', 'user-agent': 'Commercefull-DAMProxy/1.0' },
          redirect: 'error',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        },
      );
    } catch (error) {
      throw new DamIntegrationError(error instanceof Error ? error.message : 'network request failed');
    }

    if (response.status === 404) {
      throw new DamAssetNotFoundError(assetId);
    }
    if (!response.ok) {
      throw new DamIntegrationError(`DAM returned HTTP ${response.status}`);
    }

    const mimeType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    if (!mimeType.startsWith('image/')) {
      throw new DamIntegrationError('DAM did not return an image');
    }

    return {
      buffer: await this.readLimitedBody(response, 'DAM image exceeds the 10 MB proxy limit'),
      mimeType,
      etag: response.headers.get('etag') || undefined,
    };
  }

  private transformQuery(transform: DamImageTransform): string {
    const params = new URLSearchParams();
    const clamp = (value: number, min: number, max: number) => String(Math.min(Math.max(Math.trunc(value), min), max));

    if (transform.width) params.set('width', clamp(transform.width, 16, 4096));
    if (transform.height) params.set('height', clamp(transform.height, 16, 4096));
    if (transform.format) params.set('format', transform.format);
    if (transform.fit) params.set('fit', transform.fit);
    if (transform.quality) params.set('quality', clamp(transform.quality, 1, 100));

    const query = params.toString();
    return query ? `?${query}` : '';
  }

  private async readLimitedBody(response: Response, limitMessage: string): Promise<Buffer> {
    if (Number(response.headers.get('content-length') || 0) > MAX_DAM_DOWNLOAD_SIZE) {
      throw new DamIntegrationError(limitMessage);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_DAM_DOWNLOAD_SIZE) {
      throw new DamIntegrationError(limitMessage);
    }

    return buffer;
  }

  async downloadAssetPreview(assetId: string): Promise<DamAssetPreview> {
    if (!UUID_PATTERN.test(assetId)) {
      throw new InvalidDamAssetError('asset id must be a UUID');
    }

    const response = await this.request(`/api/v1/assets/${encodeURIComponent(assetId)}/image?preset=thumbnail`);
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 2 * 1024 * 1024) {
      throw new DamIntegrationError('asset preview exceeds the 2 MB limit');
    }

    const mimeType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || '';
    if (!mimeType.startsWith('image/')) {
      throw new DamIntegrationError('DAM did not return an image preview');
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 2 * 1024 * 1024) {
      throw new DamIntegrationError('asset preview exceeds the 2 MB limit');
    }

    return { buffer, mimeType };
  }

  private async request(path: string): Promise<Response> {
    if (!this.baseUrl || !this.token) {
      throw new DamIntegrationNotConfiguredError();
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${this.token}`,
          'user-agent': 'Commercefull-DAMIntegration/1.0',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new DamIntegrationError(error instanceof Error ? error.message : 'network request failed');
    }

    if (!response.ok) {
      throw new DamIntegrationError(`DAM returned HTTP ${response.status}`);
    }

    return response;
  }

  private mapAsset(asset: DamAssetPayload): DamAsset {
    if (typeof asset.id !== 'string' || !UUID_PATTERN.test(asset.id)) {
      throw new DamIntegrationError('asset list contained an asset without a valid UUID');
    }

    return {
      id: asset.id,
      title: typeof asset.title === 'string' ? asset.title : '',
      filename: typeof asset.filename === 'string' ? asset.filename : 'asset',
      mimeType: typeof asset.mime_type === 'string' ? asset.mime_type : 'application/octet-stream',
      assetType: typeof asset.asset_type === 'string' ? asset.asset_type : 'unknown',
      sizeBytes: typeof asset.size_bytes === 'number' ? asset.size_bytes : 0,
      sha256: typeof asset.sha256 === 'string' ? asset.sha256 : '',
      processingStatus: typeof asset.processing_status === 'string' ? asset.processing_status : 'unknown',
      publicationStatus: typeof asset.publication_status === 'string' ? asset.publication_status : undefined,
      publicImageUrl: typeof asset.public_image_url === 'string' ? asset.public_image_url : undefined,
    };
  }

  private extractFilename(contentDisposition: string | null, assetId: string, mimeType: string): string {
    const encodedMatch = contentDisposition?.match(/filename\*=UTF-8''([^;]+)/i);
    if (encodedMatch) {
      return decodeURIComponent(encodedMatch[1].replace(/"/g, ''));
    }

    const plainMatch = contentDisposition?.match(/filename="?([^";]+)"?/i);
    if (plainMatch) {
      return plainMatch[1];
    }

    const extension = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'bin';
    return `dam-${assetId}.${extension}`;
  }

  private isValidBaseUrl(value: string): boolean {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:') return true;
      return url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    } catch {
      return false;
    }
  }
}
