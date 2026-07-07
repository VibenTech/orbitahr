"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Building2, ChevronDown, Search, Users, Printer } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

interface Node {
  id: string
  name: string
  title: string | null
  departmentName: string | null
  children: Node[]
}

function OrgTreeNodeComponent({ node }: { node: Node }) {
  const init = initials(node.name)
  const avBg = avatarColor(node.name)
  
  return (
    <div className="flex flex-col items-center">
      {/* Node Card */}
      <div className="w-[220px] border border-[#CBD5E1] bg-white rounded-xl p-3 flex gap-2.5 items-center hover:border-[#2563EB] hover:shadow-xs transition-all relative">
        <div className={`w-8.5 h-8.5 rounded-full ${avBg} text-white text-[12px] font-bold flex items-center justify-center shrink-0`}>
          {init}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-[13.5px] text-[#0F172A] truncate">{node.name}</div>
          <div className="text-[11.5px] text-[#64748B] truncate mt-0.5">{node.title || "Employee"}</div>
          {node.departmentName && (
            <div className="text-[10px] text-[#94A3B8] truncate mt-0.5">{node.departmentName}</div>
          )}
        </div>
      </div>

      {node.children && node.children.length > 0 && (
        <>
          {/* Vertical line down to children */}
          <div className="w-0.5 h-6 bg-[#E2E8F0]" />
          
          {/* horizontal line connecting children */}
          <div className="relative w-full flex justify-center">
            {node.children.length > 1 && (
              <div className="absolute top-0 left-[25%] right-[25%] h-0.5 bg-[#E2E8F0]" />
            )}
            
            {/* children row */}
            <div className="flex gap-8 justify-center mt-0 pt-0">
              {node.children.map((child) => (
                <div key={child.id} className="flex flex-col items-center relative">
                  {/* Small vertical line above child */}
                  <div className="w-0.5 h-4 bg-[#E2E8F0]" />
                  <OrgTreeNodeComponent node={child} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

const AVATAR_PALETTE = [
  "bg-blue-500", "bg-emerald-500", "bg-violet-500",
  "bg-amber-500", "bg-rose-500", "bg-cyan-500",
  "bg-fuchsia-500", "bg-orange-500",
]

const DEPT_PALETTE = [
  "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300/40",
  "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/40",
  "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-300/40",
  "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/40",
  "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/40",
  "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-300/40",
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

function flattenTree(nodes: Node[]): Omit<Node, "children">[] {
  const list: Omit<Node, "children">[] = []
  function walk(n: Node) {
    list.push({
      id: n.id,
      name: n.name,
      title: n.title,
      departmentName: n.departmentName,
    })
    n.children.forEach(walk)
  }
  nodes.forEach(walk)
  return list
}

function OrgChartContent() {
  const { t } = useTranslation()
  const [roots, setRoots] = useState<Node[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [searchQuery, setSearchQuery] = useState("")
  const [deptFilter, setDeptFilter] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'tree' | 'grid'>('tree')

  useEffect(() => {
    void apiClient.getOrgChart().then((r) => {
      setLoading(false)
      if (r.success && r.data?.roots) setRoots(r.data.roots)
      else setError(r.message || t("org_chart.unable_to_load"))
    })
  }, [t])

  const depts = useMemo(() => collectDepts(roots), [roots])
  const totalCount = useMemo(() => countAll(roots), [roots])

  const deptList = useMemo(
    () => [...depts.entries()].sort((a, b) => b[1] - a[1]),
    [depts]
  )

  const flatList = useMemo(() => {
    return flattenTree(roots).filter(p => {
      if (deptFilter && p.departmentName !== deptFilter) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const matchName = p.name.toLowerCase().includes(q)
        const matchTitle = (p.title || "").toLowerCase().includes(q)
        const matchDept = (p.departmentName || "").toLowerCase().includes(q)
        return matchName || matchTitle || matchDept
      }
      return true
    })
  }, [roots, deptFilter, searchQuery])

  const hasFilters = searchQuery !== "" || deptFilter !== null

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Welcome Header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">People</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Org chart</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Org chart</h1>
            <p className="text-sm text-[#64748B] mt-1">
              {totalCount} people · click a card to expand
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="outline"
              className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
              onClick={() => toast.success("Exporting Org chart as PNG...")}
            >
              Export PNG
            </Button>
            <div className="inline-flex gap-0.5 bg-[#E9EEF5] dark:bg-slate-800 p-0.5 rounded-[9px]">
              <span
                onClick={() => setViewMode("tree")}
                className={`h-8 px-3.5 flex items-center text-[12.5px] cursor-pointer rounded-md transition-all ${
                  viewMode === "tree"
                    ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A] font-medium"
                }`}
              >
                Tree
              </span>
              <span
                onClick={() => setViewMode("grid")}
                className={`h-8 px-3.5 flex items-center text-[12.5px] cursor-pointer rounded-md transition-all ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A] font-medium"
                }`}
              >
                Grid
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-4 items-start">
        {/* Left Departments filter panel */}
        <div className="hidden lg:flex w-56 xl:w-60 flex-col shrink-0 bg-white border border-[#E2E8F0] rounded-xl p-3.5 shadow-sm">
          <div className="text-[11px] font-bold text-[#94A3B8] tracking-[0.06em] uppercase px-2.5 py-1.5">
            DEPARTMENTS
          </div>
          <div className="flex flex-col gap-0.5">
            <button
              onClick={() => setDeptFilter(null)}
              className={`flex items-center justify-between p-2 px-2.5 rounded-lg text-[13.5px] transition-colors outline-none cursor-pointer ${
                !deptFilter
                  ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                  : "text-[#334155] hover:bg-[#F1F5F9]"
              }`}
            >
              <span>All</span>
              <span className={`text-[11px] font-bold border px-1.5 rounded-full ${
                !deptFilter ? "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]" : "bg-slate-100 text-[#64748B]"
              }`}>{totalCount}</span>
            </button>
            {deptList.map(([name, count]) => (
              <button
                key={name}
                onClick={() => setDeptFilter(name)}
                className={`flex items-center justify-between p-2 px-2.5 rounded-lg text-[13.5px] transition-colors outline-none cursor-pointer ${
                  deptFilter === name
                    ? "bg-[#EFF6FF] text-[#1D4ED8] font-semibold"
                    : "text-[#334155] hover:bg-[#F1F5F9]"
                }`}
              >
                <span className="truncate">{name}</span>
                <span className={`text-[11px] font-bold border px-1.5 rounded-full ${
                  deptFilter === name ? "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]" : "bg-slate-100 text-[#64748B]"
                }`}>{count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right main canvas area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Search box toolbar */}
          <div className="flex items-center gap-3 bg-white border border-[#E2E8F0] shadow-sm rounded-xl p-3 px-4 mb-4">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Search name, title, department…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
            {hasFilters && (
              <button
                onClick={() => { setSearchQuery(""); setDeptFilter(null) }}
                className="text-xs text-[#2563EB] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {/* Render search results if there are active search/filters or if grid mode is selected */}
          {viewMode === "grid" || hasFilters ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {loading && <div className="col-span-full py-16 text-center text-[#64748B]">Loading Org chart database...</div>}
              {!loading && flatList.length === 0 && (
                <div className="col-span-full py-16 text-center text-[#64748B]">
                  No matching employees located.
                </div>
              )}
              {flatList.map((p) => {
                const init = initials(p.name)
                const avBg = avatarColor(p.name)
                return (
                  <div
                    key={p.id}
                    className="background-white bg-white border border-[#E2E8F0] rounded-xl p-4 flex gap-3 items-center cursor-pointer hover:border-[#93C5FD] hover:shadow-sm transition-all"
                  >
                    <div className={`w-9.5 h-9.5 rounded-full ${avBg} text-white text-[13px] font-bold flex items-center justify-center shrink-0`}>
                      {init}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0F172A] text-[14px] truncate">{p.name}</div>
                      <div className="text-[12px] text-[#64748B] truncate mt-0.5">
                        {p.title || "Employee"} {p.departmentName ? `· ${p.departmentName}` : ""}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* Traditional Tree View hierarchical layout conforming to Section 15 */
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 py-12 shadow-sm overflow-x-auto">
              <div className="flex flex-col items-center min-w-[760px] mx-auto text-[#0F172A]">
                {loading ? (
                  <div className="py-16 text-center text-[#64748B]">Loading Org chart database...</div>
                ) : roots.length === 0 ? (
                  <div className="py-16 text-center text-[#64748B]">No org chart records found.</div>
                ) : (
                  <div className="flex flex-col items-center gap-12">
                    {roots.map((r) => (
                      <OrgTreeNodeComponent key={r.id} node={r} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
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
