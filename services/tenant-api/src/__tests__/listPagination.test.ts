import { describe, it, expect } from 'bun:test';
import {
  parseListPagination,
  listPaginationMeta,
  LIST_MAX_PAGE_SIZE,
} from '../utils/pagination';

/* Medium "unbounded list reads": tasks/documents/projects used to run
 * findMany with no take/skip. The list routes now bound every query through
 * parseListPagination — a client can never pull more than LIST_MAX_PAGE_SIZE
 * rows per request, and the pagination envelope lets the frontend follow
 * pages instead of the backend loading the whole table at once. */

describe('parseListPagination — query bounding', () => {
  it('defaults to page 1 and a full page when nothing is passed', () => {
    expect(parseListPagination({})).toEqual({
      page: 1, limit: LIST_MAX_PAGE_SIZE, skip: 0, take: LIST_MAX_PAGE_SIZE,
    });
  });

  it('clamps an over-large limit down to the ceiling (the actual safety guarantee)', () => {
    const p = parseListPagination({ limit: '100000' });
    expect(p.limit).toBe(LIST_MAX_PAGE_SIZE);
    expect(p.take).toBe(LIST_MAX_PAGE_SIZE);
  });

  it('honors a smaller explicit limit and computes skip from page', () => {
    expect(parseListPagination({ page: '3', limit: '20' })).toEqual({
      page: 3, limit: 20, skip: 40, take: 20,
    });
  });

  it('coerces garbage / negative / zero input to safe defaults', () => {
    expect(parseListPagination({ page: 'abc', limit: '-5' })).toEqual({
      page: 1, limit: LIST_MAX_PAGE_SIZE, skip: 0, take: LIST_MAX_PAGE_SIZE,
    });
    expect(parseListPagination({ page: '0' }).page).toBe(1);
  });

  it('handles the array form Express produces for a repeated param', () => {
    const p = parseListPagination({ page: ['2', '9'] as unknown, limit: ['50'] as unknown });
    expect(p.page).toBe(2);
    expect(p.limit).toBe(50);
  });
});

describe('listPaginationMeta', () => {
  it('computes totalPages via ceil', () => {
    expect(listPaginationMeta(1, 500, 1200)).toEqual({ page: 1, limit: 500, total: 1200, totalPages: 3 });
  });

  it('never reports fewer than 1 page, even for an empty result', () => {
    expect(listPaginationMeta(1, 500, 0).totalPages).toBe(1);
  });
});
