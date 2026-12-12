import { keysetPredicate, nextCursorFor } from './pagination';

describe('keysetPredicate', () => {
  it('emits < for desc keyset traversal by default', () => {
    expect(keysetPredicate('id', 3)).toBe(' AND "id" < $3');
    expect(keysetPredicate('id', 1, 'desc')).toBe(' AND "id" < $1');
  });

  it('emits > for asc keyset traversal', () => {
    expect(keysetPredicate('createdAt', 2, 'asc')).toBe(' AND "createdAt" > $2');
  });
});

describe('nextCursorFor', () => {
  const idOf = (row: { id: string }): string => row.id;

  it('returns the last row id when the page is full', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(nextCursorFor(rows, idOf, 3)).toBe('c');
  });

  it('returns undefined for a short page (last page)', () => {
    expect(nextCursorFor([{ id: 'a' }], idOf, 3)).toBeUndefined();
  });

  it('returns undefined for an empty page', () => {
    expect(nextCursorFor([], idOf, 0)).toBeUndefined();
    expect(nextCursorFor([], idOf, 3)).toBeUndefined();
  });
});
