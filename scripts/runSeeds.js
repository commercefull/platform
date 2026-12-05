#!/usr/bin/env node
/**
 * Seed runner with environment filtering (INFRA-22).
 *
 * The knexfile's getSeedFilter() decides which seed files may run for the
 * current NODE_ENV: production runs none, staging only reference-data
 * seeds, development everything. `knex seed:run` alone would execute the
 * entire ./seeds directory in every environment.
 *
 * Usage: NODE_ENV=staging node scripts/runSeeds.js
 *        yarn db:seed  (same entrypoint via package.json)
 */

const fs = require('fs');
const knexfile = require('../knexfile');
const { getSeedFilter } = knexfile;

const env = process.env.NODE_ENV || 'development';
const envConfig = knexfile[env];

if (!envConfig) {
  console.error(`No knex configuration for environment "${env}".`);
  process.exit(1);
}

if (!envConfig.seeds || !envConfig.seeds.directory) {
  console.warn(`Seeds are not configured for "${env}" — nothing to run.`);
  process.exit(0);
}

const directory = envConfig.seeds.directory;
const filter = getSeedFilter(env);
const files = fs
  .readdirSync(directory)
  .filter(file => file.endsWith('.js') && filter(file))
  .sort();

if (files.length === 0) {
  console.warn(`No seeds allowed for environment "${env}".`);
  process.exit(0);
}

const knex = require('knex')(envConfig);

(async () => {
  for (const file of files) {
    console.log(`Running seed: ${file}`);
    await knex.seed.run({ ...envConfig.seeds, specific: file });
  }
  console.log(`Seeds complete for "${env}" (${files.length} file(s)).`);
  await knex.destroy();
})().catch(async err => {
  console.error('Seed run failed:', err.message);
  await knex.destroy();
  process.exit(1);
});
