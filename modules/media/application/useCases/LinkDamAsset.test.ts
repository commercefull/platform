import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamAssetNotPublishedError, DamIntegrationNotConfiguredError, InvalidDamAssetError } from '../../domain/errors/MediaErrors';
import { LinkDamAssetUseCase } from './LinkDamAsset';
import { createMediaRepository } from '../../tests/testUtils';

const ASSET_ID = '123e4567-e89b-42d3-a456-426614174000';
const PUBLIC_URL = `https://dam.example.com/public/assets/${ASSET_ID}/image`;

function createDamService(overrides: Partial<jest.Mocked<DamIntegrationService>> = {}): jest.Mocked<DamIntegrationService> {
  return {
    isConfigured: jest.fn(() => true),
    listAssets: jest.fn().mockResolvedValue([]),
    getAsset: jest.fn().mockResolvedValue({
      id: ASSET_ID,
      title: 'Hero image',
      filename: 'hero.png',
      mimeType: 'image/png',
      assetType: 'image',
      sizeBytes: 1024,
      sha256: 'abc123',
      processingStatus: 'completed',
      publicationStatus: 'published',
      publicImageUrl: PUBLIC_URL,
    }),
    downloadAsset: jest.fn(),
    downloadAssetPreview: jest.fn(),
    fetchPublicImage: jest.fn(),
    ...overrides,
  };
}

describe('LinkDamAssetUseCase', () => {
  it('should create media referencing DAM-hosted URLs when the asset is published', async () => {
    const service = createDamService();
    const repository = createMediaRepository();

    const result = await new LinkDamAssetUseCase(service, repository).execute({ assetId: ASSET_ID, altText: 'Hero' });

    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(result.media.originalUrl).toBe(PUBLIC_URL);
    expect(result.media.thumbnailUrl).toBe(`${PUBLIC_URL}?width=300&format=webp`);
    expect(result.urls.responsive._sm).toBe(`${PUBLIC_URL}?width=320&format=webp`);
    expect(result.urls.responsive._xl).toBe(`${PUBLIC_URL}?width=1600&format=webp`);
    expect(result.media.processedFiles).toHaveLength(4);
    expect(result.media.metadata.source).toBe('dam');
    expect(result.media.metadata.damAssetId).toBe(ASSET_ID);
    expect(result.media.title).toBe('Hero image');
  });

  it('should reference platform proxy URLs when delivery mode is proxy', async () => {
    const service = createDamService();
    const repository = createMediaRepository();

    const result = await new LinkDamAssetUseCase(service, repository, 'proxy').execute({ assetId: ASSET_ID });

    expect(result.media.originalUrl).toBe(`/media/dam/${ASSET_ID}/image`);
    expect(result.media.thumbnailUrl).toBe(`/media/dam/${ASSET_ID}/image?width=300&format=webp`);
    expect(result.urls.responsive._sm).toBe(`/media/dam/${ASSET_ID}/image?width=320&format=webp`);
    expect(result.media.metadata.damDeliveryMode).toBe('proxy');
  });

  it('should link in proxy mode even when the asset metadata carries no public URL', async () => {
    const service = createDamService();
    service.getAsset.mockResolvedValue({
      id: ASSET_ID,
      title: '',
      filename: 'hero.png',
      mimeType: 'image/png',
      assetType: 'image',
      sizeBytes: 1024,
      sha256: 'abc123',
      processingStatus: 'completed',
      publicationStatus: 'published',
    });

    const result = await new LinkDamAssetUseCase(service, createMediaRepository(), 'proxy').execute({ assetId: ASSET_ID });
    expect(result.media.originalUrl).toBe(`/media/dam/${ASSET_ID}/image`);
  });

  it('should not download any asset bytes when linking', async () => {
    const service = createDamService();
    await new LinkDamAssetUseCase(service, createMediaRepository()).execute({ assetId: ASSET_ID });

    expect(service.downloadAsset).not.toHaveBeenCalled();
    expect(service.downloadAssetPreview).not.toHaveBeenCalled();
  });

  it('should reject when integration is not configured', async () => {
    const service = createDamService({ isConfigured: jest.fn(() => false) });

    await expect(new LinkDamAssetUseCase(service, createMediaRepository()).execute({ assetId: ASSET_ID })).rejects.toThrow(
      DamIntegrationNotConfiguredError,
    );
  });

  it('should reject when the asset is not published', async () => {
    const service = createDamService();
    service.getAsset.mockResolvedValue({
      id: ASSET_ID,
      title: '',
      filename: 'hero.png',
      mimeType: 'image/png',
      assetType: 'image',
      sizeBytes: 1024,
      sha256: 'abc123',
      processingStatus: 'completed',
      publicationStatus: 'private',
    });

    await expect(new LinkDamAssetUseCase(service, createMediaRepository()).execute({ assetId: ASSET_ID })).rejects.toThrow(
      DamAssetNotPublishedError,
    );
  });

  it('should reject non-image assets', async () => {
    const service = createDamService();
    service.getAsset.mockResolvedValue({
      id: ASSET_ID,
      title: '',
      filename: 'spec.pdf',
      mimeType: 'application/pdf',
      assetType: 'document',
      sizeBytes: 1024,
      sha256: 'abc123',
      processingStatus: 'completed',
      publicationStatus: 'published',
      publicImageUrl: PUBLIC_URL,
    });

    await expect(new LinkDamAssetUseCase(service, createMediaRepository()).execute({ assetId: ASSET_ID })).rejects.toThrow(
      InvalidDamAssetError,
    );
  });

  it('should reject SVG assets even when published', async () => {
    const service = createDamService();
    service.getAsset.mockResolvedValue({
      id: ASSET_ID,
      title: '',
      filename: 'logo.svg',
      mimeType: 'image/svg+xml',
      assetType: 'image',
      sizeBytes: 1024,
      sha256: 'abc123',
      processingStatus: 'completed',
      publicationStatus: 'published',
      publicImageUrl: PUBLIC_URL,
    });

    await expect(new LinkDamAssetUseCase(service, createMediaRepository()).execute({ assetId: ASSET_ID })).rejects.toThrow(
      InvalidDamAssetError,
    );
  });
});
