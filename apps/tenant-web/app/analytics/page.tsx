"use client"

import { useEffect, useMemo, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface PayrollDeptRow { departmentId: string | null; departmentName: string; totalNet: number; employeeCount: number }
interface AnalyticsData {
  leaveUtilization?: { year: number; totalApprovedDays: number; totalAllocatedDays: number; utilizationRate?: number }
  projectCompletionRate?: { completed: number; total: number; rate?: number }
  payrollCostByDepartment?: PayrollDeptRow[]
  attendanceHeatmap?: { date: string; present: number; absent: number; late: number }[]
  headcountTrend?: { month: string; activeUsers: number }[]
}

function AnalyticsContent() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void apiClient.getAnalyticsSummary().then((r) => {
      if (r.success) setData(r.data)
      else setMsg(r.message || "Not available")
    })
  }, [])

  const heatColors = useMemo(() => {
    const rows = (data?.attendanceHeatmap as { date: string; present: number; absent: number; late: number }[]) ?? []
    const maxP = Math.max(1, ...rows.map((r) => r.present + r.absent + r.late))
    return rows.map((r) => {
      const intensity = (r.present + r.late * 0.5) / maxP
      return { ...r, intensity }
    })
  }, [data])

  const headcount = (data?.headcountTrend as { month: string; activeUsers: number }[]) ?? []
  const maxHc = Math.max(1, ...headcount.map((h) => h.activeUsers))

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href={apiClient.getAnalyticsExportUrl("csv")}>Export CSV</a>
          </Button>
          <Button variant="outline" asChild>
            <a href={apiClient.getAnalyticsExportUrl("pdf")}>Export PDF</a>
          </Button>
        </div>
      </div>
      {msg && <p className="text-destructive text-sm">{msg}</p>}
      {data && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Leave utilization</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <p>Year: {data.leaveUtilization?.year}</p>
              <p>Approved days: {data.leaveUtilization?.totalApprovedDays}</p>
              <p>Allocated (balances): {data.leaveUtilization?.totalAllocatedDays}</p>
              <p>Rate: {data.leaveUtilization?.utilizationRate ?? "—"}%</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Projects</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <p>
                Completed: {data.projectCompletionRate?.completed} / {data.projectCompletionRate?.total}
              </p>
              <p>Rate: {data.projectCompletionRate?.rate ?? "—"}%</p>
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Payroll cost by department</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-sm space-y-1">
                {data.payrollCostByDepartment?.map((row) => (
                  <li key={row.departmentId ?? row.departmentName}>
                    <span className="font-medium">{row.departmentName}</span>: {row.totalNet} ({row.employeeCount}{" "}
                    records)
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Attendance heatmap</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-2">
                Daily rollup of attendance records (present intensity). {heatColors.length} days in range.
              </p>
              <div className="flex flex-wrap gap-0.5 max-h-40 overflow-y-auto">
                {heatColors.slice(-120).map((row) => (
                  <div
                    key={row.date}
                    title={`${row.date}: present ${row.present}, absent ${row.absent}, late ${row.late}`}
                    className="h-4 w-4 rounded-sm border border-border/50"
                    style={{
                      backgroundColor: `rgba(34, 197, 94, ${0.15 + row.intensity * 0.85})`,
                    }}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Darker green ≈ higher recorded attendance volume that day.
              </p>
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Headcount trend</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">Active employees (hire date on or before month end).</p>
              <div className="flex items-end gap-1 h-36">
                {headcount.map((h) => (
                  <div key={h.month} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <div
                      className="w-full rounded-t bg-primary/80 transition-all"
                      style={{ height: `${(h.activeUsers / maxHc) * 100}%`, minHeight: h.activeUsers ? 4 : 0 }}
                      title={`${h.month}: ${h.activeUsers}`}
                    />
                    <span className="text-[9px] text-muted-foreground truncate w-full text-center">
                      {h.month.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

export default function AnalyticsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <AnalyticsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
