/**
 * Keyset (cursor) pagination helpers.
 *
 * Every table's primary key is a time-ordered UUIDv7, so `ORDER BY "id" DESC`
 * is already creation-order — `WHERE "id" < $cursor` pages in O(1) instead of
 * the O(offset) scan `LIMIT/OFFSET` degenerates into on large tables
 * (PERF-03). Offset mode stays supported; cursor mode skips COUNT(*) entirely
 * (`PaginatedResult.total` = -1) since a total is meaningless for a moving
 * keyset window.
 */

/** `<` for DESC keyset traversal, `>` for ASC — bound to the param index. */
export const keysetPredicate = (column: string, paramIndex: number, direction: 'asc' | 'desc' = 'desc'): string =>
  ` AND "${column}" ${direction === 'desc' ? '<' : '>'} $${paramIndex}`;

/**
 * The `nextCursor` for a page of keyset results: the id of the last row when
 * the page was full (a short page is the last page — no next cursor).
 */
export const nextCursorFor = <T>(rows: T[], idOf: (row: T) => string, limit: number): string | undefined =>
  rows.length === limit && rows.length > 0 ? idOf(rows[rows.length - 1]) : undefined;
