import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';
import { ProxyDamImageUseCase } from './ProxyDamImage';

const ASSET_ID = '123e4567-e89b-42d3-a456-426614174000';

function createDamService(configured = true): jest.Mocked<DamIntegrationService> {
  return {
    isConfigured: jest.fn(() => configured),
    listAssets: jest.fn(),
    getAsset: jest.fn(),
    downloadAsset: jest.fn(),
    downloadAssetPreview: jest.fn(),
    fetchPublicImage: jest.fn().mockResolvedValue({ buffer: Buffer.from('img'), mimeType: 'image/webp', etag: '"abc"' }),
  };
}

describe('ProxyDamImageUseCase', () => {
  it('should forward whitelisted transformation parameters when they are valid', async () => {
    const service = createDamService();
    const result = await new ProxyDamImageUseCase(service).execute(ASSET_ID, { width: '640', format: 'webp', fit: 'cover', quality: '80' });

    expect(service.fetchPublicImage).toHaveBeenCalledWith(ASSET_ID, { width: 640, format: 'webp', fit: 'cover', quality: 80 });
    expect(result.mimeType).toBe('image/webp');
  });

  it('should drop invalid or out-of-range parameters when forwarding', async () => {
    const service = createDamService();
    await new ProxyDamImageUseCase(service).execute(ASSET_ID, {
      width: '99999',
      height: '-5',
      format: 'tiff',
      fit: 'stretch',
      quality: '9000',
      evil: 'inside',
    });

    expect(service.fetchPublicImage).toHaveBeenCalledWith(ASSET_ID, {});
  });

  it('should pass no transform when the query is empty', async () => {
    const service = createDamService();
    await new ProxyDamImageUseCase(service).execute(ASSET_ID, {});

    expect(service.fetchPublicImage).toHaveBeenCalledWith(ASSET_ID, {});
  });

  it('should reject when integration is not configured', async () => {
    await expect(new ProxyDamImageUseCase(createDamService(false)).execute(ASSET_ID, {})).rejects.toThrow(DamIntegrationNotConfiguredError);
  });
});
