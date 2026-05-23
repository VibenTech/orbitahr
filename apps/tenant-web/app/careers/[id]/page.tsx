"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiClient, PublicJob } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { 
  MapPin, 
  Briefcase, 
  Clock, 
  ArrowLeft,
  Globe,
  Building2,
  Calendar,
  DollarSign,
  Upload,
  CheckCircle2,
  Mail,
  Phone,
  User
} from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { formatDate } from "@/lib/format-date"

export default function JobDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  
  const [job, setJob] = useState<PublicJob | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    candidateName: "",
    candidateEmail: "",
    candidatePhone: "",
    coverLetter: "",
  })
  const [resume, setResume] = useState<File | null>(null)

  useEffect(() => {
    async function fetchJob() {
      try {
        const response = await apiClient.getPublicJob(id)
        if (response.success && response.data) {
          setJob(response.data)
        } else {
          setError(response.message || "Job not found")
        }
      } catch (err) {
        setError("An error occurred while fetching job details")
      } finally {
        setLoading(false)
      }
    }

    fetchJob()
  }, [id])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setResume(e.target.files[0])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!resume) {
      toast.error("Please upload your resume")
      return
    }

    setSubmitting(true)
    try {
      const data = new FormData()
      data.append("jobId", id)
      data.append("candidateName", formData.candidateName)
      data.append("candidateEmail", formData.candidateEmail)
      data.append("candidatePhone", formData.candidatePhone)
      data.append("coverLetter", formData.coverLetter)
      data.append("file", resume) // Backend expects 'file' for uploads usually, but I'll check applyForJob in api.ts

      const response = await apiClient.applyForJob(data)
      if (response.success) {
        setSubmitted(true)
        toast.success("Application submitted successfully!")
      } else {
        toast.error(response.message || "Failed to submit application")
      }
    } catch (err) {
      toast.error("An error occurred while submitting your application")
    } finally {
      setSubmitting(false)
    }
  }

  const getTypeLabel = (type: string) => {
    return type.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())
  }

  if (loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <h2 className="text-2xl font-bold mb-4">{error || "Job not found"}</h2>
        <Button onClick={() => router.push('/careers')}>Back to Careers</Button>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background">
        <PublicHeader />
        <div className="container max-w-2xl py-20 px-4 text-center">
          <div className="bg-green-50 rounded-full h-20 w-20 flex items-center justify-center mx-auto mb-6 text-green-600">
            <CheckCircle2 className="h-12 w-12" />
          </div>
          <h1 className="text-3xl font-bold mb-4">Application Submitted!</h1>
          <p className="text-xl text-muted-foreground mb-8">
            Thank you for applying for the <strong>{job.title}</strong> position. 
            Our hiring team will review your application and get back to you soon.
          </p>
          <Button size="lg" asChild>
            <Link href="/careers">View More Jobs</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      <div className="container max-w-5xl py-12 px-4">
        <Link href="/careers" className="inline-flex items-center text-primary hover:underline mb-8">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to all jobs
        </Link>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Job Details */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Badge variant="outline" className="text-primary border-primary/20 bg-primary/5">
                  {job.department}
                </Badge>
                {job.isRemote && (
                  <Badge variant="secondary" className="bg-blue-50 text-blue-700">
                    Remote
                  </Badge>
                )}
              </div>
              <h1 className="text-4xl font-bold mb-6 text-foreground">{job.title}</h1>
              
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-8 border-b border-muted">
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground uppercase font-semibold">Location</div>
                  <div className="flex items-center text-sm font-medium">
                    <MapPin className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                    {job.location || "Remote"}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground uppercase font-semibold">Job Type</div>
                  <div className="flex items-center text-sm font-medium">
                    <Clock className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                    {getTypeLabel(job.type)}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground uppercase font-semibold">Salary</div>
                  <div className="flex items-center text-sm font-medium">
                    <DollarSign className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                    {job.salaryRange || "Competitive"}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-muted-foreground uppercase font-semibold">Posted</div>
                  <div className="flex items-center text-sm font-medium">
                    <Calendar className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                    {formatDate(job.postedAt)}
                  </div>
                </div>
              </div>
            </div>

            <div className="prose prose-slate max-w-none">
              <h2 className="text-2xl font-bold mb-4">About the Role</h2>
              <div className="text-muted-foreground whitespace-pre-wrap leading-relaxed mb-8">
                {job.description}
              </div>

              {job.requirements && (
                <>
                  <h2 className="text-2xl font-bold mb-4">Requirements</h2>
                  <div className="text-muted-foreground whitespace-pre-wrap leading-relaxed mb-8">
                    {job.requirements}
                  </div>
                </>
              )}

              {job.benefits && (
                <>
                  <h2 className="text-2xl font-bold mb-4">Benefits</h2>
                  <div className="text-muted-foreground whitespace-pre-wrap leading-relaxed mb-8">
                    {job.benefits}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Application Form */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24 border-muted/60 shadow-md">
              <CardHeader>
                <CardTitle>Apply for this position</CardTitle>
                <CardDescription>
                  Fill out the form below to submit your application.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form id="application-form" onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="candidateName">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="candidateName"
                        name="candidateName"
                        placeholder="John Doe"
                        required
                        value={formData.candidateName}
                        onChange={handleInputChange}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="candidateEmail">Email Address</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="candidateEmail"
                        name="candidateEmail"
                        type="email"
                        placeholder="john@example.com"
                        required
                        value={formData.candidateEmail}
                        onChange={handleInputChange}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="candidatePhone">Phone Number</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="candidatePhone"
                        name="candidatePhone"
                        placeholder="+1 (555) 000-0000"
                        value={formData.candidatePhone}
                        onChange={handleInputChange}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="resume">Resume (PDF)</Label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-muted-foreground/20 rounded-md hover:border-primary/50 transition-colors cursor-pointer relative">
                      <div className="space-y-1 text-center">
                        <Upload className="mx-auto h-10 w-10 text-muted-foreground opacity-50" />
                        <div className="flex text-sm text-muted-foreground">
                          <label htmlFor="resume-upload" className="relative cursor-pointer rounded-md font-medium text-primary hover:text-primary/80">
                            <span>{resume ? resume.name : "Upload a file"}</span>
                            <input 
                              id="resume-upload" 
                              name="resume" 
                              type="file" 
                              accept=".pdf,.doc,.docx" 
                              className="sr-only" 
                              onChange={handleFileChange}
                              required
                            />
                          </label>
                        </div>
                        <p className="text-xs text-muted-foreground">PDF up to 10MB</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="coverLetter">Cover Letter (Optional)</Label>
                    <Textarea
                      id="coverLetter"
                      name="coverLetter"
                      placeholder="Tell us why you're a great fit for this role..."
                      value={formData.coverLetter}
                      onChange={handleInputChange}
                      rows={4}
                    />
                  </div>
                </form>
              </CardContent>
              <CardFooter>
                <Button 
                  type="submit" 
                  form="application-form" 
                  className="w-full h-11 text-lg" 
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Application"}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>

      <footer className="border-t py-12 mt-12 bg-muted/20">
        <div className="container max-w-5xl mx-auto px-4 text-center">
          <p className="text-muted-foreground">
            © {new Date().getFullYear()} WorkSyncPro. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}

function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <div className="flex items-center">
          <Link href="/">
            <img 
              src="/logo.png" 
              alt="WorkSyncPro" 
              className="h-8 w-auto"
            />
          </Link>
        </div>

        <nav className="hidden md:flex items-center space-x-6">
          <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">
            Home
          </Link>
          <Link href="/features" className="text-muted-foreground hover:text-primary transition-colors">
            Features
          </Link>
          <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
            Pricing
          </Link>
          <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
            About
          </Link>
          <Link href="/careers" className="text-foreground font-medium transition-colors">
            Careers
          </Link>
        </nav>

        <div className="flex items-center space-x-3">
          <Button variant="ghost" asChild>
            <Link href="/login">Login</Link>
          </Button>
          <Button asChild>
            <Link href="/signup">Get Started</Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
