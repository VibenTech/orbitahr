"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

function AnalyticsContent() {
  const [data, setData] = useState<any>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void apiClient.getAnalyticsSummary().then((r) => {
      if (r.success) setData(r.data)
      else setMsg(r.message || "Not available")
    })
  }, [])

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
                {(data.payrollCostByDepartment as any[])?.map((row: any) => (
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
              <CardTitle>Attendance heatmap (days in range)</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-2">
                {data.attendanceHeatmap?.length ?? 0} days with recorded attendance.
              </p>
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
