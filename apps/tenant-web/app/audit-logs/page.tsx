"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Shield } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTranslation } from "react-i18next"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { apiClient } from "@/lib/api"
import { useDebounce } from "@/lib/hooks/use-debounce"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// ── Types ─────────────────────────────────────────────────────────────────────

interface AuditLog {
  id: string
  userId: string | null
  action: string
  entity: string
  entityId: string | null
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  ipAddress: string | null
  createdAt: string
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function actionBadgeClass(action: string): string {
  switch (action.toUpperCase()) {
    case "CREATE":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
    case "UPDATE":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
    case "DELETE":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
    default:
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
  }
}

function formatTs(ts: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(ts))
  } catch {
    return ts
  }
}

function truncate(str: string | null | undefined, len = 14): string {
  if (!str) return "—"
  return str.length > len ? str.slice(0, len) + "…" : str
}

// ── Skeleton rows ─────────────────────────────────────────────────────────────

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell><Skeleton className="h-4 w-36" /></TableCell>
          <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
        </TableRow>
      ))}
    </>
  )
}

// ── Expandable row ────────────────────────────────────────────────────────────

interface ExpandableRowProps {
  key?: React.Key
  log: AuditLog
}

function ExpandableRow({ log }: ExpandableRowProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const hasDetails = log.oldValues !== null || log.newValues !== null

  return (
    <>
      <TableRow
        className={`cursor-pointer select-none transition-colors ${hasDetails ? "hover:bg-muted/50" : ""}`}
        onClick={() => { if (hasDetails) setExpanded((e) => !e) }}
        title={hasDetails ? (expanded ? t("auditLogs.clickToCollapse") : t("auditLogs.clickToExpand")) : undefined}
      >
        <TableCell className="text-xs text-muted-foreground font-mono whitespace-nowrap">
          {formatTs(log.createdAt)}
        </TableCell>
        <TableCell>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${actionBadgeClass(log.action)}`}
          >
            {log.action}
          </span>
        </TableCell>
        <TableCell className="text-sm font-medium">{log.entity}</TableCell>
        <TableCell className="text-xs font-mono text-muted-foreground">
          {truncate(log.entityId)}
        </TableCell>
        <TableCell className="text-xs font-mono text-muted-foreground">
          {truncate(log.userId)}
        </TableCell>
        <TableCell className="text-xs text-muted-foreground">{log.ipAddress ?? "—"}</TableCell>
      </TableRow>

      {expanded && (
        <TableRow className="bg-muted/30">
          <TableCell colSpan={6} className="py-4 px-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  {t("auditLogs.prevValues")}
                </p>
                {log.oldValues ? (
                  <pre className="text-xs bg-background rounded-md border p-3 overflow-auto max-h-48 leading-relaxed">
                    {JSON.stringify(log.oldValues, null, 2)}
                  </pre>
                ) : (
                  <p className="text-xs text-muted-foreground italic">{t("auditLogs.noPrev")}</p>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  {t("auditLogs.newValues")}
                </p>
                {log.newValues ? (
                  <pre className="text-xs bg-background rounded-md border p-3 overflow-auto max-h-48 leading-relaxed">
                    {JSON.stringify(log.newValues, null, 2)}
                  </pre>
                ) : (
                  <p className="text-xs text-muted-foreground italic">{t("auditLogs.noNew")}</p>
                )}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

// ── Filter bar ────────────────────────────────────────────────────────────────

interface Filters {
  entity: string
  action: string
  userId: string
  startDate: string
  endDate: string
}

interface FilterBarProps {
  filters: Filters
  onChange: (f: Filters) => void
}

function FilterBar({ filters, onChange }: FilterBarProps) {
  const { t } = useTranslation()
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange({ ...filters, [key]: value })

  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {/* Entity */}
          <div className="space-y-1.5">
            <Label htmlFor="f-entity" className="text-xs">{t("auditLogs.entity")}</Label>
            <Input
              id="f-entity"
              placeholder={t("auditLogs.entityPlaceholder")}
              value={filters.entity}
              onChange={(e) => set("entity", e.target.value)}
            />
          </div>

          {/* Action */}
          <div className="space-y-1.5">
            <Label htmlFor="f-action" className="text-xs">{t("auditLogs.action")}</Label>
            <Select value={filters.action} onValueChange={(v) => set("action", v)}>
              <SelectTrigger id="f-action">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("auditLogs.allActions")}</SelectItem>
                <SelectItem value="CREATE">CREATE</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
                <SelectItem value="LOGIN">LOGIN</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* User ID */}
          <div className="space-y-1.5">
            <Label htmlFor="f-userid" className="text-xs">{t("auditLogs.userId")}</Label>
            <Input
              id="f-userid"
              placeholder={t("auditLogs.userId")}
              value={filters.userId}
              onChange={(e) => set("userId", e.target.value)}
            />
          </div>

          {/* Start date */}
          <div className="space-y-1.5">
            <Label htmlFor="f-start" className="text-xs">{t("auditLogs.fromDate")}</Label>
            <Input
              id="f-start"
              type="date"
              value={filters.startDate}
              onChange={(e) => set("startDate", e.target.value)}
            />
          </div>

          {/* End date */}
          <div className="space-y-1.5">
            <Label htmlFor="f-end" className="text-xs">{t("auditLogs.toDate")}</Label>
            <Input
              id="f-end"
              type="date"
              value={filters.endDate}
              onChange={(e) => set("endDate", e.target.value)}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── Access denied ─────────────────────────────────────────────────────────────

function AccessDenied() {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <div className="flex flex-col items-center justify-center py-32 gap-4 text-center">
      <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
        <Shield className="h-8 w-8 text-destructive" />
      </div>
      <div>
        <p className="font-semibold text-lg">{t("common.access_denied")}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {t("auditLogs.accessDeniedDescription")}
        </p>
      </div>
      <Button variant="outline" onClick={() => router.push("/dashboard")}>
        {t("auditLogs.goToDashboard")}
      </Button>
    </div>
  )
}

// ── Main content ──────────────────────────────────────────────────────────────

function AuditLogsContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const canView = hasPermission("settings:view")

  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<Filters>({
    entity: "",
    action: "ALL",
    userId: "",
    startDate: "",
    endDate: "",
  })

  const debouncedFilters = useDebounce(filters, 300)

  const queryParams: Record<string, string | number> = { page, limit: 20 }
  if (debouncedFilters.entity) queryParams.entity = debouncedFilters.entity
  if (debouncedFilters.action && debouncedFilters.action !== "ALL") queryParams.action = debouncedFilters.action
  if (debouncedFilters.userId) queryParams.userId = debouncedFilters.userId
  if (debouncedFilters.startDate) queryParams.startDate = debouncedFilters.startDate
  if (debouncedFilters.endDate) queryParams.endDate = debouncedFilters.endDate

  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", queryParams],
    queryFn: () => apiClient.getAuditLogs(queryParams),
    enabled: canView,
  })

  const logs: AuditLog[] = Array.isArray(data?.data) ? (data.data as AuditLog[]) : []
  const pagination: Pagination | undefined = data?.pagination

  const handleFilterChange = (f: Filters) => {
    setFilters(f)
    setPage(1)
  }

  if (!canView) {
    return <AccessDenied />
  }

  return (
    <div className="py-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Shield className="h-6 w-6 text-primary" />
          {t("auditLogs.title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("auditLogs.subtitle")}
        </p>
      </div>

      {/* Filters */}
      <FilterBar filters={filters} onChange={handleFilterChange} />

      {/* Table card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">{t("auditLogs.entriesTitle")}</CardTitle>
              {pagination && (
                <CardDescription>
                  {t("auditLogs.totalEntries", { count: pagination.total })}
                </CardDescription>
              )}
            </div>
            {pagination && (
              <Badge variant="secondary" className="shrink-0">
                {t("auditLogs.pageOf", { page: pagination.page, totalPages: pagination.totalPages })}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">{t("auditLogs.timestamp")}</TableHead>
                  <TableHead className="text-xs">{t("auditLogs.action")}</TableHead>
                  <TableHead className="text-xs">{t("auditLogs.entity")}</TableHead>
                  <TableHead className="text-xs">{t("auditLogs.entityId")}</TableHead>
                  <TableHead className="text-xs">{t("auditLogs.userId")}</TableHead>
                  <TableHead className="text-xs">{t("auditLogs.ipAddress")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <SkeletonRows />
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                          <Shield className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-semibold">{t("auditLogs.emptyTitle")}</p>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {t("auditLogs.emptyDescription")}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => <ExpandableRow key={log.id} log={log} />)
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <p className="text-xs text-muted-foreground">
                {t("auditLogs.pageSummary", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                  count: pagination.total,
                })}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t("common.previous")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages || isLoading}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  {t("common.next")}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AuditLogsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <AuditLogsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
