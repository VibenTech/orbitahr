
"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
  ArrowLeft, 
  Edit, 
  Trash2, 
  Users, 
  Calendar, 
  MapPin, 
  DollarSign,
  Clock,
  User,
  Mail,
  Phone,
  FileText,
  Star,
  Eye,
  CheckCircle,
  XCircle,
  RefreshCw
} from "lucide-react"
import { useJob, useDeleteJob, useUpdateJobApplication } from "@/lib/hooks/use-jobs"
import { useUser } from "@/lib/stores/auth-store"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { toast } from "sonner"
import { formatDate } from "@/lib/attendance"
import Link from "next/link"

export default function JobDetailPage() {
  const params = useParams()
  const router = useRouter()
  const user = useUser()
  const jobId = params.id as string

  const { data: job, isLoading, error } = useJob(jobId)
  const deleteJobMutation = useDeleteJob()
  const updateApplicationMutation = useUpdateJobApplication()

  const [activeTab, setActiveTab] = useState("overview")
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const handleDeleteJob = async () => {
    try {
      await deleteJobMutation.mutateAsync(jobId)
      toast.success("Job deleted successfully")
      setShowDeleteDialog(false)
      router.push("/jobs")
    } catch (error) {
      toast.error("Failed to delete job")
    }
  }

  const handleApplicationStatusChange = async (applicationId: string, status: string) => {
    try {
      await updateApplicationMutation.mutateAsync({
        id: applicationId,
        data: { status: status as any }
      })
      toast.success("Application status updated")
    } catch (error) {
      toast.error("Failed to update application status")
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

  const getApplicationStatusBadge = (status: string) => {
    switch (status) {
      case 'APPLIED':
        return <Badge className="bg-blue-100 text-blue-800">Applied</Badge>
      case 'REVIEWED':
        return <Badge className="bg-purple-100 text-purple-800">Reviewed</Badge>
      case 'SHORTLISTED':
        return <Badge className="bg-green-100 text-green-800">Shortlisted</Badge>
      case 'INTERVIEW_SCHEDULED':
        return <Badge className="bg-orange-100 text-orange-800">Interview Scheduled</Badge>
      case 'INTERVIEWED':
        return <Badge className="bg-indigo-100 text-indigo-800">Interviewed</Badge>
      case 'OFFERED':
        return <Badge className="bg-emerald-100 text-emerald-800">Offered</Badge>
      case 'ACCEPTED':
        return <Badge className="bg-green-100 text-green-800">Accepted</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>
      case 'WITHDRAWN':
        return <Badge className="bg-gray-100 text-gray-800">Withdrawn</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <BrandSpinner />
          <p className="text-muted-foreground">Loading job details...</p>
        </div>
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Job not found</div>
          <p className="text-muted-foreground">The job you're looking for doesn't exist or has been removed</p>
          <Link href="/jobs">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Jobs
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  // Ensure job has the required properties with fallbacks
  const jobWithDefaults = {
    ...job,
    _count: job._count || { applications: 0, interviews: 0 },
    applications: (job as any).applications || [],
    interviews: (job as any).interviews || []
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/jobs">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
              {getStatusBadge(job.status)}
              {getTypeBadge(job.type)}
            </div>
            <p className="text-muted-foreground">
              {job.department} • {job.location || 'Remote'} • Created {formatDate(job.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {(user?.role === 'ADMIN' || user?.role === 'HR') && (
            <>
              <Link href={`/jobs/${job.id}/edit`}>
                <Button variant="outline">
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(true)}
                disabled={deleteJobMutation.isPending}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Job Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Applications</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jobWithDefaults._count.applications}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Interviews</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jobWithDefaults._count.interviews}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Posted</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {job.postedDate ? formatDate(job.postedDate) : 'Not posted'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deadline</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {job.deadline ? formatDate(job.deadline) : 'No deadline'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Job Details Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="applications">Applications ({jobWithDefaults._count.applications})</TabsTrigger>
          <TabsTrigger value="interviews">Interviews ({jobWithDefaults._count.interviews})</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Job Description</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose max-w-none">
                    <p className="whitespace-pre-wrap">{job.description}</p>
                  </div>
                </CardContent>
              </Card>

              {job.requirements && (
                <Card>
                  <CardHeader>
                    <CardTitle>Requirements</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="prose max-w-none">
                      <p className="whitespace-pre-wrap">{job.requirements}</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {job.benefits && (
                <Card>
                  <CardHeader>
                    <CardTitle>Benefits</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="prose max-w-none">
                      <p className="whitespace-pre-wrap">{job.benefits}</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Job Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>{job.location || 'Remote'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{job.experienceLevel || 'Any Level'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {job.salaryRange || 
                       (job.salaryMin && job.salaryMax ? 
                        `$${job.salaryMin.toLocaleString()} - $${job.salaryMax.toLocaleString()}` : 
                        'Salary not specified'
                       )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{job.isRemote ? 'Remote work allowed' : 'On-site only'}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Created By</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{job.createdBy.firstName} {job.createdBy.lastName}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{job.createdBy.email}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Applications Tab */}
        <TabsContent value="applications">
          <Card>
            <CardHeader>
              <CardTitle>Job Applications</CardTitle>
              <CardDescription>
                {jobWithDefaults._count.applications} applications received
              </CardDescription>
            </CardHeader>
            <CardContent>
              {jobWithDefaults.applications.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No applications yet</h3>
                  <p className="text-muted-foreground">Applications will appear here when candidates apply</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {jobWithDefaults.applications.map((application: any) => (
                    <Card key={application.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{application.candidateName}</h3>
                              {getApplicationStatusBadge(application.status)}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              <span>{application.candidateEmail}</span>
                            </div>
                            {application.candidatePhone && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Phone className="h-3 w-3" />
                                <span>{application.candidatePhone}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>Applied {formatDate(application.appliedDate)}</span>
                            </div>
                            {application.experience && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <User className="h-3 w-3" />
                                <span>{application.experience} years experience</span>
                              </div>
                            )}
                            {application.rating && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Star className="h-3 w-3" />
                                <span>{application.rating}/5 rating</span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center space-x-2">
                            {application.resume && (
                              <Button variant="outline" size="sm">
                                <FileText className="mr-2 h-3 w-3" />
                                Resume
                              </Button>
                            )}
                            <Button variant="outline" size="sm">
                              <Eye className="mr-2 h-3 w-3" />
                              View
                            </Button>
                            {(user?.role === 'ADMIN' || user?.role === 'HR' || user?.role === 'MANAGER') && (
                              <div className="flex items-center space-x-1">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApplicationStatusChange(application.id, 'SHORTLISTED')}
                                  disabled={updateApplicationMutation.isPending}
                                >
                                  <CheckCircle className="mr-2 h-3 w-3" />
                                  Shortlist
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApplicationStatusChange(application.id, 'REJECTED')}
                                  disabled={updateApplicationMutation.isPending}
                                >
                                  <XCircle className="mr-2 h-3 w-3" />
                                  Reject
                                </Button>
                              </div>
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

        {/* Interviews Tab */}
        <TabsContent value="interviews">
          <Card>
            <CardHeader>
              <CardTitle>Interviews</CardTitle>
              <CardDescription>
                {jobWithDefaults._count.interviews} interviews scheduled
              </CardDescription>
            </CardHeader>
            <CardContent>
              {jobWithDefaults.interviews.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No interviews scheduled</h3>
                  <p className="text-muted-foreground">Schedule interviews for shortlisted candidates</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {jobWithDefaults.interviews.map((interview: any) => (
                    <Card key={interview.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{interview.application.candidateName}</h3>
                              <Badge variant="outline">{interview.type}</Badge>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(interview.scheduledDate)} at {interview.scheduledTime}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <User className="h-3 w-3" />
                              <span>Interviewer: {interview.interviewer}</span>
                            </div>
                            {interview.location && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <MapPin className="h-3 w-3" />
                                <span>{interview.location}</span>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button variant="outline" size="sm">
                              <Eye className="mr-2 h-3 w-3" />
                              View
                            </Button>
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

        {/* Details Tab */}
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle>Job Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Job ID</Label>
                  <p className="text-sm text-muted-foreground">{job.id}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <p className="text-sm text-muted-foreground">{job.status}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Type</Label>
                  <p className="text-sm text-muted-foreground">{job.type}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Department</Label>
                  <p className="text-sm text-muted-foreground">{job.department}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Location</Label>
                  <p className="text-sm text-muted-foreground">{job.location || 'Remote'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Experience Level</Label>
                  <p className="text-sm text-muted-foreground">{job.experienceLevel || 'Any Level'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Remote Work</Label>
                  <p className="text-sm text-muted-foreground">{job.isRemote ? 'Yes' : 'No'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Active</Label>
                  <p className="text-sm text-muted-foreground">{job.isActive ? 'Yes' : 'No'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Created</Label>
                  <p className="text-sm text-muted-foreground">{formatDate(job.createdAt)}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Last Updated</Label>
                  <p className="text-sm text-muted-foreground">{formatDate(job.updatedAt)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete job?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{job.title}" and its related hiring data.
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
