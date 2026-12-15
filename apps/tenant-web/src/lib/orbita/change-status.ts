import { toast } from "sonner";
import { performStatusChange } from "@/services/crud-dispatcher";

type Decision = "approved" | "rejected" | "reimbursed";

/** Run one call per record, then say how many went through and why the rest did not. */
export async function settleAll(ids: string[], call: (id: string) => Promise<unknown>, decision: Decision): Promise<void> {
  const results = await Promise.allSettled(ids.map(call));
  const reasons = results.flatMap((r) =>
    r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "Something went wrong"] : [],
  );
  const done = ids.length - reasons.length;
  if (done > 0) {
    const label = decision[0].toUpperCase() + decision.slice(1);
    toast.success(ids.length === 1 ? label : `${label} ${done}`);
  }
  for (const reason of new Set(reasons)) {
    const count = reasons.filter((r) => r === reason).length;
    toast.error(ids.length === 1 ? reason : `${count} not ${decision}: ${reason}`);
  }
}

/**
 * Move one or more records to a status and tell the user what happened.
 * The API can refuse (insufficient balance, wrong approval stage), so every
 * refusal is shown with its reason instead of leaving the row unchanged with
 * no explanation.
 */
export async function changeStatus(entity: string, ids: string[], status: "approved" | "rejected"): Promise<void> {
  await settleAll(ids, (id) => performStatusChange(entity, id, status), status);
}

/** The selected requests this person can still decide; says how many were left out. */
export function stillToDecide<T extends { employeeId: string; status: string }>(
  rows: T[],
  canDecide: (employeeId: string) => boolean,
): T[] {
  const open = rows.filter((r) => r.status === "pending" && canDecide(r.employeeId));
  const skipped = rows.length - open.length;
  if (skipped > 0) toast.info(`${skipped} skipped: already decided, or your own`);
  return open;
}
