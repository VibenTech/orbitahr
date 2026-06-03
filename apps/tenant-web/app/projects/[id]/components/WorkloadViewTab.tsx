"use client"

import { useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, User, AlertTriangle, CheckCircle, Clock } from "lucide-react"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
  storyPoints?: number | null
  users?: { user: { id: string; firstName: string; lastName: string } }[]
}

interface WorkloadViewTabProps {
  tasks: ApiTask[]
  availableAssignees?: { id: string; name: string }[]
}

export function WorkloadViewTab({ tasks, availableAssignees = [] }: WorkloadViewTabProps) {
  // Map tasks to assignees
  const assigneeWorkloads = useMemo(() => {
    return availableAssignees.map(user => {
      const userTasks = tasks.filter(t => t.users?.some((u: any) => u.user.id === user.id))
      const totalPoints = userTasks.reduce((acc, t) => acc + (t.storyPoints || 2), 0)

      // Define workload status
      let status: "underloaded" | "optimal" | "overloaded" = "optimal"
      if (totalPoints > 8) status = "overloaded"
      else if (totalPoints < 3) status = "underloaded"

      return {
        ...user,
        tasks: userTasks,
        totalPoints,
        status
      }
    })
  }, [tasks, availableAssignees])

  return (
    <Card className="border border-border/60 bg-white/40 dark:bg-zinc-950/20 backdrop-blur-sm shadow-sm overflow-hidden">
      <CardContent className="p-4 space-y-6">
        {/* Header Summary */}
        <div className="flex items-center justify-between border-b border-border/40 pb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-500/10 rounded-lg flex items-center justify-center text-indigo-600">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground">Team Bandwidth Monitor</h4>
              <p className="text-[10px] text-muted-foreground">Optimal balance threshold: 3 - 8 Story Points per sprint.</p>
            </div>
          </div>
        </div>

        {/* Members Workload List */}
        <div className="space-y-4">
          {assigneeWorkloads.map(member => {
            // Status styling variables
            const statusConfig = {
              underloaded: {
                label: "Under Capacity",
                colorClass: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800/40 dark:text-zinc-300",
                barColor: "bg-zinc-300 dark:bg-zinc-700",
                indicator: <Clock className="w-3.5 h-3.5" />
              },
              optimal: {
                label: "Optimal Load",
                colorClass: "bg-green-100 text-green-700 dark:bg-green-950/20 dark:text-green-400",
                barColor: "bg-green-500",
                indicator: <CheckCircle className="w-3.5 h-3.5" />
              },
              overloaded: {
                label: "Over Capacity",
                colorClass: "bg-red-100 text-red-700 dark:bg-red-950/20 dark:text-red-400 border border-red-500/20 animate-pulse",
                barColor: "bg-red-500",
                indicator: <AlertTriangle className="w-3.5 h-3.5" />
              }
            }[member.status]

            return (
              <div key={member.id} className="grid grid-cols-1 md:grid-cols-12 items-center gap-4 p-3 rounded-xl border border-border/40 hover:border-primary/20 hover:bg-muted/10 transition-all">
                {/* Member Profile */}
                <div className="md:col-span-3 flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {member.name.split(" ").map(n => n[0]).join("")}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{member.name}</p>
                    <span className="text-[9px] text-muted-foreground">Team Member</span>
                  </div>
                </div>

                {/* Capacity Level Slider */}
                <div className="md:col-span-5 space-y-1.5">
                  <div className="flex justify-between text-[10px] text-muted-foreground font-semibold">
                    <span>Allocated Load</span>
                    <span className="text-foreground">{member.totalPoints} SP ({member.tasks.length} tasks)</span>
                  </div>
                  <div className="w-full h-2 bg-muted/60 dark:bg-zinc-800/40 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all ${statusConfig.barColor}`} 
                      style={{ width: `${Math.min((member.totalPoints / 12) * 100, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Capacity Badging */}
                <div className="md:col-span-4 flex justify-end">
                  <Badge className={`text-[10px] font-bold uppercase rounded-lg px-2 py-0.5 border-none shadow-sm flex items-center gap-1 ${statusConfig.colorClass}`}>
                    {statusConfig.indicator}
                    <span>{statusConfig.label}</span>
                  </Badge>
                </div>
              </div>
            )
          })}

          {availableAssignees.length === 0 && (
            <div className="text-center py-6 text-muted-foreground text-xs italic">
              No team members assigned to monitor.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
