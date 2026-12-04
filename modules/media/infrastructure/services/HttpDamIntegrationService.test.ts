import { HttpDamIntegrationService } from './HttpDamIntegrationService';
import { DamIntegrationError, DamIntegrationNotConfiguredError, InvalidDamAssetError } from '../../domain/errors/MediaErrors';

const assetId = '123e4567-e89b-42d3-a456-426614174000';

function response(options: { status?: number; json?: unknown; body?: ArrayBuffer; headers?: Record<string, string> }): Response {
  const status = options.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => options.headers?.[name.toLowerCase()] ?? null },
    json: () => Promise.resolve(options.json),
    arrayBuffer: () => Promise.resolve(options.body ?? new ArrayBuffer(0)),
  } as unknown as Response;
}

afterEach(() => jest.restoreAllMocks());

describe('HttpDamIntegrationService', () => {
  it('should report unconfigured when credentials are missing', () => {
    expect(new HttpDamIntegrationService(undefined, undefined).isConfigured()).toBe(false);
    expect(new HttpDamIntegrationService('not-a-url', 'token').isConfigured()).toBe(false);
    expect(new HttpDamIntegrationService('http://dam.example.com', 'token').isConfigured()).toBe(false);
    expect(new HttpDamIntegrationService('http://localhost:8080', 'token').isConfigured()).toBe(true);
  });

  it('should reject requests when unconfigured', async () => {
    await expect(new HttpDamIntegrationService(undefined, undefined).listAssets(10)).rejects.toThrow(DamIntegrationNotConfiguredError);
  });

  it('should list and map DAM assets using a server-side bearer token', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      response({
        json: {
          assets: [
            {
              id: assetId,
              title: 'Hero',
              filename: 'hero.jpg',
              mime_type: 'image/jpeg',
              asset_type: 'image',
              size_bytes: 123,
              sha256: 'abc',
              processing_status: 'completed',
            },
          ],
        },
      }),
    );
    const service = new HttpDamIntegrationService('https://dam.example.com/', 'secret', fetchImpl);

    const assets = await service.listAssets(10);

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://dam.example.com/api/v1/assets?limit=10',
      expect.objectContaining({ headers: expect.objectContaining({ authorization: 'Bearer secret' }) }),
    );
    expect(assets[0]).toEqual(expect.objectContaining({ id: assetId, mimeType: 'image/jpeg', processingStatus: 'completed' }));
  });

  it('should download an asset with checksum and filename metadata', async () => {
    const body = new TextEncoder().encode('image').buffer;
    const fetchImpl = jest.fn().mockResolvedValue(
      response({
        body,
        headers: {
          'content-type': 'image/jpeg',
          'content-length': '5',
          'x-checksum-sha256': 'abc',
          'content-disposition': 'attachment; filename="hero.jpg"',
        },
      }),
    );

    const result = await new HttpDamIntegrationService('https://dam.example.com', 'secret', fetchImpl).downloadAsset(assetId);

    expect(result).toEqual(expect.objectContaining({ filename: 'hero.jpg', mimeType: 'image/jpeg', sha256: 'abc' }));
    expect(result.buffer.length).toBe(5);
  });

  it('should reject invalid asset identifiers before making a request', async () => {
    const fetchImpl = jest.fn();
    await expect(new HttpDamIntegrationService('https://dam.example.com', 'secret', fetchImpl).downloadAsset('../bad')).rejects.toThrow(
      InvalidDamAssetError,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('should wrap non-success DAM responses', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response({ status: 503 }));
    await expect(new HttpDamIntegrationService('https://dam.example.com', 'secret', fetchImpl).listAssets(10)).rejects.toThrow(
      DamIntegrationError,
    );
  });
});
