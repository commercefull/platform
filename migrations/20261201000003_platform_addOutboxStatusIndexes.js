/**
 * PERF-03: getOutboxStats() runs COUNT(*) FILTER per status + MIN(createdAt)
 * for pending across the whole platformEventOutbox table (including every
 * historical 'processed' row). A narrow status index lets Postgres answer the
 * four FILTER counts via index-only scans, and a partial createdAt index on
 * the pending set answers oldestPending in O(log n).
 *
 * CREATE INDEX CONCURRENTLY cannot run inside a transaction, so this
 * migration opts out of knex's per-migration transaction.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */

exports.config = { transaction: false };

exports.up = async function (knex) {
  await knex.raw('CREATE INDEX CONCURRENTLY IF NOT EXISTS "platformEventOutbox_status_idx" ON "platformEventOutbox" ("status")');
  await knex.raw(
    `CREATE INDEX CONCURRENTLY IF NOT EXISTS "platformEventOutbox_pendingCreatedAt_idx" ON "platformEventOutbox" ("createdAt") WHERE "status" = 'pending'`,
  );
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.raw('DROP INDEX CONCURRENTLY IF EXISTS "platformEventOutbox_pendingCreatedAt_idx"');
  await knex.raw('DROP INDEX CONCURRENTLY IF EXISTS "platformEventOutbox_status_idx"');
};
