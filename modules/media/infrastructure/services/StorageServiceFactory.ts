/**
 * Storage Service Factory
 * Creates appropriate storage service based on environment configuration
 */

import { StorageService } from '../../domain/services/StorageService';
import { LocalStorageService } from './LocalStorageService';
import { S3StorageService } from './S3StorageService';
import { logger } from '../../../../libs/logger';

export class StorageServiceFactory {
  static create(): StorageService {
    const storageType = process.env.STORAGE_TYPE || 'local';
    const isProduction = process.env.NODE_ENV === 'production';

    switch (storageType) {
      case 's3':
        if (!isProduction && !process.env.AWS_S3_BUCKET) {
          logger.warn('AWS S3 configuration not found, falling back to local storage');
          return this.createLocalStorage();
        }

        return new S3StorageService(
          process.env.AWS_S3_BUCKET!,
          process.env.AWS_REGION || 'us-east-1',
          process.env.AWS_ACCESS_KEY_ID,
          process.env.AWS_SECRET_ACCESS_KEY,
        );

      case 'local':
      default:
        return this.createLocalStorage();
    }
  }

  private static createLocalStorage(): LocalStorageService {
    const baseDir = process.env.STORAGE_LOCAL_DIR || './public/uploads';
    // MEDIA_BASE_URL (e.g. https://media.example.com) puts uploads on a
    // dedicated cookieless origin (A-17); STORAGE_LOCAL_URL remains as the
    // legacy override.
    const baseUrl = process.env.MEDIA_BASE_URL || process.env.STORAGE_LOCAL_URL || 'http://localhost:3000/uploads';

    if (process.env.NODE_ENV === 'production' && !process.env.MEDIA_BASE_URL) {
      logger.warn(
        'MEDIA_BASE_URL is not set — uploads will be served from the app origin (sandboxed, but a dedicated media origin is recommended)',
      );
    }

    return new LocalStorageService(baseDir, baseUrl);
  }
}
