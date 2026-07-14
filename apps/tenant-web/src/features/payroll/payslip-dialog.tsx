"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency } from "@/lib/format-currency";
import { payrollApi } from "@/lib/api/payroll";
import { toast } from "sonner";
import { Download, FileText, Wallet } from "lucide-react";
import type { PayrollItem, PayrollItemComponent, PayrollRun } from "@/types";

/* ------------------------------------------------------------------ */
/*  Payslip viewer                                                      */
/*                                                                      */
/*  Reads straight off the run's items, which the API has already       */
/*  row-scoped and field-redacted — so an employee opening this sees    */
/*  only their own slip, and a viewer who may not see pay figures gets  */
/*  a slip without amounts rather than a second, unfiltered fetch.      */
/* ------------------------------------------------------------------ */

const money = (n: number, symbol: string) => formatCurrency(n, symbol);

/** Employer contributions are a company cost, never withheld from the
 *  employee — they are shown separately and excluded from the net-pay math,
 *  mirroring how the payroll engine totals a run. */
function splitComponents(components: PayrollItemComponent[]) {
  const earnings = components.filter((c) => c.componentType === "EARNING");
  const deductions = components.filter((c) => c.componentType === "DEDUCTION" || c.componentType === "TAX");
  const employer = components.filter((c) => c.componentType === "EMPLOYER_CONTRIBUTION");
  return { earnings, deductions, employer };
}

function LineRow({ name, amount, symbol, negative }: { name: string; amount: number | undefined; symbol: string; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-[13px]">
      <span className="text-muted-foreground">{name}</span>
      <span className={negative ? "tabular-nums text-destructive" : "tabular-nums text-foreground"}>
        {amount === undefined ? "—" : `${negative ? "−" : ""}${money(amount, symbol)}`}
      </span>
    </div>
  );
}

function TotalRow({ label, amount, symbol, emphasis }: { label: string; amount: number | undefined; symbol: string; emphasis?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${emphasis ? "py-2" : "py-1.5"}`}>
      <span className={emphasis ? "text-sm font-semibold text-foreground" : "text-[13px] font-medium text-foreground"}>{label}</span>
      <span className={emphasis ? "tabular-nums text-base font-semibold text-foreground" : "tabular-nums text-[13px] font-medium text-foreground"}>
        {amount === undefined ? "—" : money(amount, symbol)}
      </span>
    </div>
  );
}

export function PayslipDialog({
  run,
  item,
  symbol,
  open,
  onOpenChange,
}: {
  run: PayrollRun;
  item: PayrollItem | null;
  symbol: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [downloading, setDownloading] = React.useState(false);

  if (!item) return null;
  const { earnings, deductions, employer } = splitComponents(item.components ?? []);

  const download = async () => {
    setDownloading(true);
    try {
      await payrollApi.downloadPayslip(item.id, item.employeeName, run.period);
      toast.success("Payslip downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to download payslip");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4" /> Payslip
          </DialogTitle>
          <DialogDescription>
            {item.employeeName} — {run.period}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between">
          <Badge variant={run.status === "paid" ? "success" : "warning"} dot>
            {run.status === "paid" ? "Paid" : "Not yet paid"}
          </Badge>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={download} disabled={downloading}>
            <Download className="h-4 w-4" /> {downloading ? "Preparing..." : "Download PDF"}
          </Button>
        </div>

        <Separator />

        <div className="max-h-[52vh] overflow-y-auto pr-1">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Earnings</p>
          {earnings.length === 0 ? (
            <p className="py-1.5 text-[13px] italic text-muted-foreground">Base pay (no breakdown configured)</p>
          ) : (
            earnings.map((c) => <LineRow key={c.id} name={c.componentName} amount={c.amount} symbol={symbol} />)
          )}
          <Separator className="my-1" />
          <TotalRow label="Gross pay" amount={item.grossPay} symbol={symbol} />

          <p className="mb-1 mt-4 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Deductions</p>
          {deductions.length === 0 ? (
            <p className="py-1.5 text-[13px] italic text-muted-foreground">None</p>
          ) : (
            deductions.map((c) => <LineRow key={c.id} name={c.componentName} amount={c.amount} symbol={symbol} negative />)
          )}
          <Separator className="my-1" />
          <TotalRow label="Total deductions" amount={item.deductionsTotal} symbol={symbol} />

          <div className="mt-4 rounded-lg bg-muted/60 px-3">
            <TotalRow label="Net pay" amount={item.netPay} symbol={symbol} emphasis />
          </div>

          {employer.length > 0 && (
            <>
              <p className="mb-1 mt-4 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Employer contributions
              </p>
              <p className="mb-1 text-[11px] text-muted-foreground">Paid by the company — not deducted from your pay.</p>
              {employer.map((c) => (
                <LineRow key={c.id} name={c.componentName} amount={c.amount} symbol={symbol} />
              ))}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The payslips inside one run. For an employee this resolves to a single row
 *  (their own), because the API narrowed `run.items` to their scope. */
export function RunPayslipsDialog({
  run,
  symbol,
  open,
  onOpenChange,
}: {
  run: PayrollRun | null;
  symbol: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [selected, setSelected] = React.useState<PayrollItem | null>(null);

  if (!run) return null;
  const items = run.items ?? [];

  return (
    <>
      <Dialog open={open && !selected} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4" /> Payslips — {run.period}
            </DialogTitle>
            <DialogDescription>
              {items.length} payslip{items.length === 1 ? "" : "s"} in this run.
            </DialogDescription>
          </DialogHeader>

          {items.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No payslips yet"
              description="Generate this run to build payslips from each employee's compensation."
            />
          ) : (
            <div className="max-h-[55vh] overflow-y-auto">
              <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-4 border-b px-2 pb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <span>Employee</span>
                <span className="text-right">Gross</span>
                <span className="text-right">Net</span>
                <span />
              </div>
              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid cursor-pointer grid-cols-[1fr_auto_auto_auto] items-center gap-x-4 border-b px-2 py-2 text-[13px] last:border-0 hover:bg-muted/50"
                  onClick={() => setSelected(item)}
                >
                  <span className="truncate font-medium text-foreground">{item.employeeName}</span>
                  <span className="tabular-nums text-muted-foreground">{money(item.grossPay, symbol)}</span>
                  <span className="tabular-nums font-semibold text-foreground">{money(item.netPay, symbol)}</span>
                  <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs">
                    View
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PayslipDialog
        run={run}
        item={selected}
        symbol={symbol}
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) setSelected(null);
        }}
      />
    </>
  );
}
