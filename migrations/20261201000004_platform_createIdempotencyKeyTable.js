/**
 * Generic idempotency-key store for mutating & financial APIs (staff review
 * §7.2). Unlike the ACP-scoped agenticCheckoutIdempotencyRecord table this is
 * keyed on an arbitrary scope string so any endpoint can claim
 * (scope, key) pairs — scope typically includes the route + tenant principal.
 *
 * Semantics: insert-claim with `in_flight` → concurrent duplicate sees the row
 * and gets 409; completed row with matching requestHash → replay; matching key
 * with different hash → 422.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  const hasTable = await knex.schema.hasTable('idempotencyKey');
  if (hasTable) return;

  await knex.schema.createTable('idempotencyKey', t => {
    t.uuid('idempotencyKeyId').primary().defaultTo(knex.raw('uuidv7()'));
    t.string('scope', 128).notNullable();
    t.string('key', 255).notNullable();
    t.string('requestHash', 64).notNullable();
    t.string('method', 10).notNullable();
    t.string('path', 255).notNullable();
    t.string('state', 20).notNullable().defaultTo('in_flight');
    t.integer('responseStatus').nullable();
    t.jsonb('responseBody').nullable();
    t.timestamp('createdAt').notNullable().defaultTo(knex.fn.now());
    t.timestamp('expiresAt').notNullable();

    t.unique(['scope', 'key']);
    t.index('expiresAt');
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('idempotencyKey');
};
