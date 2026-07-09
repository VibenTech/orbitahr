"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  Network,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Building2,
  Users,
  Layers,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { quickExport } from "@/lib/orbita/action-registry";
import { toast } from "sonner";

type OrgNodeType = {
  id: string;
  name: string;
  role: string;
  department?: string;
  isYou?: boolean;
  children?: OrgNodeType[];
};

const DEPT_DOT: Record<string, string> = {
  Engineering: "bg-primary",
  Sales: "bg-success",
  Design: "bg-warning",
  Operations: "bg-info",
  People: "bg-violet-500",
  Finance: "bg-emerald-500",
  Executive: "bg-amber-500",
};

const ORG_TREE: OrgNodeType = {
  id: "ceo",
  name: "Jordan Ellis",
  role: "Chief Executive Officer",
  department: "Executive",
  children: [
    {
      id: "cto",
      name: "Sarah Chen",
      role: "Chief Technology Officer",
      department: "Engineering",
      children: [
        {
          id: "vp-eng",
          name: "Alex Morgan",
          role: "VP Engineering",
          department: "Engineering",
          isYou: true,
          children: [
            { id: "diego", name: "Diego Torres", role: "Sr Frontend Engineer", department: "Engineering" },
            { id: "marcus", name: "Marcus Reid", role: "Frontend Engineer", department: "Engineering" },
            { id: "ravi", name: "Ravi Deshpande", role: "Staff Backend Engineer", department: "Engineering" },
          ],
        },
        {
          id: "eng-mgr",
          name: "Nadia Rahman",
          role: "Engineering Manager",
          department: "Engineering",
          children: [
            { id: "mei", name: "Mei Lin", role: "QA Engineer", department: "Engineering" },
            { id: "sofia", name: "Sofia Marques", role: "Jr Frontend Engineer", department: "Engineering" },
          ],
        },
        {
          id: "devops",
          name: "Pavel Novák",
          role: "DevOps Lead",
          department: "Engineering",
        },
      ],
    },
    {
      id: "vp-sales",
      name: "Priya Patel",
      role: "VP Sales",
      department: "Sales",
      children: [
        { id: "tom", name: "Tom Walsh", role: "Solutions Engineer", department: "Sales" },
        { id: "aisha", name: "Aisha Khan", role: "Account Executive", department: "Sales" },
      ],
    },
    {
      id: "vp-design",
      name: "Hana Yamamoto",
      role: "VP Design",
      department: "Design",
      children: [
        { id: "lila", name: "Lila Park", role: "Product Designer", department: "Design" },
      ],
    },
    {
      id: "vp-ops",
      name: "Omar Haddad",
      role: "VP Operations",
      department: "Operations",
      children: [
        { id: "elena", name: "Elena Rossi", role: "Operations Manager", department: "Operations" },
      ],
    },
    {
      id: "vp-people",
      name: "Noah Bennett",
      role: "VP People",
      department: "People",
      children: [
        { id: "zoe", name: "Zoe Adams", role: "Senior Recruiter", department: "People" },
      ],
    },
    {
      id: "vp-finance",
      name: "Felipe Costa",
      role: "VP Finance",
      department: "Finance",
      children: [
        { id: "maya", name: "Maya Cohen", role: "Junior Accountant", department: "Finance" },
      ],
    },
  ],
};

const DEPT_LEGEND = [
  { name: "Executive", count: 1, tone: "bg-amber-500" },
  { name: "Engineering", count: 66, tone: "bg-primary" },
  { name: "Sales", count: 25, tone: "bg-success" },
  { name: "Design", count: 12, tone: "bg-warning" },
  { name: "Operations", count: 22, tone: "bg-info" },
  { name: "People", count: 8, tone: "bg-violet-500" },
  { name: "Finance", count: 15, tone: "bg-emerald-500" },
];

const TOTAL_HEADCOUNT = DEPT_LEGEND.reduce((a, b) => a + b.count, 0);

export function OrgChartModule() {
  const [zoom, setZoom] = React.useState(1);
  const [selected, setSelected] = React.useState<string | null>("vp-eng");

  const clamp = (n: number) => Math.min(1.4, Math.max(0.6, n));

  return (
    <ModuleScaffold>
      <PageHeader
        title="Organizational Structure"
        description="Reporting lines across 6 departments and 248 employees"
        icon={<Network className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Org Chart" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("org-chart")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <div className="flex items-center gap-0.5 rounded-lg border border-border p-0.5">
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => clamp(z - 0.1))} aria-label="Zoom out">
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="w-12 text-center text-[12px] font-medium tabular-nums text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom((z) => clamp(z + 0.1))} aria-label="Zoom in">
                <ZoomIn className="h-4 w-4" />
              </Button>
              <div className="mx-0.5 h-4 w-px bg-border" />
              <Button variant="ghost" size="icon-sm" onClick={() => { setZoom(1); toast.success("Reset to 100%"); }} aria-label="Reset zoom">
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Chart */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Reporting Tree</CardTitle>
              <CardDescription>4 levels deep · {TOTAL_HEADCOUNT} total headcount</CardDescription>
            </div>
            <Badge variant="primary" dot size="sm">Live</Badge>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="overflow-x-auto scrollbar-thin pb-3">
              <div
                className="min-w-max origin-top transition-transform duration-200"
                style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
              >
                <OrgTree
                  node={ORG_TREE}
                  selectedId={selected}
                  onSelect={setSelected}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="flex flex-col gap-6">
          {/* You are here */}
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
            <CardHeader className="flex-row items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-[14px]">You are here</CardTitle>
                <CardDescription className="text-xs">Your position in the org</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-card p-3">
                <Avatar name="Alex Morgan" size="md" status="online" />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-foreground">Alex Morgan</p>
                  <p className="text-[12px] text-muted-foreground">VP Engineering</p>
                  <p className="text-[11px] text-primary">Reports to Sarah Chen · CTO</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <Metric label="Direct" value="3" />
                <Metric label="Indirect" value="9" />
                <Metric label="Total" value="12" />
              </div>
            </CardContent>
          </Card>

          {/* Legend */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[14px]">Departments</CardTitle>
              <CardDescription className="text-xs">Headcount by department</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {DEPT_LEGEND.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2 text-foreground">
                    <span className={cn("h-2.5 w-2.5 rounded-full", d.tone)} />
                    {d.name}
                  </span>
                  <span className="font-medium tabular-nums text-muted-foreground">{d.count}</span>
                </div>
              ))}
              <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[13px] font-semibold">
                <span className="text-foreground">Total</span>
                <span className="tabular-nums text-foreground">{TOTAL_HEADCOUNT}</span>
              </div>
            </CardContent>
          </Card>

          {/* Layer summary */}
          <Card>
            <CardHeader className="flex-row items-center gap-2">
              <Layers className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-[14px]">Org Depth</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              <LayerRow level="L0" label="Executive" count={1} />
              <LayerRow level="L1" label="VPs / Dept heads" count={6} />
              <LayerRow level="L2" label="Managers / Leads" count={18} />
              <LayerRow level="L3" label="Individual contributors" count={223} />
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ---------------- Recursive tree ---------------- */

function OrgTree({
  node,
  selectedId,
  onSelect,
}: {
  node: OrgNodeType;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="flex justify-center gap-6">
      <li className="relative flex flex-col items-center">
        <OrgTreeNode node={node} selectedId={selectedId} onSelect={onSelect} />
      </li>
    </ul>
  );
}

function OrgTreeNode({
  node,
  selectedId,
  onSelect,
}: {
  node: OrgNodeType;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const hasChildren = !!node.children && node.children.length > 0;
  const isSelected = selectedId === node.id;
  return (
    <div className="relative flex flex-col items-center">
      <OrgNodeCard node={node} isSelected={isSelected} onClick={() => onSelect(node.id)} />
      {hasChildren && (
        <>
          {/* vertical line below card */}
          <div className="h-6 w-px bg-border" />
          <ul className="relative flex justify-center gap-6">
            {node.children!.map((child, i) => {
              const isLast = i === node.children!.length - 1;
              const isFirst = i === 0;
              return (
                <li key={child.id} className="relative flex flex-col items-center pt-6">
                  {/* vertical stub from bus to child card */}
                  <div className="absolute top-0 h-6 w-px bg-border" style={{ left: "50%" }} />
                  {/* horizontal bus segments — left half (from previous sibling) */}
                  {!isFirst && (
                    <div className="absolute top-0 h-px bg-border" style={{ left: 0, right: "50%" }} />
                  )}
                  {/* right half (to next sibling) */}
                  {!isLast && (
                    <div className="absolute top-0 h-px bg-border" style={{ left: "50%", right: 0 }} />
                  )}
                  <OrgTreeNode node={child} selectedId={selectedId} onSelect={onSelect} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function OrgNodeCard({
  node,
  isSelected,
  onClick,
}: {
  node: OrgNodeType;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-[200px] flex-col items-center gap-1.5 rounded-xl border bg-card p-3 text-center shadow-premium transition-all",
        node.isYou
          ? "border-primary ring-2 ring-primary/20 hover:ring-primary/30"
          : isSelected
            ? "border-primary/40 ring-1 ring-primary/15 hover:border-primary/60"
            : "border-border hover:border-primary/30 hover:shadow-premium-lg",
      )}
    >
      <div className="relative">
        <Avatar name={node.name} size="md" status={node.isYou ? "online" : undefined} />
        {node.department && (
          <span
            className={cn(
              "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card",
              DEPT_DOT[node.department] ?? "bg-muted-foreground",
            )}
          />
        )}
      </div>
      <div className="mt-0.5 min-w-0">
        <p className="truncate text-[13px] font-semibold text-foreground">{node.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{node.role}</p>
      </div>
      {node.isYou ? (
        <Badge variant="primary" size="sm" dot>You</Badge>
      ) : node.department ? (
        <Badge variant="secondary" size="sm">{node.department}</Badge>
      ) : null}
    </button>
  );
}

/* ---------------- Sidebar helpers ---------------- */

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 p-2">
      <p className="text-base font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function LayerRow({ level, label, count }: { level: string; label: string; count: number }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
          {level}
        </span>
        <span className="text-[13px] text-foreground">{label}</span>
      </div>
      <span className="text-[13px] font-medium tabular-nums text-muted-foreground">{count}</span>
    </div>
  );
}
