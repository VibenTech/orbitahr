"use client"

import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getRoleDisplayName, getRoleBadgeColor, hasPermission } from "@/lib/role-utils"
import { useManagerDashboard } from "@/lib/hooks/use-dashboard"
import { useTeamMembers } from "@/lib/hooks/use-employees"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import {
  Users,
  Clock,
  FolderKanban,
  UserCheck,
  Target,
  TrendingUp,
  AlertTriangle,
  RefreshCw
} from "lucide-react"
import Link from "next/link"

import { useTranslation } from "react-i18next"

export function ManagerDashboard() {
  const user = useUser()
  const { t } = useTranslation()
  const { data: dashboardData, isLoading: loading, error, refetch } = useManagerDashboard()
  const { data: teamMembers = [] } = useTeamMembers(user?.id || "")

  if (!user) return null

  if (loading) {
    return <DashboardSkeleton />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{error.message || t("dashboard.failed_to_load")}</p>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  const stats = dashboardData?.stats || {}

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t("dashboard.manager_title")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t("dashboard.welcome_back", { name: user.firstName })} {t("dashboard.manager_overview")}
          </p>
        </div>
        <Badge variant="secondary" className={getRoleBadgeColor(user.role)}>
          {getRoleDisplayName(user.role)}
        </Badge>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.team_size")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamSize}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.direct_reports")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.team_attendance")}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamAttendance}/{stats.teamSize}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.present_today", { percentage: Math.round((stats.teamAttendance / stats.teamSize) * 100) })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.active_projects")}</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamProjects}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.deadlines_this_week", { count: stats.upcomingDeadlines })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.pending_approvals")}</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.pendingApprovals}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.requires_your_review")}
            </p>
          </CardContent>
        </Card>
      </div>


      {/* Team Members */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-primary" />
            {t("dashboard.team_members")}
          </CardTitle>
          <Link href="/team">
            <Badge variant="outline" className="cursor-pointer hover:bg-muted">{t("common.view_all")}</Badge>
          </Link>
        </CardHeader>
        <CardContent>
          {teamMembers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">{t("dashboard.no_team_members")}</p>
          ) : (
            <div className="space-y-3">
              {(teamMembers as any[]).slice(0, 6).map((member: any) => (
                <div key={member.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">
                        {member.firstName?.[0]}{member.lastName?.[0]}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">{member.firstName} {member.lastName}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.position?.title || member.role} • {member.department?.name || "—"}
                      </p>
                    </div>
                  </div>
                  <Badge className={member.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}>
                    {member.isActive ? t("dashboard.active") : t("dashboard.inactive")}
                  </Badge>
                </div>
              ))}
              {teamMembers.length > 6 && (
                <p className="text-xs text-muted-foreground text-center pt-1">
                  {t("dashboard.more_members", { count: teamMembers.length - 6 })} — <Link href="/team" className="underline">{t("common.view_all")}</Link>
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Team Performance Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            {t("dashboard.team_performance")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{stats.teamProductivity ?? 0}%</div>
              <p className="text-sm text-muted-foreground">{t("dashboard.task_completion_rate")}</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div
                  className="bg-primary h-2 rounded-full"
                  style={{ width: `${stats.teamProductivity ?? 0}%` }}
                ></div>
              </div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{stats.overdueTasks ?? 0}</div>
              <p className="text-sm text-muted-foreground">{t("dashboard.overdue_tasks")}</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div
                  className="bg-red-600 h-2 rounded-full"
                  style={{ width: `${Math.min(((stats.overdueTasks ?? 0) / 10) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
