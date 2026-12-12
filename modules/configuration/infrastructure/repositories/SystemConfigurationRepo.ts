/**
 * System Configuration Repository Implementation
 * PostgreSQL implementation for system configuration persistence
 */

import { query, queryOne } from '../../../../libs/db';
import { SystemConfiguration as DbSystemConfiguration } from '../../../../libs/db/types';
import { SystemConfigurationRepository as ISystemConfigurationRepository } from '../../domain/repositories/SystemConfigurationRepository';
import { SystemConfiguration } from '../../domain/entities/SystemConfiguration';
import { SystemMode } from '../../domain/entities/SystemConfiguration';

export class SystemConfigurationRepo implements ISystemConfigurationRepository {
  async findById(configId: string): Promise<SystemConfiguration | null> {
    const row = await queryOne<DbSystemConfiguration>(
      'SELECT "configId", "createdAt", "updatedAt", "systemMode", "isActive", "features", "organizationSettings", "platformSettings", "securitySettings", "notificationSettings", "integrationSettings", "metadata" FROM "systemConfiguration" WHERE "configId" = $1',
      [configId],
    );
    return row ? this.mapToSystemConfiguration(row) : null;
  }

  async findActive(): Promise<SystemConfiguration | null> {
    const row = await queryOne<DbSystemConfiguration>(
      'SELECT "configId", "createdAt", "updatedAt", "systemMode", "isActive", "features", "organizationSettings", "platformSettings", "securitySettings", "notificationSettings", "integrationSettings", "metadata" FROM "systemConfiguration" WHERE "isActive" = true ORDER BY "createdAt" DESC LIMIT 1',
      [],
    );
    return row ? this.mapToSystemConfiguration(row) : null;
  }

  async findAll(): Promise<SystemConfiguration[]> {
    const rows = await query<DbSystemConfiguration[]>(
      'SELECT "configId", "createdAt", "updatedAt", "systemMode", "isActive", "features", "organizationSettings", "platformSettings", "securitySettings", "notificationSettings", "integrationSettings", "metadata" FROM "systemConfiguration" ORDER BY "createdAt" DESC',
      [],
    );
    return (rows || []).map(row => this.mapToSystemConfiguration(row));
  }

  async save(config: SystemConfiguration): Promise<SystemConfiguration> {
    const now = new Date().toISOString();

    const existing = await queryOne<{ configId: string }>('SELECT "configId" FROM "systemConfiguration" WHERE "configId" = $1', [
      config.configId,
    ]);

    if (existing) {
      await query(
        `UPDATE "systemConfiguration" SET
          "systemMode" = $1, features = $2, "organizationSettings" = $3,
          "platformSettings" = $4, "securitySettings" = $5, "notificationSettings" = $6,
          "integrationSettings" = $7, metadata = $8, "isActive" = $9, "updatedAt" = $10
        WHERE "configId" = $11`,
        [
          config.systemMode,
          JSON.stringify(config.features),
          JSON.stringify(config.organizationSettings),
          JSON.stringify(config.platformSettings),
          JSON.stringify(config.securitySettings),
          JSON.stringify(config.notificationSettings),
          JSON.stringify(config.integrationSettings),
          JSON.stringify(config.metadata || {}),
          config.isActive,
          now,
          config.configId,
        ],
      );
    } else {
      await query(
        `INSERT INTO "systemConfiguration" (
          "configId", "systemMode", features, "organizationSettings",
          "platformSettings", "securitySettings", "notificationSettings",
          "integrationSettings", metadata, "isActive", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          config.configId,
          config.systemMode,
          JSON.stringify(config.features),
          JSON.stringify(config.organizationSettings),
          JSON.stringify(config.platformSettings),
          JSON.stringify(config.securitySettings),
          JSON.stringify(config.notificationSettings),
          JSON.stringify(config.integrationSettings),
          JSON.stringify(config.metadata || {}),
          config.isActive,
          now,
          now,
        ],
      );
    }

    return config;
  }

  async delete(configId: string): Promise<void> {
    await query('DELETE FROM "systemConfiguration" WHERE "configId" = $1', [configId]);
  }

  async count(): Promise<number> {
    const result = await queryOne<{ count: string }>('SELECT COUNT(*) as count FROM "systemConfiguration"', []);
    return parseInt(result?.count || '0');
  }

  private mapToSystemConfiguration(row: DbSystemConfiguration): SystemConfiguration {
    return SystemConfiguration.reconstitute({
      configId: row.configId,
      systemMode: row.systemMode as SystemMode,
      features: typeof row.features === 'string' ? JSON.parse(row.features) : row.features,
      organizationSettings: typeof row.organizationSettings === 'string' ? JSON.parse(row.organizationSettings) : row.organizationSettings,
      platformSettings: typeof row.platformSettings === 'string' ? JSON.parse(row.platformSettings) : row.platformSettings,
      securitySettings: typeof row.securitySettings === 'string' ? JSON.parse(row.securitySettings) : row.securitySettings,
      notificationSettings: typeof row.notificationSettings === 'string' ? JSON.parse(row.notificationSettings) : row.notificationSettings,
      integrationSettings: typeof row.integrationSettings === 'string' ? JSON.parse(row.integrationSettings) : row.integrationSettings,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : (row.metadata as Record<string, unknown> | undefined),
      isActive: row.isActive,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
    });
  }
}

export default new SystemConfigurationRepo();
