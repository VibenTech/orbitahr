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
        <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-blue-50 to-blue-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-700 mb-2">{t("projects.components.overview.progress")}</p>
                <p className="text-3xl font-bold text-blue-900">{progress}%</p>
              </div>
              <div className="w-12 h-12 bg-blue-200 rounded-xl flex items-center justify-center">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <Progress value={progress} className="mt-4 h-2 bg-blue-200" />
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-green-50 to-green-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-700 mb-2">{t("projects.components.overview.completed")}</p>
                <p className="text-3xl font-bold text-green-900">{completedTasks}/{totalTasks}</p>
              </div>
              <div className="w-12 h-12 bg-green-200 rounded-xl flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-red-50 to-red-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-red-700 mb-2">{t("projects.components.overview.overdue")}</p>
                <p className="text-3xl font-bold text-red-900">{overdueTasks}</p>
              </div>
              <div className="w-12 h-12 bg-red-200 rounded-xl flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 shadow-lg bg-gradient-to-br from-purple-50 to-purple-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-purple-700 mb-2">{t("projects.components.overview.team_members")}</p>
                <p className="text-3xl font-bold text-purple-900">{teamMembers.length}</p>
              </div>
              <div className="w-12 h-12 bg-purple-200 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Details + Team + Task Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Project Info */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Target className="w-4 h-4 text-blue-600" />
              </div>
              {t("projects.components.overview.project_details")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.status")}</p>
                <Badge className={STATUS_COLOR[project.status] ?? "bg-gray-100 text-gray-800"}>
                  {STATUS_LABEL[project.status] ?? project.status}
                </Badge>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.department")}</p>
                <p className="text-sm font-medium">{project.department?.name ?? "—"}</p>
              </div>
              {project.startDate && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.start_date")}</p>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <p className="text-sm">{project.startDate.slice(0, 10)}</p>
                  </div>
                </div>
              )}
              {project.endDate && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.end_date")}</p>
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <p className="text-sm">{project.endDate.slice(0, 10)}</p>
                  </div>
                </div>
              )}
            </div>
            {project.budget && (
              <div className="pt-3 border-t border-gray-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.budget")}</p>
                    <div className="flex items-center gap-1">
                      <DollarSign className="w-4 h-4 text-green-600" />
                      <p className="text-lg font-bold text-green-700">${Number(project.budget).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-xs font-medium text-gray-500">{t("projects.components.overview.actual_cost")}</p>
                    <p className="text-lg font-bold text-blue-700">${Number(project.actualCost || 0).toLocaleString()}</p>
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
                    className="h-2 bg-gray-100"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                   <Clock className="w-3.5 h-3.5 text-gray-400" />
                   <p className="text-xs text-gray-500">
                     <span className="font-semibold text-gray-700">{project.totalLoggedHours || 0}h</span> logged total
                   </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Members */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <Users className="w-4 h-4 text-purple-600" />
              </div>
              {t("projects.components.overview.team")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {teamMembers.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">{t("projects.components.overview.no_members")}</p>
            ) : (
              <div className="space-y-3">
                {teamMembers.map((m) => (
                  <div key={m.user.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                    <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {m.user.firstName[0]}{m.user.lastName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {m.user.firstName} {m.user.lastName}
                      </p>
                      <p className="text-xs text-gray-500 truncate">{m.user.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Task Breakdown */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                <Clock className="w-4 h-4 text-orange-600" />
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
                  <span className="text-sm text-gray-700 flex-1">{row.label}</span>
                  <span className="text-sm font-semibold text-gray-900">{row.count}</span>
                  <div className="w-20 bg-gray-100 rounded-full h-1.5">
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
