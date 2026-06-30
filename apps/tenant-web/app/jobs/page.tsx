"use client"

import { useState } from "react"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { 
  Plus, 
  Search, 
  Filter, 
  Briefcase, 
  Users, 
  Calendar, 
  TrendingUp,
  Eye,
  Edit,
  Trash2,
  RefreshCw
} from "lucide-react"
import { useJobs, useJobStats, useDeleteJob } from "@/lib/hooks/use-jobs"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import { toast } from "sonner"
import { formatDate } from "@/lib/format-date"
import Link from "next/link"
import { JobsCareerApiPanel } from "@/components/jobs/jobs-career-api-panel"
import { useTranslation } from "react-i18next"

export default function JobsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 300)
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [activeTab, setActiveTab] = useState("all")
  const [jobToDelete, setJobToDelete] = useState<{ id: string; title: string } | null>(null)

  // Fetch jobs with filters
  const { data: jobs = [], isLoading: jobsLoading, error: jobsError } = useJobs({
    status: statusFilter === "all" ? undefined : statusFilter,
    type: typeFilter === "all" ? undefined : typeFilter,
  })

  // Fetch job statistics
  const { data: stats, isLoading: statsLoading } = useJobStats()

  // Delete job mutation
  const deleteJobMutation = useDeleteJob()

  // Filter jobs based on debounced search term
  const filteredJobs = jobs.filter(job =>
    job.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
    job.department.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
    job.description.toLowerCase().includes(debouncedSearch.toLowerCase())
  )

  // Categorize jobs
  const publishedJobs = filteredJobs.filter(job => job.status === 'PUBLISHED')
  const draftJobs = filteredJobs.filter(job => job.status === 'DRAFT')
  const closedJobs = filteredJobs.filter(job => job.status === 'CLOSED')

  const handleDeleteJob = async () => {
    if (!jobToDelete) return

    try {
      await deleteJobMutation.mutateAsync(jobToDelete.id)
      toast.success(t("jobs.list.toast_deleted"))
      setJobToDelete(null)
    } catch (error) {
      toast.error(t("jobs.list.toast_delete_failed"))
    }
  }

  const getStatusBadge = (status: string) => {
    const label = t(`jobs.list.status.${status}`, { defaultValue: status })
    switch (status) {
      case 'PUBLISHED':
        return <Badge className="bg-green-100 text-green-800">{label}</Badge>
      case 'DRAFT':
        return <Badge className="bg-yellow-100 text-yellow-800">{label}</Badge>
      case 'CLOSED':
        return <Badge className="bg-gray-100 text-gray-800">{label}</Badge>
      case 'CANCELLED':
        return <Badge className="bg-red-100 text-red-800">{label}</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{label}</Badge>
    }
  }

  const getTypeBadge = (type: string) => {
    const label = t(`jobs.list.type.${type}`, { defaultValue: type })
    return <Badge variant="outline">{label}</Badge>
  }

  if (jobsLoading || statsLoading) {
    return <ListPageSkeleton statCount={4} rows={6} cols={5} />
  }

  if (jobsError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t("jobs.list.failed_load")}</div>
          <p className="text-muted-foreground">{t("jobs.list.try_again")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pt-2 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            {t("jobs.list.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("jobs.list.subtitle")}
          </p>
        </div>
        {hasPermission('jobs:create') && (
          <Link href="/jobs/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("jobs.list.create_job")}
            </Button>
          </Link>
        )}
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("jobs.list.stats.total")}</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalJobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("jobs.list.stats.published")}</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.publishedJobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("jobs.list.stats.applications")}</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalApplications}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("jobs.list.stats.pending")}</CardTitle>
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pendingApplications}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t("jobs.list.stats.interviews")}</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.scheduledInterviews}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      {activeTab !== "setting" && (
        <Card>
          <CardHeader>
            <CardTitle>{t("jobs.list.filters")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder={t("jobs.list.search_placeholder")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder={t("jobs.list.status_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("jobs.list.all_status")}</SelectItem>
                  <SelectItem value="PUBLISHED">{t("jobs.list.status.PUBLISHED")}</SelectItem>
                  <SelectItem value="DRAFT">{t("jobs.list.status.DRAFT")}</SelectItem>
                  <SelectItem value="CLOSED">{t("jobs.list.status.CLOSED")}</SelectItem>
                  <SelectItem value="CANCELLED">{t("jobs.list.status.CANCELLED")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder={t("jobs.list.type_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("jobs.list.all_types")}</SelectItem>
                  <SelectItem value="FULL_TIME">{t("jobs.list.type.FULL_TIME")}</SelectItem>
                  <SelectItem value="PART_TIME">{t("jobs.list.type.PART_TIME")}</SelectItem>
                  <SelectItem value="CONTRACT">{t("jobs.list.type.CONTRACT")}</SelectItem>
                  <SelectItem value="INTERNSHIP">{t("jobs.list.type.INTERNSHIP")}</SelectItem>
                  <SelectItem value="FREELANCE">{t("jobs.list.type.FREELANCE")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Jobs Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-5 min-w-[500px] w-full">
            <TabsTrigger value="all">{t("jobs.list.tabs.all", { count: filteredJobs.length })}</TabsTrigger>
            <TabsTrigger value="published">{t("jobs.list.tabs.published", { count: publishedJobs.length })}</TabsTrigger>
            <TabsTrigger value="draft">{t("jobs.list.tabs.draft", { count: draftJobs.length })}</TabsTrigger>
            <TabsTrigger value="closed">{t("jobs.list.tabs.closed", { count: closedJobs.length })}</TabsTrigger>
            <TabsTrigger value="setting">{t("jobs.list.tabs.setting")}</TabsTrigger>
          </TabsList>
        </div>

        {/* All Jobs Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.list.all_jobs")}</CardTitle>
              <CardDescription>
                {t("jobs.list.jobs_found", { count: filteredJobs.length })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.list.no_jobs")}</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchTerm || statusFilter !== "all" || typeFilter !== "all"
                      ? t("jobs.list.adjust_filters")
                      : t("jobs.list.get_started")
                    }
                  </p>
                  {(user?.role === 'ADMIN' || user?.role === 'HR') && (
                    <Link href="/jobs/create">
                      <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        {t("jobs.list.create_job")}
                      </Button>
                    </Link>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{job.title}</h3>
                              {getStatusBadge(job.status)}
                              {getTypeBadge(job.type)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.department} • {job.location || t("jobs.list.remote")} • {job.experienceLevel || t("jobs.list.any_level")}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.salaryRange || (job.salaryMin && job.salaryMax ? `$${job.salaryMin.toLocaleString()} - $${job.salaryMax.toLocaleString()}` : t("jobs.list.salary_not_specified"))}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {t("jobs.list.created_by", { name: `${job.createdBy.firstName} ${job.createdBy.lastName}`, date: formatDate(job.createdAt) })}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{t("jobs.list.applications", { count: job._count.applications })}</span>
                              <span>{t("jobs.list.interviews", { count: job._count.interviews })}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.list.view")}
                              </Button>
                            </Link>
                            {hasPermission("jobs:edit") && (
                              <Link href={`/jobs/${job.id}/edit`}>
                                <Button variant="outline" size="sm">
                                  <Edit className="mr-2 h-3 w-3" />
                                  {t("jobs.list.edit")}
                                </Button>
                              </Link>
                            )}
                            {hasPermission("jobs:delete") && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setJobToDelete({ id: job.id, title: job.title })}
                                disabled={deleteJobMutation.isPending}
                              >
                                <Trash2 className="mr-2 h-3 w-3" />
                                {t("jobs.list.delete")}
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Published Jobs Tab */}
        <TabsContent value="published">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.list.published_jobs")}</CardTitle>
              <CardDescription>
                {t("jobs.list.published_count", { count: publishedJobs.length })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {publishedJobs.length === 0 ? (
                <div className="text-center py-8">
                  <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.list.no_published")}</h3>
                  <p className="text-muted-foreground">{t("jobs.list.publish_hint")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {publishedJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{job.title}</h3>
                              {getTypeBadge(job.type)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.department} • {job.location || t("jobs.list.remote")}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{t("jobs.list.applications", { count: job._count.applications })}</span>
                              <span>{t("jobs.list.interviews", { count: job._count.interviews })}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.list.view")}
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Draft Jobs Tab */}
        <TabsContent value="draft">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.list.draft_jobs")}</CardTitle>
              <CardDescription>
                {t("jobs.list.draft_count", { count: draftJobs.length })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {draftJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Edit className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.list.no_drafts")}</h3>
                  <p className="text-muted-foreground">{t("jobs.list.draft_hint")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {draftJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{job.title}</h3>
                              {getTypeBadge(job.type)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.department} • {job.location || t("jobs.list.remote")}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {t("jobs.list.created", { date: formatDate(job.createdAt) })}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.list.view")}
                              </Button>
                            </Link>
                            {(user?.role === 'ADMIN' || user?.role === 'HR') && (
                              <Link href={`/jobs/${job.id}/edit`}>
                                <Button variant="outline" size="sm">
                                  <Edit className="mr-2 h-3 w-3" />
                                  {t("jobs.list.edit")}
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Closed Jobs Tab */}
        <TabsContent value="closed">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.list.closed_jobs")}</CardTitle>
              <CardDescription>
                {t("jobs.list.closed_count", { count: closedJobs.length })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {closedJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Filter className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.list.no_closed")}</h3>
                  <p className="text-muted-foreground">{t("jobs.list.closed_hint")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {closedJobs.map((job) => (
                    <Card key={job.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{job.title}</h3>
                              {getTypeBadge(job.type)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.department} • {job.location || t("jobs.list.remote")}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{t("jobs.list.applications", { count: job._count.applications })}</span>
                              <span>{t("jobs.list.interviews", { count: job._count.interviews })}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.list.view")}
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Setting Tab */}
        <TabsContent value="setting">
          <JobsCareerApiPanel />
        </TabsContent>
      </Tabs>
      <AlertDialog open={!!jobToDelete} onOpenChange={(open) => !open && setJobToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("jobs.list.delete_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("jobs.list.delete_desc", { title: jobToDelete?.title })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteJobMutation.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                handleDeleteJob()
              }}
              disabled={deleteJobMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteJobMutation.isPending ? t("jobs.list.deleting") : t("jobs.list.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
