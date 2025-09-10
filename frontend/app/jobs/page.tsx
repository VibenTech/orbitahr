"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Briefcase,
  Eye,
  Plus,
  Search,
  Filter,
  MapPin,
  Clock,
  DollarSign,
  Calendar,
  FileText,
  UserCheck,
  Building,
  Mail,
  Download,
  Star,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  MessageSquare,
} from "lucide-react"
import Link from "next/link"

// Mock data for jobs
const jobStats = {
  activeJobs: 12,
  totalApplications: 156,
  interviewsScheduled: 23,
  hiredThisMonth: 8,
}

const jobs = [
  {
    id: 1,
    title: "Senior Software Engineer",
    department: "Engineering",
    location: "San Francisco, CA",
    type: "Full-time",
    salary: "$120,000 - $150,000",
    applications: 45,
    status: "active",
    postedDate: "2024-01-15",
    deadline: "2024-02-15",
    description: "We're looking for a senior software engineer to join our growing team...",
  },
  {
    id: 2,
    title: "Product Manager",
    department: "Product",
    location: "Remote",
    type: "Full-time",
    salary: "$100,000 - $130,000",
    applications: 32,
    status: "active",
    postedDate: "2024-01-20",
    deadline: "2024-02-20",
    description: "Join our product team to drive innovation and user experience...",
  },
  {
    id: 3,
    title: "UX Designer",
    department: "Design",
    location: "New York, NY",
    type: "Full-time",
    salary: "$80,000 - $100,000",
    applications: 28,
    status: "active",
    postedDate: "2024-01-18",
    deadline: "2024-02-18",
    description: "Create beautiful and intuitive user experiences for our products...",
  },
  {
    id: 4,
    title: "Marketing Specialist",
    department: "Marketing",
    location: "Los Angeles, CA",
    type: "Full-time",
    salary: "$60,000 - $80,000",
    applications: 51,
    status: "closed",
    postedDate: "2024-01-10",
    deadline: "2024-02-10",
    description: "Drive our marketing campaigns and brand awareness initiatives...",
  },
]

const applications = [
  {
    id: 1,
    jobId: 1,
    jobTitle: "Senior Software Engineer",
    candidateName: "Alex Thompson",
    email: "alex.thompson@email.com",
    phone: "+1 (555) 123-4567",
    experience: "5 years",
    status: "interview",
    appliedDate: "2024-01-22",
    rating: 4.5,
    resume: "alex_thompson_resume.pdf",
  },
  {
    id: 2,
    jobId: 1,
    jobTitle: "Senior Software Engineer",
    candidateName: "Sarah Kim",
    email: "sarah.kim@email.com",
    phone: "+1 (555) 234-5678",
    experience: "7 years",
    status: "review",
    appliedDate: "2024-01-21",
    rating: 4.8,
    resume: "sarah_kim_resume.pdf",
  },
  {
    id: 3,
    jobId: 2,
    jobTitle: "Product Manager",
    candidateName: "Michael Chen",
    email: "michael.chen@email.com",
    phone: "+1 (555) 345-6789",
    experience: "4 years",
    status: "shortlisted",
    appliedDate: "2024-01-23",
    rating: 4.2,
    resume: "michael_chen_resume.pdf",
  },
  {
    id: 4,
    jobId: 3,
    jobTitle: "UX Designer",
    candidateName: "Emma Wilson",
    email: "emma.wilson@email.com",
    phone: "+1 (555) 456-7890",
    experience: "3 years",
    status: "applied",
    appliedDate: "2024-01-24",
    rating: 4.0,
    resume: "emma_wilson_resume.pdf",
  },
]

export default function JobsPage() {
  const [selectedJob, setSelectedJob] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [showCreateJob, setShowCreateJob] = useState(false)
  const [showEditJob, setShowEditJob] = useState(false)
  const [showApplicationReview, setShowApplicationReview] = useState(false)
  const [showScheduleInterview, setShowScheduleInterview] = useState(false)
  const [editingJob, setEditingJob] = useState(null)
  const [reviewingApplication, setReviewingApplication] = useState(null)
  const [newJob, setNewJob] = useState({
    title: "",
    department: "",
    location: "",
    type: "",
    salary: "",
    deadline: "",
    description: "",
  })
  const [interviewDetails, setInterviewDetails] = useState({
    date: "",
    time: "",
    interviewer: "",
    type: "video",
    notes: "",
  })

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.department.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = filterStatus === "all" || job.status === filterStatus
    return matchesSearch && matchesStatus
  })

  const handleCreateJob = (e) => {
    e.preventDefault()
    console.log("Creating new job:", newJob)
    setShowCreateJob(false)
    setNewJob({
      title: "",
      department: "",
      location: "",
      type: "",
      salary: "",
      deadline: "",
      description: "",
    })
  }

  const handleEditJob = (job) => {
    setEditingJob({ ...job })
    setShowEditJob(true)
  }

  const handleUpdateJob = (e) => {
    e.preventDefault()
    console.log("Updating job:", editingJob)
    setShowEditJob(false)
    setEditingJob(null)
  }

  const handleDeleteJob = (jobId) => {
    console.log("Deleting job:", jobId)
  }

  const handleReviewApplication = (application) => {
    setReviewingApplication({ ...application })
    setShowApplicationReview(true)
  }

  const handleUpdateApplicationStatus = (applicationId, newStatus) => {
    console.log("Updating application status:", applicationId, newStatus)
    setShowApplicationReview(false)
    setReviewingApplication(null)
  }

  const handleScheduleInterview = (application) => {
    setReviewingApplication(application)
    setShowScheduleInterview(true)
  }

  const handleSubmitInterview = (e) => {
    e.preventDefault()
    console.log("Scheduling interview:", { application: reviewingApplication, details: interviewDetails })
    setShowScheduleInterview(false)
    setReviewingApplication(null)
    setInterviewDetails({
      date: "",
      time: "",
      interviewer: "",
      type: "video",
      notes: "",
    })
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "active":
        return "default"
      case "closed":
        return "secondary"
      case "draft":
        return "outline"
      default:
        return "secondary"
    }
  }

  const getApplicationStatusColor = (status) => {
    switch (status) {
      case "applied":
        return "secondary"
      case "review":
        return "default"
      case "shortlisted":
        return "default"
      case "interview":
        return "default"
      case "hired":
        return "default"
      case "rejected":
        return "destructive"
      default:
        return "secondary"
    }
  }

  return (
    <div className="min-h-screen bg-background">

      <div className="container py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Job Management</h1>
            <p className="text-muted-foreground">Manage job postings, applications, and recruitment workflow</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{jobStats.activeJobs}</div>
              <p className="text-xs text-muted-foreground">Currently hiring</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Applications</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{jobStats.totalApplications}</div>
              <p className="text-xs text-muted-foreground">This month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Interviews Scheduled</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{jobStats.interviewsScheduled}</div>
              <p className="text-xs text-muted-foreground">Next 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Hired This Month</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{jobStats.hiredThisMonth}</div>
              <p className="text-xs text-muted-foreground">+25% from last month</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="jobs" className="space-y-6">
          <TabsList>
            <TabsTrigger value="jobs">Job Postings</TabsTrigger>
            <TabsTrigger value="applications">Applications</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="jobs" className="space-y-6">
            {/* Search and Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Job Postings</CardTitle>
                <CardDescription>Manage your active and closed job postings</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-4 mb-6">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search jobs..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-40">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                      <SelectItem value="draft">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Jobs Grid */}
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredJobs.map((job) => (
                    <Card key={job.id} className="hover:shadow-md transition-shadow">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <CardTitle className="text-lg">{job.title}</CardTitle>
                            <div className="flex items-center text-sm text-muted-foreground">
                              <Building className="h-4 w-4 mr-1" />
                              {job.department}
                            </div>
                          </div>
                          <Badge variant={getStatusColor(job.status)}>{job.status}</Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4 mr-2" />
                            {job.location}
                          </div>
                          <div className="flex items-center text-sm text-muted-foreground">
                            <Clock className="h-4 w-4 mr-2" />
                            {job.type}
                          </div>
                          <div className="flex items-center text-sm text-muted-foreground">
                            <DollarSign className="h-4 w-4 mr-2" />
                            {job.salary}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t">
                          <div className="text-sm">
                            <span className="font-medium">{job.applications}</span>
                            <span className="text-muted-foreground"> applications</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                  <DialogTitle>{job.title}</DialogTitle>
                                  <DialogDescription>
                                    {job.department} • {job.location}
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div>
                                      <Label className="text-sm font-medium">Job Type</Label>
                                      <p className="text-sm text-muted-foreground">{job.type}</p>
                                    </div>
                                    <div>
                                      <Label className="text-sm font-medium">Salary Range</Label>
                                      <p className="text-sm text-muted-foreground">{job.salary}</p>
                                    </div>
                                    <div>
                                      <Label className="text-sm font-medium">Posted Date</Label>
                                      <p className="text-sm text-muted-foreground">{job.postedDate}</p>
                                    </div>
                                    <div>
                                      <Label className="text-sm font-medium">Application Deadline</Label>
                                      <p className="text-sm text-muted-foreground">{job.deadline}</p>
                                    </div>
                                  </div>
                                  <div>
                                    <Label className="text-sm font-medium">Description</Label>
                                    <p className="text-sm text-muted-foreground mt-1">{job.description}</p>
                                  </div>
                                  <div className="flex justify-end space-x-2">
                                    <Button variant="outline" size="sm" onClick={() => handleEditJob(job)}>
                                      Edit Job
                                    </Button>
                                    <Button size="sm">View Applications</Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                            <Button variant="ghost" size="sm" onClick={() => handleEditJob(job)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteJob(job.id)}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="applications" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Job Applications</CardTitle>
                <CardDescription>Review and manage candidate applications</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Candidate</TableHead>
                        <TableHead>Job Position</TableHead>
                        <TableHead>Experience</TableHead>
                        <TableHead>Applied Date</TableHead>
                        <TableHead>Rating</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {applications.map((application) => (
                        <TableRow key={application.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{application.candidateName}</div>
                              <div className="text-sm text-muted-foreground flex items-center">
                                <Mail className="h-3 w-3 mr-1" />
                                {application.email}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{application.jobTitle}</TableCell>
                          <TableCell>{application.experience}</TableCell>
                          <TableCell>{application.appliedDate}</TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              <Star className="h-4 w-4 text-yellow-400 mr-1" />
                              {application.rating}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getApplicationStatusColor(application.status)}>{application.status}</Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                  <DialogHeader>
                                    <DialogTitle>Application Details</DialogTitle>
                                    <DialogDescription>
                                      {application.candidateName} • {application.jobTitle}
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label className="text-sm font-medium">Email</Label>
                                        <p className="text-sm text-muted-foreground">{application.email}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Phone</Label>
                                        <p className="text-sm text-muted-foreground">{application.phone}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Experience</Label>
                                        <p className="text-sm text-muted-foreground">{application.experience}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Applied Date</Label>
                                        <p className="text-sm text-muted-foreground">{application.appliedDate}</p>
                                      </div>
                                    </div>
                                    <div>
                                      <Label className="text-sm font-medium">Resume</Label>
                                      <div className="flex items-center space-x-2 mt-1">
                                        <FileText className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-sm text-muted-foreground">{application.resume}</span>
                                        <Button variant="ghost" size="sm">
                                          <Download className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                    <div className="flex justify-end space-x-2">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleScheduleInterview(application)}
                                      >
                                        Schedule Interview
                                      </Button>
                                      <Button size="sm" onClick={() => handleReviewApplication(application)}>
                                        Review Application
                                      </Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                              <Button variant="ghost" size="sm" onClick={() => handleReviewApplication(application)}>
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateApplicationStatus(application.id, "shortlisted")}
                                className="text-green-600 hover:text-green-600"
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateApplicationStatus(application.id, "rejected")}
                                className="text-destructive hover:text-destructive"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Hiring Funnel</CardTitle>
                  <CardDescription>Track candidates through the hiring process</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Applications Received</span>
                      <span className="font-medium">156</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Under Review</span>
                      <span className="font-medium">89</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Shortlisted</span>
                      <span className="font-medium">34</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Interviews Scheduled</span>
                      <span className="font-medium">23</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Offers Extended</span>
                      <span className="font-medium">12</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Hired</span>
                      <span className="font-medium">8</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top Performing Jobs</CardTitle>
                  <CardDescription>Jobs with the most applications</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {jobs
                      .sort((a, b) => b.applications - a.applications)
                      .slice(0, 4)
                      .map((job) => (
                        <div key={job.id} className="flex items-center justify-between">
                          <div>
                            <div className="font-medium text-sm">{job.title}</div>
                            <div className="text-xs text-muted-foreground">{job.department}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-medium">{job.applications}</div>
                            <div className="text-xs text-muted-foreground">applications</div>
                          </div>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <Dialog open={showEditJob} onOpenChange={setShowEditJob}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Job Posting</DialogTitle>
              <DialogDescription>Update the job posting details</DialogDescription>
            </DialogHeader>
            {editingJob && (
              <form onSubmit={handleUpdateJob} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-job-title">Job Title</Label>
                    <Input
                      id="edit-job-title"
                      value={editingJob.title}
                      onChange={(e) => setEditingJob((prev) => ({ ...prev, title: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-department">Department</Label>
                    <Select
                      value={editingJob.department}
                      onValueChange={(value) => setEditingJob((prev) => ({ ...prev, department: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Engineering">Engineering</SelectItem>
                        <SelectItem value="Product">Product</SelectItem>
                        <SelectItem value="Design">Design</SelectItem>
                        <SelectItem value="Marketing">Marketing</SelectItem>
                        <SelectItem value="Sales">Sales</SelectItem>
                        <SelectItem value="Human Resources">Human Resources</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-location">Location</Label>
                    <Input
                      id="edit-location"
                      value={editingJob.location}
                      onChange={(e) => setEditingJob((prev) => ({ ...prev, location: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-job-type">Job Type</Label>
                    <Select
                      value={editingJob.type}
                      onValueChange={(value) => setEditingJob((prev) => ({ ...prev, type: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Full-time">Full-time</SelectItem>
                        <SelectItem value="Part-time">Part-time</SelectItem>
                        <SelectItem value="Contract">Contract</SelectItem>
                        <SelectItem value="Internship">Internship</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-salary-range">Salary Range</Label>
                    <Input
                      id="edit-salary-range"
                      value={editingJob.salary}
                      onChange={(e) => setEditingJob((prev) => ({ ...prev, salary: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-deadline">Application Deadline</Label>
                    <Input
                      id="edit-deadline"
                      type="date"
                      value={editingJob.deadline}
                      onChange={(e) => setEditingJob((prev) => ({ ...prev, deadline: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-description">Job Description</Label>
                  <Textarea
                    id="edit-description"
                    rows={4}
                    value={editingJob.description}
                    onChange={(e) => setEditingJob((prev) => ({ ...prev, description: e.target.value }))}
                    required
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowEditJob(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Update Job Posting</Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showApplicationReview} onOpenChange={setShowApplicationReview}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Review Application</DialogTitle>
              <DialogDescription>
                {reviewingApplication?.candidateName} • {reviewingApplication?.jobTitle}
              </DialogDescription>
            </DialogHeader>
            {reviewingApplication && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Candidate Rating</Label>
                    <div className="flex items-center space-x-2 mt-1">
                      <Star className="h-4 w-4 text-yellow-400" />
                      <Input
                        type="number"
                        min="1"
                        max="5"
                        step="0.1"
                        defaultValue={reviewingApplication.rating}
                        className="w-20"
                      />
                      <span className="text-sm text-muted-foreground">/ 5.0</span>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Application Status</Label>
                    <Select defaultValue={reviewingApplication.status}>
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="applied">Applied</SelectItem>
                        <SelectItem value="review">Under Review</SelectItem>
                        <SelectItem value="shortlisted">Shortlisted</SelectItem>
                        <SelectItem value="interview">Interview</SelectItem>
                        <SelectItem value="hired">Hired</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="review-notes">Review Notes</Label>
                  <Textarea id="review-notes" placeholder="Add your review comments and feedback..." rows={4} />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowApplicationReview(false)}>
                    Cancel
                  </Button>
                  <Button onClick={() => handleUpdateApplicationStatus(reviewingApplication.id, "review")}>
                    Save Review
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={showScheduleInterview} onOpenChange={setShowScheduleInterview}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Schedule Interview</DialogTitle>
              <DialogDescription>Schedule an interview with {reviewingApplication?.candidateName}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmitInterview} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="interview-date">Interview Date</Label>
                  <Input
                    id="interview-date"
                    type="date"
                    value={interviewDetails.date}
                    onChange={(e) => setInterviewDetails((prev) => ({ ...prev, date: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="interview-time">Interview Time</Label>
                  <Input
                    id="interview-time"
                    type="time"
                    value={interviewDetails.time}
                    onChange={(e) => setInterviewDetails((prev) => ({ ...prev, time: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="interviewer">Interviewer</Label>
                  <Input
                    id="interviewer"
                    placeholder="Interviewer name"
                    value={interviewDetails.interviewer}
                    onChange={(e) => setInterviewDetails((prev) => ({ ...prev, interviewer: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="interview-type">Interview Type</Label>
                  <Select
                    value={interviewDetails.type}
                    onValueChange={(value) => setInterviewDetails((prev) => ({ ...prev, type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="video">Video Call</SelectItem>
                      <SelectItem value="phone">Phone Call</SelectItem>
                      <SelectItem value="in-person">In Person</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="interview-notes">Interview Notes</Label>
                <Textarea
                  id="interview-notes"
                  placeholder="Additional notes or instructions for the interview..."
                  rows={3}
                  value={interviewDetails.notes}
                  onChange={(e) => setInterviewDetails((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setShowScheduleInterview(false)}>
                  Cancel
                </Button>
                <Button type="submit">Schedule Interview</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
