import type { Prisma } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Every workspace is created with an admin login, and that login gets a
   stand-in employee record (see provision.ts and the owner backfill
   migration) so employee-scoped features work for it. It is not a person on
   staff: people pages and headcounts leave it out until someone gives it a
   real job title, a salary or a direct report.
──────────────────────────────────────────────────────────────────── */

export const PLACEHOLDER_OWNER_TITLE = 'Workspace Owner';
const PLACEHOLDER_OWNER_DEPARTMENT = 'Workspace Owners';

export const PLACEHOLDER_OWNER = {
  jobTitle: PLACEHOLDER_OWNER_TITLE,
  // `not: null` keeps a same-titled person without a number from matching as "unknown" under NOT.
  employeeNumber: { not: null, startsWith: 'OWNER-' },
  compensations: { none: {} },
  subordinates: { none: { deletedAt: null } },
} satisfies Prisma.EmployeeWhereInput;

/** Spread into an Employee filter to leave the stand-in owner out. */
export const REAL_STAFF = { NOT: PLACEHOLDER_OWNER } satisfies Prisma.EmployeeWhereInput;

/** Spread into a Department filter to leave out the stand-in's department while nobody real is in it. */
export const REAL_DEPARTMENT = {
  NOT: { name: PLACEHOLDER_OWNER_DEPARTMENT, employees: { none: { deletedAt: null, ...REAL_STAFF } } },
} satisfies Prisma.DepartmentWhereInput;
