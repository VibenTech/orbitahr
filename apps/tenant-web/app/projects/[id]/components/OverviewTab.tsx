"use client"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { AlertCircle, Calendar, CheckCircle, Clock, DollarSign, Target, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"

interface ApiTask {
  id: string
  status: string
  priority: string
  dueDate?: string
  title: string
}

interface TeamMember {
  user: { id: string; firstName: string; lastName: string; email: string; role: string }
  role: string
}

interface OverviewTabProps {
  project: any
  tasks: ApiTask[]
  teamMembers: TeamMember[]
  progress: number
  totalTasks: number
  completedTasks: number
  overdueTasks: number
}

const STATUS_COLOR: Record<string, string> = {
  PLANNING: "bg-gray-100 text-gray-800",
  ACTIVE: "bg-blue-100 text-blue-800",
  ON_HOLD: "bg-yellow-100 text-yellow-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-800",
}

const STATUS_LABEL: Record<string, string> = {
  PLANNING: "Planning",
  ACTIVE: "Active",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
}

const PRIORITY_COLOR: Record<string, string> = {
  LOW: "bg-green-100 text-green-800",
  MEDIUM: "bg-yellow-100 text-yellow-800",
  HIGH: "bg-red-100 text-red-800",
  URGENT: "bg-purple-100 text-purple-800",
}

export function OverviewTab({
  project,
  tasks,
  teamMembers,
  progress,
  totalTasks,
  completedTasks,
  overdueTasks,
}: OverviewTabProps) {
  const { t } = useTranslation()
  const pendingTasks = tasks.filter((task) => task.status === "TODO" || task.status === "IN_PROGRESS").length

  // Task breakdown by status
  const statusCounts = {
    TODO: tasks.filter((task) => task.status === "TODO").length,
    IN_PROGRESS: tasks.filter((task) => task.status === "IN_PROGRESS").length,
    REVIEW: tasks.filter((task) => task.status === "REVIEW").length,
    COMPLETED: completedTasks,
  }

  return (
    <div className="space-y-8">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="relative overflow-hidden bg-card border border-blue-500/20 dark:border-blue-500/30 rounded-xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-2">{t("projects.components.overview.progress")}</p>
                <p className="text-3xl font-bold text-foreground">{progress}%</p>
              </div>
              <div className="w-12 h-12 bg-blue-50 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-500/20 rounded-xl flex items-center justify-center">
                <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <Progress value={progress} className="mt-4 h-2 bg-blue-100 dark:bg-blue-950/40" />
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden bg-card border border-green-500/20 dark:border-green-500/30 rounded-xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-600 dark:text-green-400 mb-2">{t("projects.components.overview.completed")}</p>
                <p className="text-3xl font-bold text-foreground">{completedTasks}/{totalTasks}</p>
              </div>
              <div className="w-12 h-12 bg-green-50 dark:bg-green-950/40 border border-green-200/50 dark:border-green-500/20 rounded-xl flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden bg-card border border-red-500/20 dark:border-red-500/30 rounded-xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-red-600 dark:text-red-400 mb-2">{t("projects.components.overview.overdue")}</p>
                <p className="text-3xl font-bold text-foreground">{overdueTasks}</p>
              </div>
              <div className="w-12 h-12 bg-red-50 dark:bg-red-950/40 border border-red-200/50 dark:border-red-500/20 rounded-xl flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden bg-card border border-purple-500/20 dark:border-purple-500/30 rounded-xl shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-purple-600 dark:text-purple-400 mb-2">{t("projects.components.overview.team_members")}</p>
                <p className="text-3xl font-bold text-foreground">{teamMembers.length}</p>
              </div>
              <div className="w-12 h-12 bg-purple-50 dark:bg-purple-950/40 border border-purple-200/50 dark:border-purple-500/20 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Details + Team + Task Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Project Info */}
        <Card className="bg-card border border-border rounded-xl shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-blue-50 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-500/20 rounded-lg flex items-center justify-center">
                <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              {t("projects.components.overview.project_details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.status")}</p>
                <Badge className={STATUS_COLOR[project.status] ?? "bg-gray-100 text-gray-800"}>
                  {STATUS_LABEL[project.status] ?? project.status}
                </Badge>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.department")}</p>
                <p className="text-sm font-medium text-foreground">{project.department?.name ?? "—"}</p>
              </div>
              {project.startDate && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.start_date")}</p>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                    <p className="text-sm text-foreground">{project.startDate.slice(0, 10)}</p>
                  </div>
                </div>
              )}
              {project.endDate && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.end_date")}</p>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                    <p className="text-sm text-foreground">{project.endDate.slice(0, 10)}</p>
                  </div>
                </div>
              )}
            </div>
            {project.budget && (
              <div className="pt-3 border-t border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.budget")}</p>
                    <div className="flex items-center gap-1">
                      <DollarSign className="w-4 h-4 text-green-600" />
                      <p className="text-lg font-bold text-green-600 dark:text-green-400">${Number(project.budget).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">{t("projects.components.overview.actual_cost")}</p>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">${Number(project.actualCost || 0).toLocaleString()}</p>
                  </div>
                </div>
                
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-muted-foreground">{t("projects.components.overview.budget_utilization")}</span>
                    <span className={cn(
                      (project.actualCost / project.budget) > 0.9 ? "text-red-600" : "text-blue-600"
                    )}>
                      {((project.actualCost / project.budget) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <Progress 
                    value={Math.min((project.actualCost / project.budget) * 100, 100)} 
                    className="h-2 bg-muted"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                   <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                   <p className="text-xs text-muted-foreground">
                     <span className="font-semibold text-foreground">{project.totalLoggedHours || 0}h</span> logged total
                   </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Members */}
        <Card className="bg-card border border-border rounded-xl shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-purple-50 dark:bg-purple-950/40 border border-purple-200/50 dark:border-purple-500/20 rounded-lg flex items-center justify-center">
                <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
              {t("projects.components.overview.team")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {teamMembers.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">{t("projects.components.overview.no_members")}</p>
            ) : (
              <div className="space-y-3">
                {teamMembers.map((m) => (
                  <div key={m.user.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50">
                    <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {m.user.firstName[0]}{m.user.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {m.user.firstName} {m.user.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{m.user.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task Breakdown */}
        <Card className="bg-card border border-border rounded-xl shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-orange-50 dark:bg-orange-950/40 border border-orange-200/50 dark:border-orange-500/20 rounded-lg flex items-center justify-center">
                <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              </div>
              Task Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "To Do", count: statusCounts.TODO, color: "bg-gray-400" },
                { label: "In Progress", count: statusCounts.IN_PROGRESS, color: "bg-blue-500" },
                { label: "In Review", count: statusCounts.REVIEW, color: "bg-yellow-500" },
                { label: "Completed", count: statusCounts.COMPLETED, color: "bg-green-500" },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${row.color} shrink-0`} />
                  <span className="text-sm text-muted-foreground flex-1">{row.label}</span>
                  <span className="text-sm font-semibold text-foreground">{row.count}</span>
                  <div className="w-20 bg-muted rounded-full h-1.5">
                    <div
                      className={`h-1.5 rounded-full ${row.color}`}
                      style={{ width: totalTasks > 0 ? `${(row.count / totalTasks) * 100}%` : "0%" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
