"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteWorkspace, useWorkspaceDeleteImpact } from "@/hooks/use-workspaces";
import type { EmployeeConflict, WorkspaceRecord } from "@/lib/api/workspaces";
import { cn } from "@/lib/utils";
import { AlertTriangle, ArrowLeft, ArrowRightLeft, Loader2, Star, Trash2 } from "lucide-react";

type DeleteMode = "migrate" | "purge";

const IMPACT_LABELS: Record<string, string> = {
  members: "Members",
  employees: "Employees",
  departments: "Departments",
  offices: "Offices",
  attendance: "Attendance records",
  leaveRequests: "Leave requests",
  payrollRuns: "Payroll runs",
  documents: "Documents",
  assets: "Assets",
  jobs: "Job postings",
  projects: "Projects",
  announcements: "Announcements",
};

export function DeleteWorkspaceDialog({
  workspace,
  workspaces,
  open,
  onOpenChange,
}: {
  workspace: WorkspaceRecord;
  workspaces: WorkspaceRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const others = workspaces.filter((w) => w.id !== workspace.id);
  const defaultTarget = others.find((w) => w.isDefault) ?? others[0];

  const [step, setStep] = React.useState<1 | 2>(1);
  const [mode, setMode] = React.useState<DeleteMode>("migrate");
  const [targetId, setTargetId] = React.useState<string | undefined>(defaultTarget?.id);
  const [confirmText, setConfirmText] = React.useState("");
  // Conflicts that surfaced from a 409 race (data changed between the
  // impact preview and the delete) — rendered exactly like preview conflicts.
  const [raceConflicts, setRaceConflicts] = React.useState<EmployeeConflict[]>([]);

  const deleteWorkspace = useDeleteWorkspace();

  const impactQuery = useWorkspaceDeleteImpact(
    open ? workspace.id : null,
    mode === "migrate" ? targetId : undefined,
  );
  const impact = impactQuery.data;

  const conflicts: EmployeeConflict[] =
    raceConflicts.length > 0 ? raceConflicts : (impact?.migrate?.conflicts ?? []);
  const migrateBlocked = mode === "migrate" && (conflicts.length > 0 || !targetId);
  const blocked = others.length === 0;
  const nameMatches = confirmText.trim() === workspace.name;
  const targetName = others.find((w) => w.id === targetId)?.name ?? "another workspace";

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      setStep(1);
      setMode("migrate");
      setTargetId(defaultTarget?.id);
      setConfirmText("");
      setRaceConflicts([]);
    }
    onOpenChange(v);
  };

  const handleDelete = async () => {
    if (!nameMatches || deleteWorkspace.isPending) return;
    try {
      await deleteWorkspace.mutateAsync({
        id: workspace.id,
        mode,
        targetWorkspaceId: mode === "migrate" ? targetId : undefined,
      });
      handleOpenChange(false);
    } catch (err) {
      const conflictErr = err as { status?: number; conflicts?: EmployeeConflict[] };
      if (conflictErr.status === 409 && conflictErr.conflicts?.length) {
        setRaceConflicts(conflictErr.conflicts);
        setStep(1);
        setConfirmText("");
      }
      // Other errors already toast via the mutation.
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Delete &quot;{workspace.name}&quot;</DialogTitle>
              <DialogDescription>{blocked ? "This workspace can't be deleted." : `Step ${step} of 2`}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {blocked ? (
          <>
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3.5 text-[13px] text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                This is your only workspace — every organization needs at least one. Create another
                workspace first if you want to retire this one.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>Close</Button>
            </DialogFooter>
          </>
        ) : step === 1 ? (
          <>
            <ImpactSummary
              isLoading={impactQuery.isLoading}
              counts={impact?.counts}
              isDefault={workspace.isDefault}
            />

            <RadioGroup value={mode} onValueChange={(v) => { setMode(v as DeleteMode); setRaceConflicts([]); }} className="gap-3">
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors",
                  mode === "migrate" ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
                )}
              >
                <RadioGroupItem value="migrate" className="mt-0.5" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <ArrowRightLeft className="h-4 w-4 text-primary" />
                    Move data to another workspace
                  </div>
                  <p className="text-[12px] text-muted-foreground">
                    Employees, departments, and every record are transferred. Names that already
                    exist in the destination are suffixed with &quot;{workspace.slug}&quot;.
                  </p>
                  {mode === "migrate" && (
                    <Select value={targetId} onValueChange={(v) => { setTargetId(v); setRaceConflicts([]); }}>
                      <SelectTrigger className="w-full" onClick={(e) => e.stopPropagation()}>
                        <SelectValue placeholder="Choose destination workspace" />
                      </SelectTrigger>
                      <SelectContent>
                        {others.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            <span className="flex items-center gap-1.5">
                              {w.name}
                              {w.isDefault && <Star className="h-3 w-3 text-muted-foreground" />}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {mode === "migrate" && conflicts.length > 0 && (
                    <ConflictList conflicts={conflicts} targetName={targetName} />
                  )}
                </div>
              </label>

              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors",
                  mode === "purge" ? "border-destructive bg-destructive/5" : "border-border hover:border-destructive/40",
                )}
              >
                <RadioGroupItem value="purge" className="mt-0.5" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    Delete everything permanently
                  </div>
                  <p className="text-[12px] text-muted-foreground">
                    Every employee record, attendance log, payroll run, document, and setting in
                    this workspace is erased. <span className="font-medium text-destructive">This cannot be undone.</span>
                  </p>
                </div>
              </label>
            </RadioGroup>

            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button
                variant={mode === "purge" ? "destructive" : "default"}
                disabled={impactQuery.isLoading || migrateBlocked}
                onClick={() => setStep(2)}
              >
                Continue
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div
              className={cn(
                "rounded-lg border p-3.5 text-[13px]",
                mode === "purge"
                  ? "border-destructive/40 bg-destructive/5 text-destructive"
                  : "border-border bg-muted/40 text-muted-foreground",
              )}
            >
              {mode === "purge" ? (
                <>Everything in <span className="font-semibold">{workspace.name}</span> will be permanently deleted. There is no undo and no recovery.</>
              ) : (
                <>All data in <span className="font-semibold text-foreground">{workspace.name}</span> will move to{" "}
                <span className="font-semibold text-foreground">{targetName}</span>, then the empty workspace is removed.</>
              )}
              {workspace.isDefault && (
                <p className="mt-1.5">
                  This is the default workspace — {mode === "migrate" ? targetName : "the oldest remaining workspace"} becomes the new default.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-workspace-name">
                Type <span className="font-mono font-semibold text-foreground">{workspace.name}</span> to confirm
              </Label>
              <Input
                id="confirm-workspace-name"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={workspace.name}
                autoFocus
                autoComplete="off"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" className="gap-1.5" onClick={() => setStep(1)} disabled={deleteWorkspace.isPending}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                variant="destructive"
                className="gap-1.5"
                disabled={!nameMatches || deleteWorkspace.isPending}
                onClick={handleDelete}
              >
                {deleteWorkspace.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {mode === "purge" ? "Delete workspace forever" : "Move data & delete workspace"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ImpactSummary({
  isLoading,
  counts,
  isDefault,
}: {
  isLoading: boolean;
  counts?: Record<string, number>;
  isDefault: boolean;
}) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 rounded-lg" />
        ))}
      </div>
    );
  }
  if (!counts) return null;

  const entries = Object.entries(counts).filter(([, v]) => v > 0);

  return (
    <div className="space-y-2.5">
      {isDefault && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-[12px] text-warning-foreground">
          <Star className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>This is the default workspace.</span>
        </div>
      )}
      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-3 text-center text-[13px] text-muted-foreground">
          This workspace is empty.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border bg-muted/30 px-3 py-2">
              <p className="text-base font-semibold tabular-nums text-foreground">{value.toLocaleString()}</p>
              <p className="truncate text-[11px] text-muted-foreground">{IMPACT_LABELS[key] ?? key}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ConflictList({ conflicts, targetName }: { conflicts: EmployeeConflict[]; targetName: string }) {
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-2.5">
      <p className="text-[12px] font-medium text-destructive">
        {conflicts.length} {conflicts.length === 1 ? "person" : "people"} already exist in {targetName} — resolve these
        before migrating (or choose a different destination):
      </p>
      <ScrollArea className="mt-1.5 max-h-28">
        <ul className="space-y-1 pr-3">
          {conflicts.map((c) => (
            <li key={c.employeeId} className="text-[12px] text-muted-foreground">
              <span className="font-medium text-foreground">{c.name}</span> ({c.email}) — duplicate {c.field}
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
