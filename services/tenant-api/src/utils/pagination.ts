export interface PaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginationResult {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export class PaginationHelper {
  static parseOptions(options: PaginationOptions): PaginationResult {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 10));
    const skip = (page - 1) * limit;
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder || 'desc';

    return {
      page,
      limit,
      skip,
      sortBy,
      sortOrder,
    };
  }

  static createPaginationMeta(
    page: number,
    limit: number,
    total: number
  ) {
    const totalPages = Math.ceil(total / limit);

    return {
      page,
      limit,
      total,
      totalPages,
    };
  }

  static createPrismaOrderBy(sortBy: string, sortOrder: 'asc' | 'desc') {
    return {
      [sortBy]: sortOrder,
    };
  }
}

// Helper function to get pagination parameters from query strings
export function getPaginationParams(page?: string, limit?: string): PaginationParams {
  const parsedPage = page ? parseInt(page, 10) : 1;
  const parsedLimit = limit ? parseInt(limit, 10) : 10;
  const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;

  return {
    page: Math.max(1, safePage),
    limit: Math.min(100, Math.max(1, safeLimit))
  };
}

/* ────────────────────────────────────────────────────────────────────
   List-route pagination — for the inline handlers (tasks, documents,
   projects) that used to run unbounded `findMany`. Larger page size than
   getPaginationParams (which caps at 100) so the frontend generic CRUD
   client's 20-page follow ceiling covers 10k rows, matching
   employeeService.list(). The client auto-follows the `pagination` envelope
   these produce and reassembles the full set, so tables keep every row
   while each individual DB query stays bounded to `limit`.
──────────────────────────────────────────────────────────────────── */

/** Rows per page and the hard ceiling — a caller cannot request more. */
export const LIST_MAX_PAGE_SIZE = 500;

export interface ListPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Parse+clamp `page`/`limit` off a request query. Never throws: bad or
 *  missing values fall back to page 1 / LIST_MAX_PAGE_SIZE. Handles the
 *  array form Express produces for a repeated param (?page=1&page=2). */
export function parseListPagination(query: { page?: unknown; limit?: unknown }): {
  page: number;
  limit: number;
  skip: number;
  take: number;
} {
  const rawLimit = Number(Array.isArray(query.limit) ? query.limit[0] : query.limit);
  const rawPage = Number(Array.isArray(query.page) ? query.page[0] : query.page);
  const limit = Math.min(
    LIST_MAX_PAGE_SIZE,
    Math.max(1, Math.trunc(Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : LIST_MAX_PAGE_SIZE)),
  );
  const page = Math.max(1, Math.trunc(Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1));
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

export function listPaginationMeta(page: number, limit: number, total: number): ListPaginationMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
