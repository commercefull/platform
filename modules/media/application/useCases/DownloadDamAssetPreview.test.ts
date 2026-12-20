import { DownloadDamAssetPreviewUseCase } from './DownloadDamAssetPreview';
import type { DamIntegrationService } from '../../domain/services/DamIntegrationService';
import { DamIntegrationNotConfiguredError } from '../../domain/errors/MediaErrors';

const damService = (configured: boolean): jest.Mocked<DamIntegrationService> =>
  ({
    isConfigured: jest.fn().mockReturnValue(configured),
    downloadAssetPreview: jest.fn(),
  }) as unknown as jest.Mocked<DamIntegrationService>;

describe('DownloadDamAssetPreviewUseCase', () => {
  it('should download the asset preview when the DAM integration is configured', async () => {
    const service = damService(true);
    const preview = { buffer: Buffer.from('img'), mimeType: 'image/jpeg' };
    service.downloadAssetPreview.mockResolvedValue(preview);

    const result = await new DownloadDamAssetPreviewUseCase(service).execute('asset-1');

    expect(result).toBe(preview);
    expect(service.downloadAssetPreview).toHaveBeenCalledWith('asset-1');
  });

  it('should throw when the DAM integration is not configured', async () => {
    const service = damService(false);

    await expect(new DownloadDamAssetPreviewUseCase(service).execute('asset-1')).rejects.toThrow(DamIntegrationNotConfiguredError);
    expect(service.downloadAssetPreview).not.toHaveBeenCalled();
  });
});
