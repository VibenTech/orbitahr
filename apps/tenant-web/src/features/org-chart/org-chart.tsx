"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  Network,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Layers,
  Sparkles,
  Search,
  ChevronDown,
  ChevronRight,
  UserCheck,
  Mail,
  Phone,
  Building2,
  Users,
  ExternalLink,
  FilterX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useEmployees } from "@/hooks/use-entities";
import { openEmployeeProfile, type EmployeeProfile } from "@/components/shell/employee-profile-sheet";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useTranslation } from "@/lib/i18n";
import type { Employee } from "@/types";

type OrgNodeType = {
  id: string;
  name: string;
  role: string;
  department?: string;
  avatarUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  managerId?: string | null;
  tone?: string;
  isYou?: boolean;
  /** The full employee record this node was built from, so "View profile"
   *  can open the profile sheet (which reads the complete record) instead of
   *  navigating to a non-existent /employees/[id] route. */
  source?: Employee;
  children: OrgNodeType[];
};

const DEPT_TONES = [
  "bg-primary",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-pink-500",
  "bg-blue-500",
];

type OrgForestResult = {
  roots: OrgNodeType[];
  nodeMap: Map<string, OrgNodeType>;
  parentMap: Map<string, OrgNodeType>;
  descendantsMap: Map<string, number>;
};

/**
 * Cycle-safe forest builder with O(1) index maps.
 * Group employees into reporting trees by managerId, explicitly protecting against cyclic
 * reporting chains (A -> B -> A) while precomputing parent & descendant maps for O(1) UI lookups.
 */
function buildOrgForest(employees: Employee[], meId: string | null | undefined, deptTone: Map<string, string>): OrgForestResult {
  const nodes = new Map<string, OrgNodeType>();
  const managerMap = new Map<string, string>();

  for (const e of employees) {
    const name = e.name || [e.firstName, e.lastName].filter(Boolean).join(" ") || e.email || "Unnamed";
    const role = e.role || e.jobTitle || e.positionId || "—";
    const dept: string | undefined = e.department || undefined;

    nodes.set(e.id, {
      id: e.id,
      name,
      role,
      department: dept,
      avatarUrl: e.avatarUrl ?? null,
      email: e.email || e.workEmail || null,
      phone: e.phone || e.workPhone || null,
      managerId: e.managerId ?? null,
      tone: dept ? deptTone.get(dept) : undefined,
      isYou: !!meId && e.id === meId,
      source: e,
      children: [],
    });

    if (e.managerId) {
      managerMap.set(e.id, e.managerId);
    }
  }

  const createsCycle = (childId: string, targetManagerId: string): boolean => {
    let currentId: string | undefined = targetManagerId;
    const visited = new Set<string>();

    while (currentId) {
      if (currentId === childId) return true;
      if (visited.has(currentId)) return true;
      visited.add(currentId);
      currentId = managerMap.get(currentId);
    }

    return false;
  };

  const roots: OrgNodeType[] = [];
  const parentMap = new Map<string, OrgNodeType>();

  for (const e of employees) {
    const node = nodes.get(e.id)!;
    const managerId = e.managerId;
    const manager = managerId ? nodes.get(managerId) : undefined;

    if (manager && manager.id !== node.id && !createsCycle(node.id, manager.id)) {
      manager.children.push(node);
      parentMap.set(node.id, manager);
    } else {
      roots.push(node);
    }
  }

  // Pre-calculate descendant counts in a single bottom-up post-order traversal (O(N) time)
  const descendantsMap = new Map<string, number>();
  const computeDescendants = (node: OrgNodeType, visited = new Set<string>()): number => {
    if (visited.has(node.id)) return 0;
    visited.add(node.id);
    let count = 0;
    for (const child of node.children) {
      count += 1 + computeDescendants(child, visited);
    }
    descendantsMap.set(node.id, count);
    return count;
  };

  const forestVisited = new Set<string>();
  roots.forEach((root) => computeDescendants(root, forestVisited));

  return { roots, nodeMap: nodes, parentMap, descendantsMap };
}

/** level 0 = roots, +1 per generation → count of employees at each depth. */
function levelCounts(roots: OrgNodeType[]): number[] {
  const counts: number[] = [];
  const visited = new Set<string>();

  const walk = (node: OrgNodeType, level: number) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    counts[level] = (counts[level] ?? 0) + 1;
    node.children.forEach((c) => walk(c, level + 1));
  };

  roots.forEach((r) => walk(r, 0));
  return counts;
}

function findNode(roots: OrgNodeType[], id: string, visited = new Set<string>()): OrgNodeType | undefined {
  for (const r of roots) {
    if (r.id === id) return r;
    if (visited.has(r.id)) continue;
    visited.add(r.id);
    const found = findNode(r.children, id, visited);
    if (found) return found;
  }
  return undefined;
}

function findParent(roots: OrgNodeType[], childId: string, visited = new Set<string>()): OrgNodeType | undefined {
  for (const r of roots) {
    if (visited.has(r.id)) continue;
    visited.add(r.id);
    if (r.children.some((c) => c.id === childId)) return r;
    const found = findParent(r.children, childId, visited);
    if (found) return found;
  }
  return undefined;
}

function countDescendants(node: OrgNodeType, visited = new Set<string>()): number {
  if (visited.has(node.id)) return 0;
  visited.add(node.id);
  return node.children.reduce((sum, c) => sum + 1 + countDescendants(c, visited), 0);
}

export function OrgChartModule() {
  const { t } = useTranslation("orgChart");
  const { items: employees, isLoading } = useEmployees();
  const user = useAuthStore((s) => s.user);

  const [zoom, setZoom] = React.useState(1);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedDept, setSelectedDept] = React.useState<string | null>(null);

  // Subtree collapse state
  const [collapsedNodes, setCollapsedNodes] = React.useState<Set<string>>(new Set());

  // Interactive Employee Drawer state
  const [drawerNode, setDrawerNode] = React.useState<OrgNodeType | null>(null);

  const chartRef = React.useRef<HTMLDivElement>(null);

  const clamp = (n: number) => Math.min(1.4, Math.max(0.6, n));

  const toggleCollapse = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportPng = async () => {
    const node = chartRef.current;
    if (!node || exporting) return;
    setExporting(true);
    const toastId = toast.loading(t("exporting"));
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

      toast.success(t("exportSuccess"), { id: toastId });
    } catch {
      toast.error(t("exportError"), { id: toastId });
    } finally {
      setZoom(prevZoom);
      setExporting(false);
    }
  };

  const departments = React.useMemo(() => {
    const counts = new Map<string, number>();
    employees.forEach((e) => {
      const dept = e.department || t("unassigned");
      counts.set(dept, (counts.get(dept) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [employees, t]);

  const deptTone = React.useMemo(() => {
    const map = new Map<string, string>();
    departments.forEach((d, i) => map.set(d.name, DEPT_TONES[i % DEPT_TONES.length]));
    return map;
  }, [departments]);

  const { roots, nodeMap, parentMap, descendantsMap } = React.useMemo(
    () => buildOrgForest(employees, user?.employeeId, deptTone),
    [employees, user?.employeeId, deptTone],
  );

  React.useEffect(() => {
    if (selected === null && user?.employeeId) setSelected(user.employeeId);
  }, [selected, user?.employeeId]);

  const handleSelectNode = (id: string) => {
    setSelected(id);
    const node = nodeMap.get(id) ?? findNode(roots, id);
    if (node) setDrawerNode(node);
  };

  const matchesSearch = React.useCallback(
    (node: OrgNodeType): boolean => {
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        node.name.toLowerCase().includes(q) ||
        node.role.toLowerCase().includes(q) ||
        (node.department?.toLowerCase().includes(q) ?? false);

      const matchDept = !selectedDept || selectedDept === "all" || node.department === selectedDept;
      return matchQuery && matchDept;
    },
    [searchQuery, selectedDept],
  );

  const levels = React.useMemo(() => levelCounts(roots), [roots]);
  const totalHeadcount = employees.length;

  const meNode = user?.employeeId ? (nodeMap.get(user.employeeId) ?? findNode(roots, user.employeeId)) : undefined;
  const meParent = user?.employeeId ? (parentMap.get(user.employeeId) ?? findParent(roots, user.employeeId)) : undefined;
  const directReports = meNode?.children.length ?? 0;
  const totalReports = meNode ? (descendantsMap.get(meNode.id) ?? countDescendants(meNode)) : 0;
  const indirectReports = Math.max(0, totalReports - directReports);

  const isFiltering = searchQuery.trim().length > 0 || (selectedDept !== null && selectedDept !== "all");

  return (
    <ModuleScaffold>
      <PageHeader
        title={t("title")}
        description={
          totalHeadcount > 0
            ? t("descriptionWithStats", {
                depts: departments.length,
                deptsPlural: departments.length === 1 ? "" : "s",
                employees: totalHeadcount,
                employeesPlural: totalHeadcount === 1 ? "" : "s",
              })
            : t("descriptionDefault")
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
              <Download className="h-4 w-4" /> {exporting ? t("exporting") : t("export")}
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
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setZoom(1);
                  toast.success(t("resetZoomSuccess"));
                }}
                aria-label="Reset zoom"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>
          </>
        }
      />

      {/* Filter Controls Bar */}
      {roots.length > 0 && (
        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs"
            />
          </div>
          <Select
            value={selectedDept ?? "all"}
            onValueChange={(val) => setSelectedDept(val === "all" ? null : val)}
          >
            <SelectTrigger className="w-full text-xs sm:w-48">
              <Building2 className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder={t("allDepartments")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allDepartments")}</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.name} value={d.name}>
                  {d.name} ({d.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isFiltering && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-1 text-xs text-muted-foreground"
              onClick={() => {
                setSearchQuery("");
                setSelectedDept(null);
              }}
            >
              <FilterX className="h-3.5 w-3.5" /> Clear filters
            </Button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 flex items-center justify-center py-24">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : roots.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Network}
            title={t("noOrgChartTitle")}
            description={t("noOrgChartDescription")}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-4">
          {/* Main Chart */}
          <Card className="lg:col-span-3">
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("reportingTree")}</CardTitle>
                <CardDescription>
                  {t("levelsDeep", { count: levels.length, plural: levels.length === 1 ? "" : "s" })} ·{" "}
                  {t("totalHeadcount", { count: totalHeadcount })}
                </CardDescription>
              </div>
              <Badge variant="default" dot size="sm">
                {t("live")}
              </Badge>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-x-auto scrollbar-thin pb-3">
                <div
                  ref={chartRef}
                  className="min-w-max origin-top p-4 transition-transform duration-200"
                  style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
                >
                  <OrgTree
                    roots={roots}
                    selectedId={selected}
                    collapsedNodes={collapsedNodes}
                    matchesSearch={matchesSearch}
                    onSelect={handleSelectNode}
                    onToggleCollapse={toggleCollapse}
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
                  <CardTitle className="text-[14px]">{t("youAreHere")}</CardTitle>
                  <CardDescription className="text-xs">{t("yourPositionInOrg")}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                {meNode ? (
                  <>
                    <div
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-primary/20 bg-card p-3 transition-colors hover:border-primary/40"
                      onClick={() => handleSelectNode(meNode.id)}
                    >
                      <Avatar name={meNode.name} src={meNode.avatarUrl ?? undefined} size="md" status="online" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-foreground">{meNode.name}</p>
                        <p className="text-[12px] text-muted-foreground">{meNode.role}</p>
                        {meParent ? (
                          <p className="text-[11px] text-primary">
                            {t("reportsTo", { name: meParent.name, role: meParent.role })}
                          </p>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">{t("topOfOrgChart")}</p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <Metric label={t("direct")} value={String(directReports)} />
                      <Metric label={t("indirect")} value={String(indirectReports)} />
                      <Metric label={t("total")} value={String(totalReports)} />
                    </div>
                  </>
                ) : (
                  <p className="text-[12px] text-muted-foreground">{t("unlinkedAccount")}</p>
                )}
              </CardContent>
            </Card>

            {/* Department Legend */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[14px]">{t("departments")}</CardTitle>
                <CardDescription className="text-xs">{t("headcountByDepartment")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {departments.map((d) => (
                  <div
                    key={d.name}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-md p-1 px-1.5 text-[13px] transition-colors hover:bg-muted/40",
                      selectedDept === d.name && "bg-primary/10 font-medium text-primary",
                    )}
                    onClick={() => setSelectedDept(selectedDept === d.name ? null : d.name)}
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      <span className={cn("h-2.5 w-2.5 rounded-full", deptTone.get(d.name) ?? "bg-muted-foreground")} />
                      {d.name}
                    </span>
                    <span className="font-medium tabular-nums text-muted-foreground">{d.count}</span>
                  </div>
                ))}
                <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[13px] font-semibold">
                  <span className="text-foreground">{t("total")}</span>
                  <span className="tabular-nums text-foreground">{totalHeadcount}</span>
                </div>
              </CardContent>
            </Card>

            {/* Layer summary */}
            <Card>
              <CardHeader className="flex-row items-center gap-2">
                <Layers className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-[14px]">{t("orgDepth")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {levels.map((count, i) => (
                  <LayerRow
                    key={i}
                    level={`L${i}`}
                    label={i === 0 ? t("topLevel") : t("levelN", { level: i })}
                    count={count}
                  />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Interactive Employee Profile Drawer */}
      <EmployeeProfileDrawer
        node={drawerNode}
        roots={roots}
        isOpen={!!drawerNode}
        onClose={() => setDrawerNode(null)}
        onSelectNode={handleSelectNode}
      />
    </ModuleScaffold>
  );
}

/* ---------------- Recursive Tree ---------------- */

function OrgTree({
  roots,
  selectedId,
  collapsedNodes,
  matchesSearch,
  onSelect,
  onToggleCollapse,
}: {
  roots: OrgNodeType[];
  selectedId: string | null;
  collapsedNodes: Set<string>;
  matchesSearch: (node: OrgNodeType) => boolean;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string, e?: React.MouseEvent) => void;
}) {
  return (
    <ul className="flex justify-center gap-10">
      {roots.map((root) => (
        <li key={root.id} className="relative flex flex-col items-center">
          <OrgTreeNode
            node={root}
            selectedId={selectedId}
            collapsedNodes={collapsedNodes}
            matchesSearch={matchesSearch}
            onSelect={onSelect}
            onToggleCollapse={onToggleCollapse}
          />
        </li>
      ))}
    </ul>
  );
}

function OrgTreeNode({
  node,
  selectedId,
  collapsedNodes,
  matchesSearch,
  onSelect,
  onToggleCollapse,
}: {
  node: OrgNodeType;
  selectedId: string | null;
  collapsedNodes: Set<string>;
  matchesSearch: (node: OrgNodeType) => boolean;
  onSelect: (id: string) => void;
  onToggleCollapse: (id: string, e?: React.MouseEvent) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isCollapsed = collapsedNodes.has(node.id);
  const isSelected = selectedId === node.id;
  const isMatched = matchesSearch(node);

  return (
    <div className="relative flex flex-col items-center">
      <OrgNodeCard
        node={node}
        isSelected={isSelected}
        isMatched={isMatched}
        isCollapsed={isCollapsed}
        hasChildren={hasChildren}
        onClick={() => onSelect(node.id)}
        onToggleCollapse={(e) => onToggleCollapse(node.id, e)}
      />
      {hasChildren && !isCollapsed && (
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
                  {/* horizontal bus segments — left half */}
                  {!isFirst && (
                    <div className="absolute top-0 h-px bg-border" style={{ left: 0, right: "50%" }} />
                  )}
                  {/* right half */}
                  {!isLast && (
                    <div className="absolute top-0 h-px bg-border" style={{ left: "50%", right: 0 }} />
                  )}
                  <OrgTreeNode
                    node={child}
                    selectedId={selectedId}
                    collapsedNodes={collapsedNodes}
                    matchesSearch={matchesSearch}
                    onSelect={onSelect}
                    onToggleCollapse={onToggleCollapse}
                  />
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
  isMatched,
  isCollapsed,
  hasChildren,
  onClick,
  onToggleCollapse,
}: {
  node: OrgNodeType;
  isSelected: boolean;
  isMatched: boolean;
  isCollapsed: boolean;
  hasChildren: boolean;
  onClick: () => void;
  onToggleCollapse: (e: React.MouseEvent) => void;
}) {
  const { t } = useTranslation("orgChart");

  return (
    <div className="relative group">
      <button
        onClick={onClick}
        className={cn(
          "flex w-[210px] flex-col items-center gap-1.5 rounded-xl border bg-card p-3 text-center shadow-premium transition-all",
          node.isYou
            ? "border-primary ring-2 ring-primary/20 hover:ring-primary/30"
            : isSelected
              ? "border-primary ring-2 ring-primary/30"
              : isMatched
                ? "border-primary/50 bg-primary/5 hover:border-primary/70"
                : "border-border opacity-70 hover:opacity-100 hover:border-primary/30 hover:shadow-premium-lg",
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
        <div className="mt-0.5 min-w-0 w-full">
          <p className="truncate text-[13px] font-semibold text-foreground">{node.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{node.role}</p>
        </div>
        {node.isYou ? (
          <Badge variant="default" size="sm" dot>
            {t("youBadge")}
          </Badge>
        ) : node.department ? (
          <Badge variant="secondary" size="sm" className="max-w-[180px] truncate">
            {node.department}
          </Badge>
        ) : null}
      </button>

      {/* Subtree Expand/Collapse Toggle Button */}
      {hasChildren && (
        <button
          onClick={onToggleCollapse}
          title={isCollapsed ? t("expandBranch", { count: node.children.length }) : t("collapseBranch")}
          className={cn(
            "absolute -bottom-3 left-1/2 z-10 flex h-6 -translate-x-1/2 items-center gap-0.5 rounded-full border bg-card px-2 text-[10px] font-medium text-foreground shadow-sm transition-all hover:bg-muted hover:scale-105",
            isCollapsed && "border-primary bg-primary/10 text-primary font-semibold ring-2 ring-primary/20",
          )}
        >
          {isCollapsed ? (
            <>
              <ChevronRight className="h-3 w-3" />
              <span>+{node.children.length}</span>
            </>
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
}

/* ---------------- Slide-over Employee Profile Drawer ---------------- */

function EmployeeProfileDrawer({
  node,
  roots,
  isOpen,
  onClose,
  onSelectNode,
}: {
  node: OrgNodeType | null;
  roots: OrgNodeType[];
  isOpen: boolean;
  onClose: () => void;
  onSelectNode: (id: string) => void;
}) {
  const { t } = useTranslation("orgChart");

  if (!node) return null;
  const parent = findParent(roots, node.id);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-md">
        <SheetHeader className="text-left border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <Avatar name={node.name} src={node.avatarUrl ?? undefined} size="lg" />
            <div>
              <SheetTitle className="text-base">{node.name}</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">{node.role}</SheetDescription>
              {node.department && (
                <Badge variant="outline" className="mt-1 text-[11px]">
                  {node.department}
                </Badge>
              )}
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-6 py-6 text-sm">
          {/* Details list */}
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Mail className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate text-foreground">{node.email || "—"}</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground">
              <Phone className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate text-foreground">{node.phone || "—"}</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground">
              <Building2 className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate text-foreground">{node.department || t("unassigned")}</span>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              {t("manager")}
            </h4>
            {parent ? (
              <div
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-2.5 transition-colors hover:border-primary/40 hover:bg-muted/40"
                onClick={() => {
                  onSelectNode(parent.id);
                }}
              >
                <Avatar name={parent.name} src={parent.avatarUrl ?? undefined} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{parent.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{parent.role}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("topOfOrgChart")}</p>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              {t("directReportsList", { count: node.children.length })}
            </h4>
            {node.children.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {node.children.map((child) => (
                  <div
                    key={child.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-2.5 transition-colors hover:border-primary/40 hover:bg-muted/40"
                    onClick={() => {
                      onSelectNode(child.id);
                    }}
                  >
                    <Avatar name={child.name} src={child.avatarUrl ?? undefined} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground truncate">{child.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{child.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("noDirectReports")}</p>
            )}
          </div>
        </div>

        <div className="border-t border-border pt-4 flex justify-end">
          <Button
            variant="default"
            size="sm"
            className="gap-1.5 text-xs"
            disabled={!node.source}
            onClick={() => node.source && openEmployeeProfile(node.source as unknown as EmployeeProfile)}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t("viewProfile")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ---------------- Sidebar Helpers ---------------- */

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
