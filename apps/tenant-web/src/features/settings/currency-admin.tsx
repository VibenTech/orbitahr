"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useCurrencies } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { currencyService } from "@/services/crud";
import type { Currency } from "@/types";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

export function CurrencyAdmin() {
  const { items, isLoading, update } = useCurrencies();
  const currencies = items as Currency[];
  const queryClient = useQueryClient();
  const canEdit = useCan("settings", "edit");

  const toggleEnabled = async (c: Currency, next: boolean) => {
    // The hook reports both the result and any error.
    await update(c.id, { isEnabled: next }).catch(() => undefined);
  };

  const bulkSetEnabled = async (rows: Currency[], next: boolean) => {
    try {
      await currencyService.bulkAction(rows.map((r) => r.id), next ? "enable" : "disable");
      queryClient.invalidateQueries({ queryKey: ["currencies"] });
      toast.success(`${next ? "Enabled" : "Disabled"} ${rows.length} currenc${rows.length === 1 ? "y" : "ies"}`);
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Bulk update failed");
    }
  };

  const columns: Column<Currency>[] = [
    {
      key: "code",
      header: "Currency",
      sticky: true,
      sortValue: (r) => r.code,
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
            {r.symbol}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.code}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.name}</p>
          </div>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "symbol",
      header: "Symbol",
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{r.symbol}</span>,
      width: "100px",
    },
    {
      key: "isBase",
      header: "Base",
      align: "center",
      cell: (r) =>
        r.isBase ? (
          <Badge variant="info" size="sm">Base currency</Badge>
        ) : (
          <span className="text-[13px] text-muted-foreground">—</span>
        ),
      width: "140px",
    },
    {
      key: "isEnabled",
      header: "Available",
      align: "center",
      sortValue: (r) => (r.isEnabled ? 1 : 0),
      cell: (r) => (
        <div className="flex items-center justify-center gap-2">
          <Switch
            checked={r.isEnabled}
            onCheckedChange={(v) => toggleEnabled(r, v)}
            disabled={r.isBase || !canEdit}
          />
        </div>
      ),
      width: "120px",
    },
  ];

  const enabledCount = currencies.filter((c) => c.isEnabled).length;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Currencies</CardTitle>
          <CardDescription>
            Choose which currencies are available for employee salary and payroll. The base currency is always available.
          </CardDescription>
        </div>
        <Badge variant="secondary">{enabledCount} of {currencies.length} enabled</Badge>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading currencies…</p>
        ) : (
          <DataTable
            columns={columns}
            data={currencies}
            getRowId={(r) => r.id}
            searchKeys={["code", "name"]}
            searchPlaceholder="Search currencies…"
            pageSize={10}
            defaultSort={{ key: "isEnabled", dir: "desc" }}
            bulkActions={!canEdit ? [] : [
              { label: "Enable selected", icon: CheckCircle2, onClick: (rows) => bulkSetEnabled(rows, true) },
              { label: "Disable selected", icon: XCircle, onClick: (rows) => bulkSetEnabled(rows, false), variant: "outline" },
            ]}
          />
        )}
      </CardContent>
    </Card>
  );
}
