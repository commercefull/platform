/**
 * e2e provisioning — creates `ecomm-db_e2e` from the integration-test
 * snapshot dump and inserts an admin user row directly (deterministic,
 * pool-free, unlike `yarn job:new:admin` which keeps a connection open).
 *
 * Called from serve.ts before the app boots so /health passes readiness.
 */

import { execFile } from 'child_process';
import * as fs from 'node:fs';
import * as path from 'path';
import { promisify } from 'util';
import dotenv from 'dotenv';
import { createDatabase, createSnapshot, dropDatabase, getDbConfig, restoreSnapshot } from '../config/snapshot';

const execFileAsync = promisify(execFile);

const E2E_DB_NAME = 'ecomm-db_e2e';
const ROOT = path.resolve(__dirname, '../..');
const SNAPSHOT_DIR = path.join(ROOT, '.cache/postgres');

// Hash matches seeds/20240805000100_seedTestUsers.js ("password123", scrypt).
const E2E_ADMIN = {
  email: 'e2e-admin@example.com',
  password: 'password123',
  name: 'E2E Admin',
  passwordHash:
    '$scrypt$N=16384,r=8,p=1$FRVlDZ2lBmARzrl8amO6KA==$GDWDynJV9M9R37fBiCsFwTqYi+Cxe4phTH9/M8ue+6aBuowqdomP2nEqPhs7jUA9EUCloe0KOp88sty82vkpoA==',
};

const provisionAdminUser = async (database: string, password: string): Promise<void> => {
  const containerName = process.env.DB_CONTAINER_NAME || 'commerce-db';
  const sql = `INSERT INTO "adminUser" ("email", "name", "passwordHash", "role", "permissions", "status")
VALUES ('${E2E_ADMIN.email}', '${E2E_ADMIN.name}', '${E2E_ADMIN.passwordHash}', 'super_admin', '["*"]'::jsonb, 'active')
ON CONFLICT ("email") DO NOTHING;`;
  await execFileAsync('docker', [
    'exec',
    '-e',
    `PGPASSWORD=${password}`,
    containerName,
    'psql',
    '-U',
    'ecomm-user',
    '-d',
    database,
    '-c',
    sql,
  ]);
  console.log(`[e2e] admin user '${E2E_ADMIN.email}' provisioned in '${database}'.`);
};

/**
 * Minimal rows for tables the snapshot leaves empty so the param-route sweep
 * has a seeded entity per detail page. All IDs live in the deterministic
 * 00000000-…-9xxx space; inserts are idempotent.
 */
const provisionDetailFixtures = async (database: string, password: string): Promise<void> => {
  const containerName = process.env.DB_CONTAINER_NAME || 'commerce-db';
  const orgId = `'01911000-0000-7000-8000-000000000001'`;
  const sql = `
INSERT INTO "user" ("userId","email","passwordHash","userType","status","firstName","lastName")
VALUES ('00000000-0000-0000-0000-000000009900','e2e-admin-2@example.com','${E2E_ADMIN.passwordHash}','admin','active','E2E','Admin 2') ON CONFLICT DO NOTHING;
INSERT INTO "adminUserRole" ("userId","roleId") VALUES ('00000000-0000-0000-0000-000000009900','24492684-e6a3-4e53-890c-d8b89ffca3b2') ON CONFLICT DO NOTHING;
INSERT INTO "auditLog" ("auditLogId","actorId","actorType","action","resourceType","hash") VALUES ('00000000-0000-0000-0000-000000009001','e2e','admin','test.action','test','x') ON CONFLICT DO NOTHING;
INSERT INTO "automationRule" ("automationRuleId","name","triggerType") VALUES ('00000000-0000-0000-0000-000000009002','E2E Rule','order.created') ON CONFLICT DO NOTHING;
INSERT INTO "currencyRegion" ("currencyRegionId","code","name","currencyCode") VALUES ('00000000-0000-0000-0000-000000009003','EU','Europe','EUR') ON CONFLICT DO NOTHING;
INSERT INTO "language" ("languageId","code","name") VALUES ('00000000-0000-0000-0000-000000009004','en-e2e','English E2E') ON CONFLICT DO NOTHING;
INSERT INTO "market" ("marketId","organizationId","code","name","defaultCurrencyCode") VALUES ('00000000-0000-0000-0000-000000009005',${orgId},'us','US Market','USD') ON CONFLICT DO NOTHING;
INSERT INTO "marketplaceCommissionRule" ("ruleId","organizationId","name","type","scope") VALUES ('00000000-0000-0000-0000-000000009006',${orgId},'E2E Commission','percentage','global') ON CONFLICT DO NOTHING;
INSERT INTO "paymentDispute" ("paymentDisputeId","organizationId","amountCents","reason") VALUES ('00000000-0000-0000-0000-000000009007',${orgId},1000,'fraudulent') ON CONFLICT DO NOTHING;
INSERT INTO "paymentReport" ("paymentReportId","organizationId","name","type","dateRange") VALUES ('00000000-0000-0000-0000-000000009008',${orgId},'E2E Report','settlement',tstzrange(now() - interval '30 days', now())) ON CONFLICT DO NOTHING;
INSERT INTO "reportingReportSchedule" ("reportScheduleId","name","reportType","type") VALUES ('00000000-0000-0000-0000-000000009009','E2E Schedule','sales','daily') ON CONFLICT DO NOTHING;
INSERT INTO "segmentDefinition" ("segmentId","name","code","conditions") VALUES ('00000000-0000-0000-0000-000000009010','E2E Segment','e2e-segment','[{"field":"lifetimeValueCents","operator":"gte","value":0}]'::jsonb) ON CONFLICT DO NOTHING;
INSERT INTO "segmentCustomerProfile" ("customerProfileId","customerId") VALUES ('00000000-0000-0000-0000-000000009011','00000000-0000-0000-0000-000000001001') ON CONFLICT DO NOTHING;
INSERT INTO "shippingSurcharge" ("shippingSurchargeId","shippingRateId","type","calculationType","value") VALUES ('00000000-0000-0000-0000-000000009012','01936003-0000-7000-8000-000000000001','fuel','flat',5.00) ON CONFLICT DO NOTHING;
INSERT INTO "storeDispatch" ("dispatchId","fromStoreId","toStoreId","dispatchNumber") VALUES ('00000000-0000-0000-0000-000000009013','20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','E2E-D-1') ON CONFLICT DO NOTHING;
INSERT INTO "webhookEndpoint" ("webhookEndpointId","name","url","secret") VALUES ('00000000-0000-0000-0000-000000009014','E2E Hook','https://example.com/e2e','e2e-secret') ON CONFLICT DO NOTHING;
INSERT INTO "loyaltyPoints" ("loyaltyPointsId","customerId","tierId","currentPoints","lifetimePoints") VALUES ('00000000-0000-0000-0000-000000009015','00000000-0000-0000-0000-000000001001','01a26acc-390c-7664-a391-14f37a7ebaf9',120,120) ON CONFLICT DO NOTHING;`;
  await execFileAsync('docker', [
    'exec',
    '-e',
    `PGPASSWORD=${password}`,
    containerName,
    'psql',
    '-U',
    'ecomm-user',
    '-d',
    database,
    '-c',
    sql,
  ]);
  console.log(`[e2e] detail fixtures provisioned in '${database}'.`);
};

export async function provisionE2eDb(): Promise<void> {
  dotenv.config({ path: path.join(ROOT, '.env') });

  // psql may live outside the default PATH (homebrew libpq is keg-only)
  const libpqBin = '/opt/homebrew/opt/libpq/bin';
  if (fs.existsSync(libpqBin) && !(process.env.PATH || '').includes(libpqBin)) {
    process.env.PATH = `${libpqBin}:${process.env.PATH}`;
  }

  // Maintenance connection uses a DB that always exists; the e2e database
  // itself is only the create/restore target.
  const baseDb = process.env.POSTGRES_BASE_DB || 'postgres';
  const adminConfig = { ...getDbConfig(), database: baseDb };
  const e2eConfig = { ...adminConfig, database: E2E_DB_NAME };
  const dumpFile = path.join(SNAPSHOT_DIR, `${process.env.POSTGRES_SEED_DB || 'ecomm-db'}_snapshot.dump`);

  if (!fs.existsSync(dumpFile)) {
    console.log('[e2e] snapshot dump missing — creating...');
    await createSnapshot({ ...getDbConfig(), database: process.env.POSTGRES_SEED_DB || 'ecomm-db' }, SNAPSHOT_DIR);
  }

  console.log(`[e2e] recreating '${E2E_DB_NAME}' from snapshot...`);
  try {
    await dropDatabase(adminConfig, E2E_DB_NAME);
  } catch {
    // database didn't exist yet
  }
  await createDatabase(adminConfig, E2E_DB_NAME);
  await restoreSnapshot(e2eConfig, dumpFile);
  await provisionAdminUser(E2E_DB_NAME, adminConfig.password);
  await provisionDetailFixtures(E2E_DB_NAME, adminConfig.password);
}

export const E2E_ADMIN_CREDENTIALS = { email: E2E_ADMIN.email, password: E2E_ADMIN.password };
