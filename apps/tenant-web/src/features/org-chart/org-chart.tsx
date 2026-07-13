"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  Network,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Layers,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useEmployees } from "@/hooks/use-entities";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { Employee } from "@/types";

type OrgNodeType = {
  id: string;
  name: string;
  role: string;
  department?: string;
  avatarUrl?: string | null;
  tone?: string;
  isYou?: boolean;
  children: OrgNodeType[];
};

const DEPT_TONES = [
  "bg-primary",
  "bg-success",
  "bg-warning",
  "bg-info",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
];

/** Builds a forest of reporting trees from the flat employee list — grouped by managerId.
 *  Employees with no manager (or a manager not present in the fetched list, e.g. permission
 *  scoping) become roots, so the chart always renders something rather than dropping people. */
function buildOrgForest(employees: Employee[], meId: string | null | undefined, deptTone: Map<string, string>): OrgNodeType[] {
  const nodes = new Map<string, OrgNodeType>();
  for (const e of employees as any[]) {
    const dept: string | undefined = e.department || undefined;
    nodes.set(e.id, {
      id: e.id,
      name: e.name || [e.firstName, e.lastName].filter(Boolean).join(" ") || "Unnamed",
      role: e.role || e.jobTitle || "—",
      department: dept,
      avatarUrl: e.avatarUrl ?? null,
      tone: dept ? deptTone.get(dept) : undefined,
      isYou: !!meId && e.id === meId,
      children: [],
    });
  }

  const roots: OrgNodeType[] = [];
  for (const e of employees as any[]) {
    const node = nodes.get(e.id)!;
    const managerId: string | null | undefined = e.managerId;
    const manager = managerId ? nodes.get(managerId) : undefined;
    if (manager && manager.id !== node.id) {
      manager.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

/** level 0 = roots, +1 per generation → count of employees at each depth. */
function levelCounts(roots: OrgNodeType[]): number[] {
  const counts: number[] = [];
  const walk = (node: OrgNodeType, level: number) => {
    counts[level] = (counts[level] ?? 0) + 1;
    node.children.forEach((c) => walk(c, level + 1));
  };
  roots.forEach((r) => walk(r, 0));
  return counts;
}

function findNode(roots: OrgNodeType[], id: string): OrgNodeType | undefined {
  for (const r of roots) {
    if (r.id === id) return r;
    const found = findNode(r.children, id);
    if (found) return found;
  }
  return undefined;
}

function findParent(roots: OrgNodeType[], childId: string): OrgNodeType | undefined {
  for (const r of roots) {
    if (r.children.some((c) => c.id === childId)) return r;
    const found = findParent(r.children, childId);
    if (found) return found;
  }
  return undefined;
}

function countDescendants(node: OrgNodeType): number {
  return node.children.reduce((sum, c) => sum + 1 + countDescendants(c), 0);
}

export function OrgChartModule() {
  const { items: employees, isLoading } = useEmployees();
  const user = useAuthStore((s) => s.user);
  const [zoom, setZoom] = React.useState(1);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const chartRef = React.useRef<HTMLDivElement>(null);

  const clamp = (n: number) => Math.min(1.4, Math.max(0.6, n));

  const handleExportPng = async () => {
    const node = chartRef.current;
    if (!node || exporting) return;
    setExporting(true);
    const toastId = toast.loading("Exporting org chart...");
    // Capture at natural scale for a crisp, uncropped image regardless of the on-screen zoom.
    const prevZoom = zoom;
    setZoom(1);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor || "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `org-chart-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Org chart exported", { id: toastId });
    } catch {
      toast.error("Export failed", { id: toastId });
    } finally {
      setZoom(prevZoom);
      setExporting(false);
    }
  };

  const departments = React.useMemo(() => {
    const counts = new Map<string, number>();
    (employees as any[]).forEach((e) => {
      const dept = e.department || "Unassigned";
      counts.set(dept, (counts.get(dept) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [employees]);

  const deptTone = React.useMemo(() => {
    const map = new Map<string, string>();
    departments.forEach((d, i) => map.set(d.name, DEPT_TONES[i % DEPT_TONES.length]));
    return map;
  }, [departments]);

  const roots = React.useMemo(
    () => buildOrgForest(employees, user?.employeeId, deptTone),
    [employees, user?.employeeId, deptTone],
  );

  React.useEffect(() => {
    if (selected === null && user?.employeeId) setSelected(user.employeeId);
  }, [selected, user?.employeeId]);

  const levels = React.useMemo(() => levelCounts(roots), [roots]);
  const totalHeadcount = employees.length;

  const meNode = user?.employeeId ? findNode(roots, user.employeeId) : undefined;
  const meParent = user?.employeeId ? findParent(roots, user.employeeId) : undefined;
  const directReports = meNode?.children.length ?? 0;
  const totalReports = meNode ? countDescendants(meNode) : 0;
  const indirectReports = Math.max(0, totalReports - directReports);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Organizational Structure"
        description={
          totalHeadcount > 0
            ? `Reporting lines across ${departments.length} department${departments.length === 1 ? "" : "s"} and ${totalHeadcount} employee${totalHeadcount === 1 ? "" : "s"}`
            : "Reporting lines across your organization"
        }
        icon={<Network className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Org Chart" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={handleExportPng}
              disabled={exporting || roots.length === 0}
            >
              <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export"}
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

      {isLoading ? (
        <div className="mt-6 flex items-center justify-center py-24">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : roots.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Network}
            title="No org chart yet"
            description="Add employees and set their reporting manager to see the reporting tree here."
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Chart */}
          <Card className="lg:col-span-3">
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Reporting Tree</CardTitle>
                <CardDescription>{levels.length} level{levels.length === 1 ? "" : "s"} deep · {totalHeadcount} total headcount</CardDescription>
              </div>
              <Badge variant="default" dot size="sm">Live</Badge>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-x-auto scrollbar-thin pb-3">
                <div
                  ref={chartRef}
                  className="min-w-max origin-top p-2 transition-transform duration-200"
                  style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
                >
                  <OrgTree
                    roots={roots}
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
                {meNode ? (
                  <>
                    <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-card p-3">
                      <Avatar name={meNode.name} src={meNode.avatarUrl ?? undefined} size="md" status="online" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-foreground">{meNode.name}</p>
                        <p className="text-[12px] text-muted-foreground">{meNode.role}</p>
                        {meParent ? (
                          <p className="text-[11px] text-primary">Reports to {meParent.name} · {meParent.role}</p>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">Top of the org chart</p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <Metric label="Direct" value={String(directReports)} />
                      <Metric label="Indirect" value={String(indirectReports)} />
                      <Metric label="Total" value={String(totalReports)} />
                    </div>
                  </>
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    Your account isn&apos;t linked to an employee record in this workspace yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Legend */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[14px]">Departments</CardTitle>
                <CardDescription className="text-xs">Headcount by department</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {departments.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 text-foreground">
                      <span className={cn("h-2.5 w-2.5 rounded-full", deptTone.get(d.name) ?? "bg-muted-foreground")} />
                      {d.name}
                    </span>
                    <span className="font-medium tabular-nums text-muted-foreground">{d.count}</span>
                  </div>
                ))}
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[13px] font-semibold">
                  <span className="text-foreground">Total</span>
                  <span className="tabular-nums text-foreground">{totalHeadcount}</span>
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
                {levels.map((count, i) => (
                  <LayerRow key={i} level={`L${i}`} label={i === 0 ? "Top level" : `Level ${i}`} count={count} />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </ModuleScaffold>
  );
}

/* ---------------- Recursive tree ---------------- */

function OrgTree({
  roots,
  selectedId,
  onSelect,
}: {
  roots: OrgNodeType[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="flex justify-center gap-10">
      {roots.map((root) => (
        <li key={root.id} className="relative flex flex-col items-center">
          <OrgTreeNode node={root} selectedId={selectedId} onSelect={onSelect} />
        </li>
      ))}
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
  const hasChildren = node.children.length > 0;
  const isSelected = selectedId === node.id;
  return (
    <div className="relative flex flex-col items-center">
      <OrgNodeCard node={node} isSelected={isSelected} onClick={() => onSelect(node.id)} />
      {hasChildren && (
        <>
          {/* vertical line below card */}
          <div className="h-6 w-px bg-border" />
          <ul className="relative flex justify-center gap-6">
            {node.children.map((child, i) => {
              const isLast = i === node.children.length - 1;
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
        <Avatar name={node.name} src={node.avatarUrl ?? undefined} size="md" status={node.isYou ? "online" : undefined} />
        {node.department && (
          <span
            className={cn(
              "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-card",
              node.tone ?? "bg-muted-foreground",
            )}
          />
        )}
      </div>
      <div className="mt-0.5 min-w-0">
        <p className="truncate text-[13px] font-semibold text-foreground">{node.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">{node.role}</p>
      </div>
      {node.isYou ? (
        <Badge variant="default" size="sm" dot>You</Badge>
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
