"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Building2, ChevronDown, Minus, Printer, Plus, Search, Users } from "lucide-react"

interface Node {
  id: string
  name: string
  title: string | null
  departmentName: string | null
  children: Node[]
}

// ── Colour helpers ────────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  "bg-blue-500", "bg-emerald-500", "bg-violet-500",
  "bg-amber-500", "bg-rose-500", "bg-cyan-500",
  "bg-fuchsia-500", "bg-orange-500",
]

const DEPT_PALETTE = [
  "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300/40 dark:border-blue-700/40",
  "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/40 dark:border-emerald-700/40",
  "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-300/40 dark:border-violet-700/40",
  "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/40 dark:border-amber-700/40",
  "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/40 dark:border-rose-700/40",
  "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-300/40 dark:border-cyan-700/40",
  "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-300/40 dark:border-fuchsia-700/40",
  "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-300/40 dark:border-orange-700/40",
]

function hashStr(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

const avatarColor = (name: string) => AVATAR_PALETTE[hashStr(name) % AVATAR_PALETTE.length]
const deptColor = (dept: string) => DEPT_PALETTE[hashStr(dept) % DEPT_PALETTE.length]

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

// ── Tree helpers ──────────────────────────────────────────────────────────────

function collectDepts(nodes: Node[]): Map<string, number> {
  const map = new Map<string, number>()
  function walk(n: Node) {
    if (n.departmentName) map.set(n.departmentName, (map.get(n.departmentName) ?? 0) + 1)
    n.children.forEach(walk)
  }
  nodes.forEach(walk)
  return map
}

function countAll(nodes: Node[]): number {
  return nodes.reduce((s, n) => s + 1 + countAll(n.children), 0)
}

function matchesDept(n: Node, dept: string | null): boolean {
  if (!dept) return true
  if (n.departmentName === dept) return true
  return n.children.some((c) => matchesDept(c, dept))
}

function matchesSearch(n: Node, q: string): boolean {
  if (!q) return true
  const l = q.toLowerCase()
  if (n.name.toLowerCase().includes(l)) return true
  if (n.title?.toLowerCase().includes(l)) return true
  if (n.departmentName?.toLowerCase().includes(l)) return true
  return n.children.some((c) => matchesSearch(c, l))
}

// ── Node card ─────────────────────────────────────────────────────────────────

function OrgCard({
  node,
  expanded,
  hasChildren,
  onToggle,
}: {
  node: Node
  expanded: boolean
  hasChildren: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 shadow-sm hover:shadow-md hover:border-primary/30 transition-all group">
      <div
        className={`h-9 w-9 rounded-full ${avatarColor(node.name)} flex items-center justify-center text-white font-bold text-xs flex-shrink-0`}
      >
        {initials(node.name)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground leading-tight truncate">{node.name}</p>
        {node.title && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{node.title}</p>
        )}
        {node.departmentName && (
          <span
            className={`mt-1 inline-flex items-center rounded-full border px-1.5 py-px text-[10px] font-medium ${deptColor(node.departmentName)}`}
          >
            {node.departmentName}
          </span>
        )}
      </div>
      {hasChildren && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onToggle()
          }}
          className="flex-shrink-0 h-5 w-5 rounded-full border border-border bg-background flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-muted transition-opacity"
          title={expanded ? t("common.collapse", { ns: "translation", defaultValue: "Collapse" }) : t("common.expand", { ns: "translation", defaultValue: "Expand" })}
        >
          {expanded ? <Minus className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
        </button>
      )}
    </div>
  )
}

// ── Recursive tree renderer ───────────────────────────────────────────────────

function OrgTreeNode({
  node,
  deptFilter,
  searchQuery,
  depth = 0,
}: {
  node: Node
  deptFilter: string | null
  searchQuery: string
  depth?: number
}) {
  const [expanded, setExpanded] = useState(depth < 2)

  const visibleChildren = useMemo(
    () =>
      (node.children ?? []).filter(
        (c) => matchesDept(c, deptFilter) && matchesSearch(c, searchQuery)
      ),
    [node.children, deptFilter, searchQuery]
  )

  const hasKids = visibleChildren.length > 0

  return (
    <div>
      <OrgCard
        node={node}
        expanded={expanded}
        hasChildren={hasKids}
        onToggle={() => setExpanded((e) => !e)}
      />
      {hasKids && expanded && (
        <div className="ml-4 mt-1 pl-4 border-l-2 border-border/40 space-y-1">
          {visibleChildren.map((child) => (
            <div key={child.id} className="relative pt-1.5">
              {/* Horizontal hook */}
              <div className="absolute left-[-1.05rem] top-[1.45rem] w-[1.05rem] h-px bg-border/40" />
              <OrgTreeNode
                node={child}
                deptFilter={deptFilter}
                searchQuery={searchQuery}
                depth={depth + 1}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main content ──────────────────────────────────────────────────────────────

function OrgChartContent() {
  const { t } = useTranslation()
  const [roots, setRoots] = useState<Node[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [searchQuery, setSearchQuery] = useState("")
  const [deptFilter, setDeptFilter] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    void apiClient.getOrgChart().then((r) => {
      setLoading(false)
      if (r.success && r.data?.roots) setRoots(r.data.roots)
      else setError(r.message || t("org_chart.unable_to_load"))
    })
  }, [t])

  const depts = useMemo(() => collectDepts(roots), [roots])
  const totalCount = useMemo(() => countAll(roots), [roots])

  const visibleRoots = useMemo(
    () =>
      roots.filter(
        (r) => matchesDept(r, deptFilter) && matchesSearch(r, searchQuery)
      ),
    [roots, deptFilter, searchQuery]
  )

  const deptList = useMemo(
    () => [...depts.entries()].sort((a, b) => b[1] - a[1]),
    [depts]
  )

  return (
    <div className="flex h-full min-h-[calc(100vh-8rem)] gap-0">
      {/* ── Sidebar ───────────────────────────────────────────────────────── */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-30 w-64 bg-background border-r border-border flex flex-col transition-transform duration-300
          lg:static lg:translate-x-0 lg:z-auto lg:w-56 xl:w-64 lg:flex-shrink-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
        style={{ top: "4rem" }}
      >
        {/* Sidebar header */}
        <div className="flex items-center gap-2 px-4 py-4 border-b border-border">
          <Building2 className="h-4 w-4 text-primary flex-shrink-0" />
          <span className="text-sm font-semibold">{t("org_chart.departments")}</span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto lg:hidden text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        </div>

        {/* Stats */}
        <div className="px-4 py-3 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span>{t("org_chart.total_employees", { count: totalCount })}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">{t("org_chart.departments_count", { count: deptList.length })}</div>
        </div>

        {/* Department list */}
        <nav className="flex-1 overflow-y-auto p-2">
          <button
            onClick={() => setDeptFilter(null)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${
              !deptFilter
                ? "bg-primary text-primary-foreground font-medium"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <span>{t("org_chart.all_employees")}</span>
            <span
              className={`text-xs rounded-full px-1.5 py-px font-medium ${
                !deptFilter ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"
              }`}
            >
              {totalCount}
            </span>
          </button>
          {deptList.map(([dept, count]) => (
            <button
              key={dept}
              onClick={() => setDeptFilter(dept === deptFilter ? null : dept)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors mb-0.5 ${
                deptFilter === dept
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className="truncate">{dept}</span>
              <span
                className={`text-xs rounded-full px-1.5 py-px font-medium flex-shrink-0 ${
                  deptFilter === dept ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Sidebar backdrop (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-background/60 backdrop-blur-sm z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Main area ─────────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 sm:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <Building2 className="h-4 w-4" />
            {deptFilter ?? t("common.all")}
            <ChevronDown className="h-3 w-3" />
          </button>
          <div className="hidden lg:block">
            <h1 className="text-lg font-semibold">
              {deptFilter ? deptFilter : t("org_chart.title")}
            </h1>
          </div>
          <div className="flex-1 flex justify-end">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                placeholder={t("org_chart.search_placeholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </div>
          {deptFilter && (
            <button
              onClick={() => setDeptFilter(null)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("org_chart.clear")}
            </button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5 text-xs print:hidden"
            onClick={() => window.print()}
          >
            <Printer className="h-3.5 w-3.5" />
            {t("org_chart.export")}
          </Button>
        </div>

        {/* Tree */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading && (
            <div className="flex items-center justify-center py-24 text-muted-foreground text-sm">
              {t("org_chart.loading")}
            </div>
          )}
          {error && <p className="text-destructive text-sm">{error}</p>}
          {!loading && visibleRoots.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-24 text-center text-muted-foreground">
              <Users className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm">
                {roots.length === 0 ? t("org_chart.no_employees") : t("org_chart.no_results")}
              </p>
            </div>
          )}
          <div className="space-y-2 w-full max-w-none">
            {visibleRoots.map((root) => (
              <OrgTreeNode
                key={root.id}
                node={root}
                deptFilter={deptFilter}
                searchQuery={searchQuery}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function OrgChartPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <OrgChartContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
