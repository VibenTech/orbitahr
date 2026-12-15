"use client";

/**
 * Succession plan detail — holder + risk summary + successor candidates
 * grouped by readiness lane, with add/remove wired to the real
 * SuccessionCandidate CRUD entity. Opened imperatively via
 * `openSuccessionPlanDetail(plan)` from the Pipelines/Key Roles views;
 * mounted once by the dashboard layout.
 */
import * as React from "react";
import { create } from "zustand";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
} from "@/components/ui/orbita-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { cn } from "@/lib/utils";
import { Briefcase, Plus, X, Pencil, AlertTriangle, ArrowRight } from "lucide-react";
import { useSuccessionCandidates } from "@/hooks/use-entities";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { useCan } from "@/hooks/use-permission";
import type { SuccessionPlan, SuccessionCandidate } from "@/types";

type PlanDetailState = {
  open: boolean;
  plan: SuccessionPlan | null;
  openPlan: (plan: SuccessionPlan) => void;
  close: () => void;
};

export const useSuccessionPlanDetailStore = create<PlanDetailState>((set) => ({
  open: false,
  plan: null,
  openPlan: (plan) => set({ open: true, plan }),
  close: () => set({ open: false }),
}));

export function openSuccessionPlanDetail(plan: SuccessionPlan) {
  useSuccessionPlanDetailStore.getState().openPlan(plan);
}

const LANES: { key: SuccessionCandidate["lane"]; label: string }[] = [
  { key: "READY_NOW", label: "Ready Now" },
  { key: "ONE_TO_TWO_YEARS", label: "Ready 1-2 years" },
  { key: "THREE_TO_FIVE_YEARS", label: "Ready 3-5 years" },
];

const RISK_VARIANT: Record<string, "success" | "warning" | "destructive"> = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "destructive",
};

export function SuccessionPlanDetailSheet() {
  const canEdit = useCan("succession", "edit");
  const { open, plan, close } = useSuccessionPlanDetailStore();
  const { items: candidates, isLoading, remove } = useSuccessionCandidates(plan ? { planId: plan.id } : undefined, { enabled: !!plan });

  if (!plan) return null;

  const byLane = (lane: SuccessionCandidate["lane"]) =>
    (candidates as SuccessionCandidate[])
      .filter((c) => c.lane === lane)
      .sort((a, b) => b.readinessPct - a.readinessPct);

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
      <OrbitaSheetContent side="right" size="xl" className="flex flex-col">
        <OrbitaSheetHeader
          title={plan.role}
          description={`${plan.code} · ${plan.department} · held by ${plan.holder}`}
          icon={<Briefcase className="h-5 w-5" />}
        />
        <OrbitaSheetBody>
          {canEdit && <div className="mb-5 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => openEditSheet("create-succession-plan", plan.id, "succession", { title: "Edit Key Role" })}
            >
              <Pencil className="h-3.5 w-3.5" /> Edit key role
            </Button>
          </div>}

          {plan.riskLevel !== "LOW" && (
            <div className="mb-5 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wide text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" /> Risk assessment
                </div>
                <Badge variant={RISK_VARIANT[plan.riskLevel]} dot>
                  {plan.riskLevel === "HIGH" ? "High" : "Medium"} risk
                  {plan.riskScore !== null ? ` · ${plan.riskScore}` : ""}
                </Badge>
              </div>
              {plan.riskReason && <p className="mt-1.5 text-[13px] text-foreground">{plan.riskReason}</p>}
              {plan.mitigationSteps.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {plan.mitigationSteps.map((m, i) => (
                    <li key={i} className="flex items-start gap-2 text-[12.5px] text-muted-foreground">
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-destructive/70" />
                      {m}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="space-y-4">
            {LANES.map((lane) => {
              const people = byLane(lane.key);
              return (
                <div key={lane.key} className="rounded-xl border border-border p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <Badge variant="secondary" dot>
                      {lane.label}
                    </Badge>
                    {canEdit && <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 px-2 text-[12px]"
                      onClick={() =>
                        openActionById("add-succession-candidate", {
                          initialValues: { planId: plan.id, lane: lane.key },
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>}
                  </div>
                  {isLoading ? (
                    <div className="py-4 text-center text-[12px] text-muted-foreground">Loading…</div>
                  ) : people.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-3 text-center text-[12px] text-muted-foreground">
                      No successors identified
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {people.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center gap-2 rounded-lg border border-border bg-card p-2.5"
                        >
                          <EmployeeAvatar name={c.name} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-foreground">{c.name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{c.department}</p>
                          </div>
                          <span className="text-[12px] font-semibold tabular-nums text-foreground">{c.readinessPct}%</span>
                          {canEdit && <button
                            aria-label={`Remove ${c.name}`}
                            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            onClick={() =>
                              openConfirm({
                                title: `Remove ${c.name} as a successor?`,
                                description: `They can be added to ${plan.role} again later.`,
                                tone: "destructive",
                                confirmLabel: "Remove",
                                onConfirm: () => remove(c.id).catch(() => undefined),
                              })
                            }
                            title="Remove successor"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {plan.notes && (
            <div className={cn("mt-5 rounded-lg border border-border p-3 text-[13px] text-muted-foreground")}>
              {plan.notes}
            </div>
          )}
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
