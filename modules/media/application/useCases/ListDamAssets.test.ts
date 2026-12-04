import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';
import { ListDamAssetsUseCase } from './ListDamAssets';

function createDamService(configured = true): jest.Mocked<DamIntegrationService> {
  return {
    isConfigured: jest.fn(() => configured),
    listAssets: jest.fn().mockResolvedValue([]),
    getAsset: jest.fn(),
    downloadAsset: jest.fn(),
    downloadAssetPreview: jest.fn(),
    fetchPublicImage: jest.fn(),
  };
}

describe('ListDamAssetsUseCase', () => {
  it('should list DAM assets when integration is configured', async () => {
    const service = createDamService();
    const result = await new ListDamAssetsUseCase(service).execute(25);

    expect(service.listAssets).toHaveBeenCalledWith(25);
    expect(result).toEqual([]);
  });

  it('should bound the requested limit when it is outside the supported range', async () => {
    const service = createDamService();

    await new ListDamAssetsUseCase(service).execute(500);
    expect(service.listAssets).toHaveBeenCalledWith(100);

    await new ListDamAssetsUseCase(service).execute(0);
    expect(service.listAssets).toHaveBeenCalledWith(1);
  });

  it('should reject when integration is not configured', async () => {
    await expect(new ListDamAssetsUseCase(createDamService(false)).execute()).rejects.toThrow(DamIntegrationNotConfiguredError);
  });
});
