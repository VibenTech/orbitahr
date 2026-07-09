"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PANEL_MAP, type PanelDef, type PanelSpan } from "@/lib/orbita/panel-registry";
import { usePanelConfig, ROLE_MAP, ROLES } from "@/lib/orbita/panel-config";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";
import {
  SlidersHorizontal, UserCircle, Crown, Users, User, Wallet,
  Briefcase, ChevronDown, Settings2, RotateCcw, type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const ROLE_ICONS: Record<string, LucideIcon> = {
  "hr-director": UserCircle,
  manager: Users,
  employee: User,
  finance: Wallet,
  executive: Crown,
  recruiter: Briefcase,
};

const LEVEL_LABEL: Record<string, string> = {
  exec: "Executive",
  manager: "Manager",
  individual: "Individual",
  admin: "Admin",
};

export function DynamicDashboard() {
  const activeRole = usePanelConfig((s) => s.activeRole);
  const panels = usePanelConfig((s) => s.getPanels(activeRole));
  const role = ROLE_MAP[activeRole];

  return (
    <ModuleScaffold>
      <PageHeader
        title="Dashboard"
        description={`Personalized for ${role?.label ?? "your role"} · ${panels.length} panels`}
        icon={<RoleIcon roleId={activeRole} />}
        actions={
          <div className="flex items-center gap-2">
            <RoleSwitcher />
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => window.location.href = "/settings"}
            >
              <SlidersHorizontal className="h-4 w-4" /> Configure panels
            </Button>
          </div>
        }
        breadcrumbs={[{ label: "Overview" }, { label: "Dashboard" }]}
      />

      <DynamicPanelLayout panels={panels} />
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/* Layout engine — arranges panels by span into a responsive grid      */
/* ------------------------------------------------------------------ */

export function DynamicPanelLayout({ panels }: { panels: string[] }) {
  // Group panels into rows based on span.
  // full → own row
  // 2col → takes 2 of 3 columns
  // 1col → takes 1 of 3 columns
  // We walk the list and bucket into rows of up to 3 "col units".
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentUnits = 0;

  for (const id of panels) {
    const def = PANEL_MAP[id];
    if (!def) continue;
    const units = def.span === "full" ? 3 : def.span === "2col" ? 2 : 1;
    if (units === 3 || currentUnits + units > 3) {
      if (currentRow.length) rows.push(currentRow);
      currentRow = [id];
      currentUnits = units;
      if (units === 3) {
        rows.push(currentRow);
        currentRow = [];
        currentUnits = 0;
      }
    } else {
      currentRow.push(id);
      currentUnits += units;
    }
  }
  if (currentRow.length) rows.push(currentRow);

  return (
    <div className="mt-2 flex flex-col gap-6">
      {rows.map((row, ri) => (
        <div
          key={ri}
          className={cn(
            "grid gap-4",
            row.length === 1 && PANEL_MAP[row[0]]?.span === "full" && "grid-cols-1",
            row.length === 1 && PANEL_MAP[row[0]]?.span === "2col" && "grid-cols-1 lg:grid-cols-3",
            row.length === 2 && "grid-cols-1 lg:grid-cols-3",
            row.length === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
            row.length === 4 && "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
          )}
        >
          {row.map((id) => {
            const def = PANEL_MAP[id];
            if (!def) return null;
            const spanClass =
              def.span === "2col"
                ? row.length > 1
                  ? "lg:col-span-2"
                  : ""
                : "";
            return (
              <div key={id} className={cn("min-w-0", spanClass)}>
                <PanelWrapper def={def} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function PanelWrapper({ def }: { def: PanelDef }) {
  return <div className="animate-fade-in">{def.render()}</div>;
}

/* ------------------------------------------------------------------ */
/* Role switcher                                                       */
/* ------------------------------------------------------------------ */

function RoleSwitcher() {
  const activeRole = usePanelConfig((s) => s.activeRole);
  const setActiveRole = usePanelConfig((s) => s.setActiveRole);
  const role = ROLE_MAP[activeRole];
  const Icon = ROLE_ICONS[activeRole] ?? UserCircle;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 min-w-[180px] justify-between">
          <span className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-primary" />
            <span className="truncate">{role?.label ?? "Select role"}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Preview dashboard as
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ROLES.map((r) => {
          const RIcon = ROLE_ICONS[r.id] ?? UserCircle;
          return (
            <DropdownMenuItem
              key={r.id}
              onClick={() => setActiveRole(r.id)}
              className="gap-2.5 py-2"
            >
              <RIcon className={cn("h-4 w-4", r.id === activeRole ? "text-primary" : "text-muted-foreground")} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.label}</p>
                <p className="truncate text-[11px] text-muted-foreground">{r.description}</p>
              </div>
              {r.id === activeRole && (
                <span className="h-2 w-2 rounded-full bg-primary" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RoleIcon({ roleId }: { roleId: string }) {
  const Icon = ROLE_ICONS[roleId] ?? UserCircle;
  return <Icon className="h-5 w-5" />;
}
