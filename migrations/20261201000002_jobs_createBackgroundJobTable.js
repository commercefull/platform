/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  const hasTable = await knex.schema.hasTable('backgroundJob');
  if (hasTable) return;

  await knex.schema.createTable('backgroundJob', t => {
    t.uuid('jobId').primary().defaultTo(knex.raw('uuidv7()'));
    t.timestamp('createdAt').notNullable().defaultTo(knex.fn.now());
    t.timestamp('updatedAt').notNullable().defaultTo(knex.fn.now());
    // Outbox-style durable queue (INT-04): jobs survive a restart; a boot-time sweep re-enqueues pending rows.
    t.string('kind', 50).notNullable();
    t.jsonb('payload').notNullable().defaultTo('{}');
    t.integer('priority').notNullable().defaultTo(5);
    t.enum('status', ['pending', 'running', 'completed', 'failed', 'cancelled']).notNullable().defaultTo('pending');
    t.integer('attempts').notNullable().defaultTo(0);
    t.text('lastError');
    t.timestamp('scheduledAt').notNullable().defaultTo(knex.fn.now());
    t.timestamp('startedAt');
    t.timestamp('finishedAt');

    t.index(['status', 'scheduledAt']);
    t.index('kind');
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('backgroundJob');
};
