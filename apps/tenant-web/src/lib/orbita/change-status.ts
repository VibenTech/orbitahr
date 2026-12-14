import { toast } from "sonner";
import { performStatusChange } from "@/services/crud-dispatcher";

/**
 * Move one or more records to a status and tell the user what happened.
 * The API can refuse (insufficient balance, wrong approval stage), so every
 * refusal is shown with its reason instead of leaving the row unchanged with
 * no explanation.
 */
export async function changeStatus(entity: string, ids: string[], status: "approved" | "rejected"): Promise<void> {
  const results = await Promise.allSettled(ids.map((id) => performStatusChange(entity, id, status)));
  const reasons = results.flatMap((r) =>
    r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "Something went wrong"] : [],
  );
  const done = ids.length - reasons.length;
  if (done > 0) {
    const label = status === "approved" ? "Approved" : "Rejected";
    toast.success(ids.length === 1 ? label : `${label} ${done}`);
  }
  for (const reason of new Set(reasons)) {
    const count = reasons.filter((r) => r === reason).length;
    toast.error(ids.length === 1 ? reason : `${count} not ${status}: ${reason}`);
  }
}
