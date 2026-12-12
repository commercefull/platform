/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  const hasOrgId = await knex.schema.hasColumn('supplier', 'organizationId');
  if (!hasOrgId) {
    await knex.schema.alterTable('supplier', t => {
      // Nullable: NULL marks platform-shared suppliers; org-owned rows are scoped via SEC-02 resolvers.
      t.uuid('organizationId').references('organizationId').inTable('organization').onDelete('CASCADE');
      t.index('organizationId');
    });
  }
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  const hasOrgId = await knex.schema.hasColumn('supplier', 'organizationId');
  if (hasOrgId) {
    await knex.schema.alterTable('supplier', t => {
      t.dropIndex('organizationId');
      t.dropColumn('organizationId');
    });
  }
};
