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
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { toast } from "sonner"
import { formatDate } from "@/lib/format-date"
import Link from "next/link"
import { JobsCareerApiPanel } from "@/components/jobs/jobs-career-api-panel"

export default function JobsPage() {
  const user = useUser()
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
      toast.success("Job deleted successfully")
      setJobToDelete(null)
    } catch (error) {
      toast.error("Failed to delete job")
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return <Badge className="bg-green-100 text-green-800">Published</Badge>
      case 'DRAFT':
        return <Badge className="bg-yellow-100 text-yellow-800">Draft</Badge>
      case 'CLOSED':
        return <Badge className="bg-gray-100 text-gray-800">Closed</Badge>
      case 'CANCELLED':
        return <Badge className="bg-red-100 text-red-800">Cancelled</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'FULL_TIME':
        return <Badge variant="outline">Full Time</Badge>
      case 'PART_TIME':
        return <Badge variant="outline">Part Time</Badge>
      case 'CONTRACT':
        return <Badge variant="outline">Contract</Badge>
      case 'INTERNSHIP':
        return <Badge variant="outline">Internship</Badge>
      case 'FREELANCE':
        return <Badge variant="outline">Freelance</Badge>
      default:
        return <Badge variant="outline">{type}</Badge>
    }
  }

  if (jobsLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <BrandSpinner />
          <p className="text-muted-foreground">Loading jobs...</p>
        </div>
      </div>
    )
  }

  if (jobsError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load jobs</div>
          <p className="text-muted-foreground">Please try again later</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Management</h1>
          <p className="text-muted-foreground">
            Manage job postings, applications, and interviews
          </p>
        </div>
        {(user?.role === 'ADMIN' || user?.role === 'HR') && (
          <Link href="/jobs/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Job
            </Button>
          </Link>
        )}
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalJobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Published</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.publishedJobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Applications</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalApplications}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pendingApplications}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Interviews</CardTitle>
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
            <CardTitle>Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search jobs..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="FULL_TIME">Full Time</SelectItem>
                  <SelectItem value="PART_TIME">Part Time</SelectItem>
                  <SelectItem value="CONTRACT">Contract</SelectItem>
                  <SelectItem value="INTERNSHIP">Internship</SelectItem>
                  <SelectItem value="FREELANCE">Freelance</SelectItem>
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
            <TabsTrigger value="all">All Jobs ({filteredJobs.length})</TabsTrigger>
            <TabsTrigger value="published">Published ({publishedJobs.length})</TabsTrigger>
            <TabsTrigger value="draft">Draft ({draftJobs.length})</TabsTrigger>
            <TabsTrigger value="closed">Closed ({closedJobs.length})</TabsTrigger>
            <TabsTrigger value="setting">Setting</TabsTrigger>
          </TabsList>
        </div>

        {/* All Jobs Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All Jobs</CardTitle>
              <CardDescription>
                {filteredJobs.length} jobs found
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No jobs found</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchTerm || statusFilter !== "all" || typeFilter !== "all"
                      ? "Try adjusting your search criteria"
                      : "Get started by creating your first job posting"
                    }
                  </p>
                  {(user?.role === 'ADMIN' || user?.role === 'HR') && (
                    <Link href="/jobs/create">
                      <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Job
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
                              {job.department} • {job.location || 'Remote'} • {job.experienceLevel || 'Any Level'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {job.salaryRange || (job.salaryMin && job.salaryMax ? `$${job.salaryMin.toLocaleString()} - $${job.salaryMax.toLocaleString()}` : 'Salary not specified')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Created by {job.createdBy.firstName} {job.createdBy.lastName} • {formatDate(job.createdAt)}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{job._count.applications} applications</span>
                              <span>{job._count.interviews} interviews</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                View
                              </Button>
                            </Link>
                            {(user?.role === 'ADMIN' || user?.role === 'HR') && (
                              <>
                                <Link href={`/jobs/${job.id}/edit`}>
                                  <Button variant="outline" size="sm">
                                    <Edit className="mr-2 h-3 w-3" />
                                    Edit
                                  </Button>
                                </Link>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setJobToDelete({ id: job.id, title: job.title })}
                                  disabled={deleteJobMutation.isPending}
                                >
                                  <Trash2 className="mr-2 h-3 w-3" />
                                  Delete
                                </Button>
                              </>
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
              <CardTitle>Published Jobs</CardTitle>
              <CardDescription>
                {publishedJobs.length} published jobs
              </CardDescription>
            </CardHeader>
            <CardContent>
              {publishedJobs.length === 0 ? (
                <div className="text-center py-8">
                  <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No published jobs</h3>
                  <p className="text-muted-foreground">Publish your draft jobs to make them visible to candidates</p>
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
                              {job.department} • {job.location || 'Remote'}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{job._count.applications} applications</span>
                              <span>{job._count.interviews} interviews</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                View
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
              <CardTitle>Draft Jobs</CardTitle>
              <CardDescription>
                {draftJobs.length} draft jobs
              </CardDescription>
            </CardHeader>
            <CardContent>
              {draftJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Edit className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No draft jobs</h3>
                  <p className="text-muted-foreground">Create new job postings to get started</p>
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
                              {job.department} • {job.location || 'Remote'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Created {formatDate(job.createdAt)}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                View
                              </Button>
                            </Link>
                            {(user?.role === 'ADMIN' || user?.role === 'HR') && (
                              <Link href={`/jobs/${job.id}/edit`}>
                                <Button variant="outline" size="sm">
                                  <Edit className="mr-2 h-3 w-3" />
                                  Edit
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
              <CardTitle>Closed Jobs</CardTitle>
              <CardDescription>
                {closedJobs.length} closed jobs
              </CardDescription>
            </CardHeader>
            <CardContent>
              {closedJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Filter className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No closed jobs</h3>
                  <p className="text-muted-foreground">Closed jobs will appear here</p>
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
                              {job.department} • {job.location || 'Remote'}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{job._count.applications} applications</span>
                              <span>{job._count.interviews} interviews</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Link href={`/jobs/${job.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="mr-2 h-3 w-3" />
                                View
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
            <AlertDialogTitle>Delete job?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{jobToDelete?.title}" and its related hiring data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteJobMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                handleDeleteJob()
              }}
              disabled={deleteJobMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteJobMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
