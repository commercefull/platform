import { createHash } from 'crypto';
import '../../tests/testUtils';
import { createProcessImageUseCase } from '../../tests/testUtils';
import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamAssetChecksumMismatchError, DamIntegrationNotConfiguredError, InvalidDamAssetError } from '../../domain/errors/MediaErrors';
import { ImportDamAssetUseCase } from './ImportDamAsset';

const assetId = '123e4567-e89b-42d3-a456-426614174000';

function createDamService(
  downloaded?: Partial<Awaited<ReturnType<DamIntegrationService['downloadAsset']>>>,
  configured = true,
): jest.Mocked<DamIntegrationService> {
  const body = Buffer.from('image-bytes');
  return {
    isConfigured: jest.fn(() => configured),
    listAssets: jest.fn(),
    getAsset: jest.fn(),
    downloadAsset: jest.fn().mockResolvedValue({
      assetId,
      buffer: body,
      filename: 'hero.jpg',
      mimeType: 'image/jpeg',
      sha256: createHash('sha256').update(body).digest('hex'),
      ...downloaded,
    }),
    downloadAssetPreview: jest.fn(),
    fetchPublicImage: jest.fn(),
  };
}

describe('ImportDamAssetUseCase', () => {
  it('should checksum-verify and process a DAM image when import succeeds', async () => {
    const damService = createDamService();
    const processImageUseCase = createProcessImageUseCase();

    const result = await new ImportDamAssetUseCase(damService, processImageUseCase).execute({
      assetId,
      title: 'Hero image',
      metadata: { productId: 'product-1' },
    });

    expect(damService.downloadAsset).toHaveBeenCalledWith(assetId);
    expect(processImageUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        file: expect.objectContaining({ originalname: 'hero.jpg', mimetype: 'image/jpeg', size: 11 }),
        title: 'Hero image',
        metadata: expect.objectContaining({ productId: 'product-1', damAssetId: assetId, importedFrom: 'dam-platform' }),
      }),
    );
    expect(result.urls.original).toContain('cdn.example.com');
  });

  it('should reject when the DAM checksum does not match the downloaded bytes', async () => {
    const damService = createDamService({ sha256: '0'.repeat(64) });

    await expect(new ImportDamAssetUseCase(damService, createProcessImageUseCase()).execute({ assetId })).rejects.toThrow(
      DamAssetChecksumMismatchError,
    );
  });

  it('should reject non-image DAM assets', async () => {
    const damService = createDamService({ mimeType: 'video/mp4' });

    await expect(new ImportDamAssetUseCase(damService, createProcessImageUseCase()).execute({ assetId })).rejects.toThrow(
      InvalidDamAssetError,
    );
  });

  it('should reject when integration is not configured', async () => {
    await expect(new ImportDamAssetUseCase(createDamService({}, false), createProcessImageUseCase()).execute({ assetId })).rejects.toThrow(
      DamIntegrationNotConfiguredError,
    );
  });
});
