/**
 * Per-handler event idempotency (INT-02 residual, staff review). One row per
 * (eventId, handlerName) records successful handler completion so a retried
 * outbox delivery re-executes ONLY the handlers that actually failed —
 * at-least-once delivery becomes exactly-once fan-out.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  const hasTable = await knex.schema.hasTable('processedEvent');
  if (hasTable) return;

  await knex.schema.createTable('processedEvent', t => {
    t.uuid('processedEventId').primary().defaultTo(knex.raw('uuidv7()'));
    t.uuid('eventId').notNullable();
    t.string('handlerName', 255).notNullable();
    t.timestamp('processedAt').notNullable().defaultTo(knex.fn.now());

    t.unique(['eventId', 'handlerName']);
    t.index('processedAt');
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('processedEvent');
};
