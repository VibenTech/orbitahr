import type { Prisma } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Opening a new EmployeeCompensation row means closing the employee's
   current open one — and the DB is strict about how:

     CHECK (effectiveTo IS NULL OR effectiveTo > effectiveFrom)   [compensation_period]
     partial UNIQUE (employeeId) WHERE effectiveTo IS NULL

   So closing the open row with `effectiveTo = <new start>` is only
   legal when the new start is strictly AFTER the current row's start.
   A same-day or back-dated change would otherwise fail as a raw
   Postgres constraint error (a 500 with an unreadable message) instead
   of something the caller can act on.

   Both writers of compensation history — employeeCompensationService
   (a direct edit) and salaryRevisionService (an approved raise) — go
   through this, so the rule lives in one place.
──────────────────────────────────────────────────────────────────── */

/** Prisma's transaction client — the subset both callers pass in. */
type Tx = Prisma.TransactionClient;

export type CompensationTransition =
  /** No open row exists — just create the new one. */
  | { action: 'create' }
  /** The open row starts earlier: close it at `effectiveFrom`, then create. */
  | { action: 'supersede'; closeId: string }
  /** The open row starts on the same day: correct it in place. A zero-length
   *  period is not representable (effectiveTo must be > effectiveFrom), and two
   *  rows opening the same day is not a history anyone can read. */
  | { action: 'replace'; replaceId: string };

export interface OpenCompensationRow {
  id: string;
  effectiveFrom: Date;
}

/** Same calendar day, ignoring time — effectiveFrom is a DATE column. */
function sameDay(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}

/**
 * Decide how a new compensation row starting `effectiveFrom` must interact with
 * the employee's current open row. Throws when the new date would corrupt the
 * history (i.e. it predates the row it is meant to supersede).
 */
export function planCompensationTransition(
  open: OpenCompensationRow | null,
  effectiveFrom: Date,
): CompensationTransition {
  if (!open) return { action: 'create' };

  if (sameDay(open.effectiveFrom, effectiveFrom)) {
    return { action: 'replace', replaceId: open.id };
  }

  if (effectiveFrom < open.effectiveFrom) {
    const from = open.effectiveFrom.toISOString().slice(0, 10);
    throw new Error(
      `Effective date cannot be before the current compensation start date (${from}). ` +
        'Back-dating past the active record would corrupt the compensation history.',
    );
  }

  return { action: 'supersede', closeId: open.id };
}

/** Close the superseded row, if the plan calls for it. */
export async function closeSupersededRow(
  tx: Tx,
  plan: CompensationTransition,
  effectiveFrom: Date,
): Promise<void> {
  if (plan.action !== 'supersede') return;
  await tx.employeeCompensation.update({
    where: { id: plan.closeId },
    data: { effectiveTo: effectiveFrom },
  });
}
