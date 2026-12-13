/**
 * e2e webServer entry — provisions `ecomm-db_e2e` from the snapshot dump,
 * then boots the real app. Playwright polls /health until the app reports
 * ready (DB exists by then), so the readiness ordering stays correct —
 * plain `webServer` + `globalSetup` would deadlock: Playwright starts the
 * server first, and /health is 503 while the database is missing.
 */

import { spawn } from 'child_process';
import * as path from 'path';
import { provisionE2eDb } from './provision';

const ROOT = path.resolve(__dirname, '../..');

async function main(): Promise<void> {
  await provisionE2eDb();

  const child = spawn('node', [
    '--env-file=' + path.join(ROOT, '.env'),
    '--import', 'tsx',
    path.join(ROOT, 'app.ts'),
  ], {
    env: process.env,
    stdio: 'inherit',
    cwd: ROOT,
  });

  const shutdown = () => { if (!child.killed) child.kill('SIGTERM'); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('exit', shutdown);
  child.on('exit', code => process.exit(code ?? 0));
}

main().catch(error => {
  console.error('[e2e serve]', error);
  process.exit(1);
});
