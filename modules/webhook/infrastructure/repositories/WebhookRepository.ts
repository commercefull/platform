/**
 * Webhook Repository Implementation
 *
 * SQL-based persistence for webhook endpoints and deliveries.
 */

import { query, queryOne } from '../../../../libs/db';
import { Table } from '../../../../libs/db/types';
import { WebhookEndpointProps } from '../../domain/entities/WebhookEndpoint';
import { WebhookDeliveryProps } from '../../domain/entities/WebhookDelivery';
import { FailedToCreateWebhookEndpointError, FailedToCreateWebhookDeliveryError } from '../../domain/errors/WebhookErrors';
import { WebhookRepositoryInterface, WebhookEndpointFilters, WebhookDeliveryFilters } from '../../domain/repositories/WebhookRepository';
import { PaginationOptions } from 'libs/types/pagination';
import { keysetPredicate, nextCursorFor } from '../../../../libs/db/pagination';
import type { WebhookEndpoint as DbWebhookEndpoint } from '../../../../libs/db/types';
import type { WebhookDelivery as DbWebhookDelivery } from '../../../../libs/db/types';

import { WEBHOOK_DELIVERY_COLUMNS, WEBHOOK_ENDPOINT_COLUMNS } from 'libs/db/columns';
// Field → predicate pairs; parameter position is derived from the value count.
const DELIVERY_FILTER_FIELDS: { field: keyof WebhookDeliveryFilters; clause: string }[] = [
  { field: 'webhookEndpointId', clause: '"webhookEndpointId" = $%d' },
  { field: 'eventType', clause: '"eventType" = $%d' },
  { field: 'status', clause: '"status" = $%d' },
  { field: 'since', clause: '"createdAt" >= $%d' },
];

function deliveryWhereClause(filters?: WebhookDeliveryFilters): { where: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];
  for (const { field, clause } of DELIVERY_FILTER_FIELDS) {
    const value = filters?.[field];
    if (value) {
      conditions.push(clause.replace('%d', String(values.length + 1)));
      values.push(value);
    }
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

class WebhookRepository implements WebhookRepositoryInterface {
  // =========================================================================
  // Endpoint Operations
  // =========================================================================

  async createEndpoint(props: Omit<WebhookEndpointProps, 'createdAt' | 'updatedAt'>): Promise<WebhookEndpointProps> {
    const sql = `
      INSERT INTO "${Table.WebhookEndpoint}" (
        "webhookEndpointId", "organizationId", "name", "url", "secret",
        "events", "isActive", "headers", "retryPolicy"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    const values = [
      props.webhookEndpointId,
      props.organizationId,
      props.name,
      props.url,
      props.secret,
      JSON.stringify(props.events),
      props.isActive,
      props.headers ? JSON.stringify(props.headers) : null,
      JSON.stringify(props.retryPolicy),
    ];
    const result = await queryOne<DbWebhookEndpoint>(sql, values);
    if (!result) throw new FailedToCreateWebhookEndpointError();
    return this.parseEndpoint(result);
  }

  async findEndpointById(id: string): Promise<WebhookEndpointProps | null> {
    const sql = `SELECT ${WEBHOOK_ENDPOINT_COLUMNS} FROM "${Table.WebhookEndpoint}" WHERE "webhookEndpointId" = $1`;
    const result = await queryOne<DbWebhookEndpoint>(sql, [id]);
    return result ? this.parseEndpoint(result) : null;
  }

  async findEndpointsByEvent(eventType: string): Promise<WebhookEndpointProps[]> {
    const category = eventType.split('.')[0];
    const wildcardCategory = `${category}.*`;

    const sql = `
      SELECT ${WEBHOOK_ENDPOINT_COLUMNS} FROM "${Table.WebhookEndpoint}"
      WHERE "isActive" = true
        AND (
          "events"::jsonb ? $1
          OR "events"::jsonb ? $2
          OR "events"::jsonb ? '*'
        )
      ORDER BY "createdAt" ASC
    `;
    const results = await query<DbWebhookEndpoint[]>(sql, [eventType, wildcardCategory]);
    return (results || []).map(r => this.parseEndpoint(r));
  }

  async findEndpoints(
    filters?: WebhookEndpointFilters,
    pagination?: PaginationOptions,
  ): Promise<{ data: WebhookEndpointProps[]; total: number; nextCursor?: string }> {
    const { where, values } = this.endpointWhereClause(filters);
    const limit = pagination?.limit ?? 50;
    const offset = pagination?.offset ?? 0;

    if (pagination?.cursor) {
      const dataSql = `
        SELECT ${WEBHOOK_ENDPOINT_COLUMNS} FROM "${Table.WebhookEndpoint}" ${where}${keysetPredicate('webhookEndpointId', values.length + 1)}
        ORDER BY "webhookEndpointId" DESC
        LIMIT $${values.length + 2}
      `;
      const results = await query<DbWebhookEndpoint[]>(dataSql, [...values, pagination.cursor, limit]);
      const data = (results || []).map(r => this.parseEndpoint(r));
      return {
        data,
        total: -1,
        nextCursor: nextCursorFor(data, e => e.webhookEndpointId, limit),
      };
    }

    const countSql = `SELECT COUNT(*) as count FROM "${Table.WebhookEndpoint}" ${where}`;
    const countResult = await queryOne<{ count: string }>(countSql, values);
    const total = parseInt(countResult?.count || '0', 10);

    const dataSql = `
      SELECT ${WEBHOOK_ENDPOINT_COLUMNS} FROM "${Table.WebhookEndpoint}" ${where}
      ORDER BY "createdAt" DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    const results = await query<DbWebhookEndpoint[]>(dataSql, values);

    return {
      data: (results || []).map(r => this.parseEndpoint(r)),
      total,
    };
  }

  async updateEndpoint(id: string, updates: Partial<WebhookEndpointProps>): Promise<WebhookEndpointProps | null> {
    const setStatements: string[] = ['"updatedAt" = now()'];
    const values: unknown[] = [id];
    let paramIdx = 2;

    const fieldMap: Record<string, (v: unknown) => unknown> = {
      name: v => v,
      url: v => v,
      secret: v => v,
      events: v => JSON.stringify(v),
      isActive: v => v,
      headers: v => (v ? JSON.stringify(v) : null),
      retryPolicy: v => JSON.stringify(v),
    };

    const updatesRecord = updates as Record<string, unknown>;
    for (const [field, transform] of Object.entries(fieldMap)) {
      if (updatesRecord[field] !== undefined) {
        setStatements.push(`"${field}" = $${paramIdx++}`);
        values.push(transform(updatesRecord[field]));
      }
    }

    if (setStatements.length === 1) return this.findEndpointById(id);

    const sql = `
      UPDATE "${Table.WebhookEndpoint}"
      SET ${setStatements.join(', ')}
      WHERE "webhookEndpointId" = $1
      RETURNING *
    `;
    const result = await queryOne<DbWebhookEndpoint>(sql, values);
    return result ? this.parseEndpoint(result) : null;
  }

  async deleteEndpoint(id: string): Promise<boolean> {
    const sql = `DELETE FROM "${Table.WebhookEndpoint}" WHERE "webhookEndpointId" = $1`;
    await query(sql, [id]);
    return true;
  }

  // =========================================================================
  // Delivery Operations
  // =========================================================================

  async createDelivery(props: Omit<WebhookDeliveryProps, 'createdAt' | 'updatedAt'>): Promise<WebhookDeliveryProps> {
    const sql = `
      INSERT INTO "${Table.WebhookDelivery}" (
        "webhookDeliveryId", "webhookEndpointId", "eventType", "eventId",
        "payload", "status", "attempts", "lastAttemptAt", "nextRetryAt",
        "responseStatus", "responseBody", "errorMessage", "duration"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;
    const values = [
      props.webhookDeliveryId,
      props.webhookEndpointId,
      props.eventType,
      props.eventId,
      JSON.stringify(props.payload),
      props.status,
      props.attempts,
      props.lastAttemptAt,
      props.nextRetryAt,
      props.responseStatus,
      props.responseBody,
      props.errorMessage,
      props.duration,
    ];
    const result = await queryOne<DbWebhookDelivery>(sql, values);
    if (!result) throw new FailedToCreateWebhookDeliveryError();
    return this.parseDelivery(result);
  }

  async findDeliveryById(id: string): Promise<WebhookDeliveryProps | null> {
    const sql = `SELECT ${WEBHOOK_DELIVERY_COLUMNS} FROM "${Table.WebhookDelivery}" WHERE "webhookDeliveryId" = $1`;
    const row = await queryOne<DbWebhookDelivery>(sql, [id]);
    return row ? this.parseDelivery(row) : null;
  }

  async findDeliveries(
    filters?: WebhookDeliveryFilters,
    pagination?: PaginationOptions,
  ): Promise<{ data: WebhookDeliveryProps[]; total: number; nextCursor?: string }> {
    const { where, values } = deliveryWhereClause(filters);
    const limit = pagination?.limit ?? 50;
    const offset = pagination?.offset ?? 0;

    if (pagination?.cursor) {
      const dataSql = `
        SELECT ${WEBHOOK_DELIVERY_COLUMNS} FROM "${Table.WebhookDelivery}" ${where}${keysetPredicate('webhookDeliveryId', values.length + 1)}
        ORDER BY "webhookDeliveryId" DESC
        LIMIT $${values.length + 2}
      `;
      const results = await query<DbWebhookDelivery[]>(dataSql, [...values, pagination.cursor, limit]);
      const data = (results || []).map(r => this.parseDelivery(r));
      return {
        data,
        total: -1,
        nextCursor: nextCursorFor(data, d => d.webhookDeliveryId, limit),
      };
    }

    const countSql = `SELECT COUNT(*) as count FROM "${Table.WebhookDelivery}" ${where}`;
    const countResult = await queryOne<{ count: string }>(countSql, values);
    const total = parseInt(countResult?.count || '0', 10);

    const dataSql = `
      SELECT ${WEBHOOK_DELIVERY_COLUMNS} FROM "${Table.WebhookDelivery}" ${where}
      ORDER BY "createdAt" DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    const results = await query<DbWebhookDelivery[]>(dataSql, values);

    return { data: (results || []).map(r => this.parseDelivery(r)), total };
  }

  async updateDelivery(id: string, updates: Partial<WebhookDeliveryProps>): Promise<WebhookDeliveryProps | null> {
    const setStatements: string[] = ['"updatedAt" = now()'];
    const values: unknown[] = [id];
    let paramIdx = 2;

    const fields: (keyof WebhookDeliveryProps)[] = [
      'status',
      'attempts',
      'lastAttemptAt',
      'nextRetryAt',
      'responseStatus',
      'responseBody',
      'errorMessage',
      'duration',
    ];

    for (const field of fields) {
      if (updates[field] !== undefined) {
        setStatements.push(`"${field}" = $${paramIdx++}`);
        values.push(updates[field]);
      }
    }

    if (setStatements.length === 1) return this.findDeliveryById(id);

    const sql = `
      UPDATE "${Table.WebhookDelivery}"
      SET ${setStatements.join(', ')}
      WHERE "webhookDeliveryId" = $1
      RETURNING *
    `;
    return await queryOne<DbWebhookDelivery>(sql, values);
  }

  async findPendingRetries(): Promise<WebhookDeliveryProps[]> {
    const sql = `
      SELECT ${WEBHOOK_DELIVERY_COLUMNS} FROM "${Table.WebhookDelivery}"
      WHERE "status" = 'retrying'
        AND "nextRetryAt" <= now()
      ORDER BY "nextRetryAt" ASC
      LIMIT 100
    `;
    const rows = (await query<DbWebhookDelivery[]>(sql)) || [];
    return rows.map(r => this.parseDelivery(r));
  }

  async claimPendingRetries(nodeId: string, batchSize: number): Promise<WebhookDeliveryProps[]> {
    const sql = `
      UPDATE "${Table.WebhookDelivery}"
      SET "lockedBy" = $1,
          "lockedAt" = now(),
          "updatedAt" = now()
      WHERE "webhookDeliveryId" IN (
        SELECT "webhookDeliveryId" FROM "${Table.WebhookDelivery}"
        WHERE "status" = 'retrying'
          AND "nextRetryAt" <= now()
          AND "lockedBy" IS NULL
        ORDER BY "nextRetryAt" ASC
        LIMIT $2
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *
    `;
    const rows = (await query<DbWebhookDelivery[]>(sql, [nodeId, batchSize])) || [];
    return rows.map(r => this.parseDelivery(r));
  }

  async releaseDeliveryLock(id: string): Promise<void> {
    const sql = `
      UPDATE "${Table.WebhookDelivery}"
      SET "lockedBy" = NULL,
          "lockedAt" = NULL,
          "updatedAt" = now()
      WHERE "webhookDeliveryId" = $1
    `;
    await query(sql, [id]);
  }

  // =========================================================================
  // Helpers
  // =========================================================================

  private parseDelivery(row: DbWebhookDelivery): WebhookDeliveryProps {
    const { lockedBy: _lockedBy, lockedAt: _lockedAt, ...rest } = row;
    return { ...rest, status: row.status as WebhookDeliveryProps['status'] };
  }

  private endpointWhereClause(filters?: WebhookEndpointFilters): { where: string; values: unknown[] } {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (filters?.organizationId) {
      conditions.push(`"organizationId" = $${values.length + 1}`);
      values.push(filters.organizationId);
    }
    if (filters?.isActive !== undefined) {
      conditions.push(`"isActive" = $${values.length + 1}`);
      values.push(filters.isActive);
    }
    if (filters?.eventType) {
      conditions.push(`"events"::jsonb ? $${values.length + 1}`);
      values.push(filters.eventType);
    }

    return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', values };
  }

  private parseEndpoint(row: DbWebhookEndpoint): WebhookEndpointProps {
    return {
      ...row,
      events: typeof row.events === 'string' ? JSON.parse(row.events as string) : (row.events as string[]) || [],
      headers: typeof row.headers === 'string' ? JSON.parse(row.headers as string) : (row.headers as Record<string, string> | null),
      retryPolicy:
        typeof row.retryPolicy === 'string'
          ? JSON.parse(row.retryPolicy as string)
          : (row.retryPolicy as WebhookEndpointProps['retryPolicy']) || { maxRetries: 5, retryIntervalMs: 5000, backoffMultiplier: 2 },
    };
  }
}

export default new WebhookRepository();
