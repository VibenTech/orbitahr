"use client"

import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getRoleDisplayName, getRoleBadgeColor, hasPermission } from "@/lib/role-utils"
import { useHRDashboard } from "@/lib/hooks/use-dashboard"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import { 
  Users, 
  Clock, 
  DollarSign, 
  FileText,
  BarChart3,
  UserPlus,
  Calendar,
  Briefcase,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  RefreshCw
} from "lucide-react"
import Link from "next/link"
import { CelebrationsWidget } from "@/components/dashboard/celebrations-widget"

import { useTranslation } from "react-i18next"

export function HRDashboard() {
  const user = useUser()
  const { t } = useTranslation()
  const { data: dashboardData, isLoading: loading, error, refetch } = useHRDashboard()

  if (!user) return null

  if (loading) {
    return <DashboardSkeleton />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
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
  const recentHRActivities = dashboardData?.recentActivities || []

  const departmentStats = dashboardData?.additionalData?.departmentStats || []

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'success': return <div className="w-2 h-2 bg-green-500 rounded-full"></div>
      case 'warning': return <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
      case 'error': return <div className="w-2 h-2 bg-red-500 rounded-full"></div>
      default: return <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t("dashboard.hr_title")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t("dashboard.welcome_back", { name: user.firstName })} {t("dashboard.hr_overview")}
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
            <CardTitle className="text-sm font-medium">{t("dashboard.total_employees")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.totalEmployees}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.new_this_month", { count: stats.newHires })}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.attendance_rate")}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.attendanceRate}%</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.company_wide_average")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.pending_leaves")}</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.pendingLeaves}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.require_approval")}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dashboard.active_job_postings")}</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.activeJobPostings}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("dashboard.currently_recruiting")}
            </p>
          </CardContent>
        </Card>
      </div>


      {/* Recent Activity & Department Overview */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              {t("dashboard.recent_hr_activities")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentHRActivities.map((activity: any) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  {getActivityIcon(activity.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">
                      {activity.user} • {activity.department} • {activity.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              {t("dashboard.department_overview")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {departmentStats.length === 0 ? (
                <div className="text-sm text-muted-foreground">{t("dashboard.no_department_data")}</div>
              ) : departmentStats.slice(0, 6).map((dept: any, index: number) => (
                <div
                  key={dept.id ?? dept.name ?? `dept-${index}`}
                  className="flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium">{dept.name}</p>
                    <p className="text-xs text-muted-foreground">{t("dashboard.employees_count", { count: dept.employees })}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{dept.attendance}%</p>
                    <p className="text-xs text-muted-foreground">{t("dashboard.attendance_label")}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* HR Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              {t("dashboard.payroll_status")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.payrollProcessed}%</div>
              <p className="text-sm text-muted-foreground">{t("dashboard.processed_this_month")}</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${stats.payrollProcessed}%` }}
                ></div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              {t("dashboard.upcoming_reviews")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{stats.upcomingReviews}</div>
              <p className="text-sm text-muted-foreground">{t("dashboard.upcoming_reviews")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("dashboard.scheduled_this_month")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              {t("dashboard.pending_actions")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{stats.pendingLeaves}</div>
              <p className="text-sm text-muted-foreground">{t("dashboard.leave_requests")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("dashboard.awaiting_approval")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CelebrationsWidget />
      </div>
    </div>
  )
}
