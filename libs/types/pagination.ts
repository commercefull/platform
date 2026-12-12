export interface PaginationOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
  /**
   * Keyset cursor — the id of the last row from the previous page. When set,
   * repositories that support keyset pagination use `WHERE "id" < $cursor`
   * instead of `OFFSET` (O(1) on the UUIDv7 time-ordered primary keys).
   */
  cursor?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  /** Total row count; `-1` in cursor mode (COUNT is skipped — it negates the point of keyset pagination). */
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  length: number;
  /** Cursor for the next page (keyset mode only) — pass back as `pagination.cursor`. */
  nextCursor?: string;
}
