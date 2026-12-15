"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/api/client";
import type { TaxScheme } from "@/types";

type DraftBracket = { from: string; rate: string; exemption: number };

const FIRST: DraftBracket = { from: "0", rate: "0", exemption: 0 };

/**
 * Edits a scheme's yearly brackets, or starts a first scheme when there is none.
 * Each bracket ends where the next begins, so the table can't overlap or leave a gap.
 */
export function TaxBracketsDialog({
  scheme,
  symbol,
  open,
  onOpenChange,
}: {
  scheme: TaxScheme | undefined;
  symbol: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = React.useState("");
  const [rows, setRows] = React.useState<DraftBracket[]>([FIRST]);
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setName(scheme?.name ?? "Income tax");
    setRows(
      scheme?.brackets.length
        ? scheme.brackets.map((b) => ({ from: String(b.lowerBound), rate: String(b.ratePercent), exemption: b.exemption }))
        : [FIRST],
    );
    setError("");
  }, [open, scheme]);

  const change = (index: number, patch: Partial<DraftBracket>) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const problem = (): string => {
    if (!name.trim()) return "Give the tax table a name";
    if (rows.some((r) => r.from.trim() === "" || !(Number(r.from) >= 0))) return "Every bracket needs a starting amount";
    if (rows.some((r) => r.rate.trim() === "" || !(Number(r.rate) >= 0 && Number(r.rate) <= 100))) return "Every rate must be from 0 to 100%";
    if (rows.some((r, i) => i > 0 && Number(r.from) <= Number(rows[i - 1].from))) return "Each bracket must start above the one before it";
    return "";
  };

  const save = async () => {
    const found = problem();
    setError(found);
    if (found) return;
    const brackets = rows.map((r, i) => ({
      lowerBound: Number(r.from),
      upperBound: i < rows.length - 1 ? Number(rows[i + 1].from) : null,
      ratePercent: Number(r.rate),
      exemption: r.exemption,
    }));
    setSaving(true);
    try {
      if (!scheme) {
        await apiRequest("/api/tax-schemes", { method: "POST", body: JSON.stringify({ name: name.trim(), brackets }) });
      } else {
        await apiRequest(`/api/tax-schemes/${scheme.id}/brackets`, { method: "PUT", body: JSON.stringify({ brackets }) });
        if (name.trim() !== scheme.name) {
          await apiRequest(`/api/tax-schemes/${scheme.id}`, { method: "PATCH", body: JSON.stringify({ name: name.trim() }) });
        }
      }
      toast.success("Tax brackets saved");
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save tax brackets");
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["taxSchemes"] });
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Tax brackets</DialogTitle>
          <DialogDescription>
            Yearly income. Changes apply the next time a payroll run is generated; existing payslips stay as they are.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="tax-name">Name</Label>
          <Input id="tax-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="max-h-[45vh] space-y-2 overflow-y-auto">
          <div className="grid grid-cols-[1fr_6rem_2rem] gap-2 text-[12px] font-medium text-muted-foreground">
            <span>Income from ({symbol})</span>
            <span>Rate (%)</span>
          </div>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem_2rem] items-center gap-2 p-px">
              <Input
                type="number"
                min={0}
                aria-label={`Bracket ${i + 1} starts at`}
                value={r.from}
                onChange={(e) => change(i, { from: e.target.value })}
              />
              <Input
                type="number"
                min={0}
                max={100}
                step="0.1"
                aria-label={`Bracket ${i + 1} rate`}
                value={r.rate}
                onChange={(e) => change(i, { rate: e.target.value })}
              />
              {rows.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove bracket ${i + 1}`}
                  onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setRows((prev) => [...prev, { from: "", rate: "", exemption: 0 }])}>
            <Plus className="h-4 w-4" /> Add bracket
          </Button>
        </div>

        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save brackets"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
