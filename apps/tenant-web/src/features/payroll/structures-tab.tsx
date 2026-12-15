"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/shared/empty-state";
import { useSalaryStructures, usePayrollComponents } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { formatCurrency } from "@/lib/format-currency";
import { apiRequest } from "@/lib/api/client";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LayoutTemplate, ListPlus, Plus, Trash2, Pencil } from "lucide-react";
import type { PayrollComponent, SalaryStructure, SalaryStructureComponent } from "@/types";

/* ------------------------------------------------------------------ */
/*  Salary structures — named templates of pay heads                    */
/*                                                                      */
/*  A structure is what turns a bare base salary into an itemised       */
/*  payslip: the payroll engine resolves each of these components per   */
/*  employee at generate() time. Without one, an employee's payslip is  */
/*  a single unbroken base-pay line.                                    */
/* ------------------------------------------------------------------ */

const typeVariant: Record<string, "success" | "destructive" | "info" | "warning"> = {
  EARNING: "success",
  DEDUCTION: "destructive",
  TAX: "warning",
  EMPLOYER_CONTRIBUTION: "info",
};

const typeLabels: Record<string, string> = {
  EARNING: "Earning",
  DEDUCTION: "Deduction",
  TAX: "Tax",
  EMPLOYER_CONTRIBUTION: "Employer",
};

/** How a single line will actually be computed, in words — so an admin can see
 *  "40% of base" rather than having to infer it from three nullable columns. */
function describeCalc(row: SalaryStructureComponent, component: PayrollComponent | undefined, symbol: string): string {
  const calcType = row.calcType ?? component?.calcType ?? "FIXED";
  switch (calcType) {
    case "PERCENT_OF_BASE": {
      const pct = row.percentOfBase ?? component?.defaultPercent;
      return pct != null ? `${pct}% of base` : "% of base (not set)";
    }
    case "PROGRESSIVE":
      return "Tax brackets";
    case "FORMULA": {
      const f = row.formula ?? component?.formula;
      return f ? `= ${f}` : "Formula (not set)";
    }
    default: {
      const amt = row.amount ?? component?.defaultAmount;
      if (amt != null) return formatCurrency(amt, symbol);
      return row.componentCode === "basic" ? "Base salary" : "Fixed (not set)";
    }
  }
}

export function StructuresTab() {
  const { items: structures, isLoading } = useSalaryStructures();
  const { items: components } = usePayrollComponents();
  const canEdit = useCan("payroll", "edit");
  const baseCurrency = useBaseCurrency();
  const [editing, setEditing] = React.useState<SalaryStructure | null>(null);

  const rows = structures as SalaryStructure[];
  const heads = components as PayrollComponent[];
  const headById = React.useMemo(() => new Map(heads.map((c) => [c.id, c])), [heads]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={LayoutTemplate}
        title="No salary structures"
        description="A structure turns a base salary into an itemised payslip — e.g. Basic 60%, HRA 24%, Transport $220."
        primaryLabel={canEdit ? "New structure" : undefined}
        primaryAction={canEdit ? () => openActionById("create-salary-structure") : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-salary-structure")}>
            <Plus className="h-4 w-4" /> New structure
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {rows.map((s) => (
          <Card key={s.id}>
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                  <span className="truncate">{s.name}</span>
                  {!s.isActive && <Badge variant="secondary">Inactive</Badge>}
                </CardTitle>
                <CardDescription className="mt-1">
                  {s.description || `${s.components?.length ?? 0} component${(s.components?.length ?? 0) === 1 ? "" : "s"}`}
                </CardDescription>
              </div>
              {canEdit && (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${s.name}`}
                    onClick={() => openEditSheet("create-salary-structure", s.id, "salaryStructures")}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(s)}>
                    <ListPlus className="h-3.5 w-3.5" /> Components
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {(s.components?.length ?? 0) === 0 ? (
                <p className="text-[13px] italic text-muted-foreground">
                  No components — employees on this structure get a single base-pay line.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {s.components.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2">
                        <Badge variant={typeVariant[c.componentType] ?? "default"}>
                          {typeLabels[c.componentType] ?? c.componentType}
                        </Badge>
                        <span className="truncate text-foreground">{c.componentName}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {describeCalc(c, headById.get(c.componentId), baseCurrency.symbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <StructureComponentsDialog
        structure={editing}
        components={heads}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Component builder                                                   */
/* ------------------------------------------------------------------ */

type DraftLine = {
  componentId: string;
  amount: string;
  percentOfBase: string;
};

/**
 * Edits the full component set of one structure. The API replaces the set
 * wholesale (PUT /:id/components), so the dialog always submits every line —
 * which is also why the draft is seeded from the structure on open.
 */
function StructureComponentsDialog({
  structure,
  components,
  open,
  onOpenChange,
}: {
  structure: SalaryStructure | null;
  components: PayrollComponent[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const baseCurrency = useBaseCurrency();
  const [lines, setLines] = React.useState<DraftLine[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!structure) return;
    setLines(
      (structure.components ?? []).map((c) => ({
        componentId: c.componentId,
        amount: c.amount != null ? String(c.amount) : "",
        percentOfBase: c.percentOfBase != null ? String(c.percentOfBase) : "",
      })),
    );
  }, [structure]);

  if (!structure) return null;

  const used = new Set(lines.map((l) => l.componentId));
  const available = components.filter((c) => c.isActive !== false && !used.has(c.id));
  const byId = new Map(components.map((c) => [c.id, c]));

  // Only these bring the employee's own salary onto the payslip; a fixed extra doesn't.
  const paysBase = lines.some((l) => {
    const head = byId.get(l.componentId);
    return head?.code === "basic" || (head?.type === "EARNING" && head.calcType !== "FIXED");
  });

  const addLine = (componentId: string) => {
    if (!componentId) return;
    setLines((prev) => [...prev, { componentId, amount: "", percentOfBase: "" }]);
  };

  const save = async () => {
    setSaving(true);
    try {
      // Only the field that matches the head's calcType is sent — posting a
      // percent for a FIXED head (or vice versa) would be silently ignored by
      // the engine and mislead whoever reads the structure later.
      const payload = lines.map((l, i) => {
        const head = byId.get(l.componentId);
        const calcType = head?.calcType ?? "FIXED";
        const line: Record<string, unknown> = { componentId: l.componentId, sortOrder: i };
        if (calcType === "FIXED" && l.amount.trim() !== "") line.amount = Number(l.amount);
        if (calcType === "PERCENT_OF_BASE" && l.percentOfBase.trim() !== "") line.percentOfBase = Number(l.percentOfBase);
        return line;
      });

      await apiRequest(`/api/salary-structures/${structure.id}/components`, {
        method: "PUT",
        body: JSON.stringify({ components: payload }),
      });
      await queryClient.invalidateQueries({ queryKey: ["salaryStructures"] });
      toast.success("Structure updated");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update structure");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{structure.name} — components</DialogTitle>
          <DialogDescription>
            Pay heads resolve top to bottom. A formula may reference any head above it.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
          {lines.length === 0 && (
            <p className="py-4 text-center text-[13px] text-muted-foreground">
              No components yet — add one below.
            </p>
          )}

          {lines.map((line, i) => {
            const head = byId.get(line.componentId);
            const calcType = head?.calcType ?? "FIXED";
            return (
              <div key={`${line.componentId}-${i}`} className="flex items-center gap-2 rounded-lg border p-2">
                <Badge variant={typeVariant[head?.type ?? ""] ?? "default"} className="shrink-0">
                  {typeLabels[head?.type ?? ""] ?? "—"}
                </Badge>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                  {head?.name ?? "Unknown component"}
                </span>

                {calcType === "FIXED" && (
                  <label className="flex items-center gap-1 text-[13px] text-muted-foreground">
                    {baseCurrency.symbol}
                    <input
                      type="number"
                      min={0}
                      className="h-8 w-24 rounded-md border bg-background px-2 text-right text-[13px] tabular-nums"
                      placeholder={head?.defaultAmount != null ? String(head.defaultAmount) : "0"}
                      value={line.amount}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l, j) => (j === i ? { ...l, amount: e.target.value } : l)))
                      }
                    />
                  </label>
                )}

                {calcType === "PERCENT_OF_BASE" && (
                  <label className="flex items-center gap-1 text-[13px] text-muted-foreground">
                    <input
                      type="number"
                      min={0}
                      className="h-8 w-20 rounded-md border bg-background px-2 text-right text-[13px] tabular-nums"
                      placeholder={head?.defaultPercent != null ? String(head.defaultPercent) : "0"}
                      value={line.percentOfBase}
                      onChange={(e) =>
                        setLines((prev) => prev.map((l, j) => (j === i ? { ...l, percentOfBase: e.target.value } : l)))
                      }
                    />
                    % of base
                  </label>
                )}

                {/* PROGRESSIVE and FORMULA carry their config on the pay head
                    itself (tax scheme / expression), so there is nothing to
                    override per-structure. */}
                {(calcType === "PROGRESSIVE" || calcType === "FORMULA") && (
                  <span className="text-[13px] text-muted-foreground">
                    {calcType === "PROGRESSIVE" ? "Tax brackets" : `= ${head?.formula ?? "formula"}`}
                  </span>
                )}

                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${head?.name ?? "component"}`}
                  className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
        </div>

        <Separator />

        <div className="flex items-center gap-2">
          <select
            className="h-9 flex-1 rounded-md border bg-background px-2 text-[13px]"
            value=""
            onChange={(e) => addLine(e.target.value)}
            disabled={available.length === 0}
          >
            <option value="">
              {available.length === 0 ? "All components added" : "Add a component…"}
            </option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({typeLabels[c.type] ?? c.type})
              </option>
            ))}
          </select>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              lines.length === 0
                ? openConfirm({
                    title: "Save an empty structure?",
                    description:
                      "Employees on this structure will get a single base-pay line with no breakdown on their payslip.",
                    confirmLabel: "Save anyway",
                    onConfirm: save,
                  })
                : !paysBase
                  ? openConfirm({
                      title: "Save without base pay?",
                      description:
                        "Nothing here pays the employee's base salary, so they would only receive the amounts listed. Add Basic Salary to include it.",
                      tone: "destructive",
                      confirmLabel: "Save anyway",
                      onConfirm: save,
                    })
                  : save()
            }
            disabled={saving}
          >
            {saving ? "Saving..." : "Save components"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
