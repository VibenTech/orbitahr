"use client"

import { useEffect, useState } from "react"
import { apiClient } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function LeaveTeamCalendar() {
  const [events, setEvents] = useState<
    Array<{
      id: string
      employeeName: string
      leaveType: string
      startDate: string
      endDate: string
      departmentName?: string | null
    }>
  >([])
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const to = new Date()
    const from = new Date()
    from.setMonth(from.getMonth() - 1)
    to.setMonth(to.getMonth() + 2)
    void apiClient
      .getLeaveCalendar({
        from: from.toISOString(),
        to: to.toISOString(),
      })
      .then((r) => {
        if (r.success && r.data?.events) setEvents(r.data.events)
        else setErr(r.message || "Could not load calendar")
      })
      .catch(() => setErr("Could not load calendar"))
  }, [])

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Time-off calendar</CardTitle>
        <p className="text-sm text-muted-foreground">
          Approved leave overlapping the selected window (scope follows your role).
        </p>
      </CardHeader>
      <CardContent>
        {err && <p className="text-destructive text-sm">{err}</p>}
        {!events.length && !err && (
          <p className="text-sm text-muted-foreground">No approved leave in this period.</p>
        )}
        <ul className="text-sm space-y-2 max-h-72 overflow-y-auto">
          {events.map((e) => (
            <li key={e.id} className="border-b border-border/60 pb-2">
              <span className="font-medium">{e.employeeName}</span>
              {e.departmentName ? (
                <span className="text-muted-foreground"> · {e.departmentName}</span>
              ) : null}
              <br />
              <span className="text-muted-foreground">
                {e.leaveType} · {new Date(e.startDate).toLocaleDateString()} –{" "}
                {new Date(e.endDate).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
