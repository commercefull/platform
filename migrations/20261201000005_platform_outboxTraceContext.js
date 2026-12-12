/**
 * W3C trace context on outbox rows (staff review §7.1): lets a single trace
 * span HTTP → PostgreSQL → outbox worker → webhook. Columns are nullable —
 * rows written before tracing is enabled simply carry no context.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  const hasTable = await knex.schema.hasTable('platformEventOutbox');
  if (!hasTable) return;
  const hasTraceparent = await knex.schema.hasColumn('platformEventOutbox', 'traceparent');
  if (hasTraceparent) return;

  await knex.schema.alterTable('platformEventOutbox', t => {
    t.string('traceparent', 255).nullable();
    t.string('tracestate', 512).nullable();
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  const hasTable = await knex.schema.hasTable('platformEventOutbox');
  if (!hasTable) return;
  await knex.schema.alterTable('platformEventOutbox', t => {
    t.dropColumn('traceparent');
    t.dropColumn('tracestate');
  });
};
