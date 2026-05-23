"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, PublicJob } from "@/lib/api"
import { 
  ArrowLeft, 
  MapPin, 
  Briefcase, 
  Clock, 
  Globe,
  Building,
  Calendar,
  DollarSign,
  CheckCircle2,
  Upload,
  Send,
  Loader2
} from "lucide-react"
import Link from "next/link"

export default function JobDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [job, setJob] = useState<PublicJob | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchJob() {
      if (!params.id) return
      try {
        const data = await api.getPublicJob(params.id as string)
        setJob(data)
      } catch (err: any) {
        setError(err.message || "Failed to load job details")
      } finally {
        setLoading(false)
      }
    }

    fetchJob()
  }, [params.id])

  const handleApply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!job) return

    setSubmitting(true)
    setFormError(null)

    const formData = new FormData(e.currentTarget)
    formData.append("jobId", job.id)

    try {
      await api.applyForJob(formData)
      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: any) {
      setFormError(err.message || "Something went wrong. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <main style={{ minHeight: "100vh", paddingTop: "8rem" }}>
        <div className="container mx-auto px-4 max-w-4xl animate-pulse">
          <div className="h-4 w-24 bg-slate-200 rounded mb-8"></div>
          <div className="h-10 w-3/4 bg-slate-200 rounded mb-4"></div>
          <div className="h-6 w-1/2 bg-slate-100 rounded mb-12"></div>
          <div className="space-y-4">
            <div className="h-4 w-full bg-slate-50 rounded"></div>
            <div className="h-4 w-full bg-slate-50 rounded"></div>
            <div className="h-4 w-2/3 bg-slate-50 rounded"></div>
          </div>
        </div>
      </main>
    )
  }

  if (error || !job) {
    return (
      <main style={{ minHeight: "100vh", paddingTop: "8rem" }}>
        <div className="container mx-auto px-4 text-center max-w-lg">
          <h2 className="text-2xl font-bold mb-4" style={{ color: "var(--text-primary)" }}>Job Not Found</h2>
          <p className="mb-8" style={{ color: "var(--text-muted)" }}>
            The position you're looking for might have been filled or the link is broken.
          </p>
          <Link href="/careers" className="btn-primary" style={{ padding: "0.75rem 2rem" }}>
            Back to All Jobs
          </Link>
        </div>
      </main>
    )
  }

  if (submitted) {
    return (
      <main style={{ minHeight: "100vh", paddingTop: "10rem" }}>
        <div className="container mx-auto px-4 text-center max-w-2xl">
          <div style={{ 
            width: "5rem", 
            height: "5rem", 
            borderRadius: "50%", 
            background: "color-mix(in srgb, var(--primary) 10%, transparent)", 
            color: "var(--primary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 2rem"
          }}>
            <CheckCircle2 size={40} />
          </div>
          <h1 className="font-serif font-bold text-3xl md:text-4xl mb-4" style={{ color: "var(--text-primary)" }}>
            Application Received!
          </h1>
          <p className="text-lg mb-10" style={{ color: "var(--text-muted)", lineHeight: 1.6 }}>
            Thank you for your interest in joining WorkSyncPro. Our team will review your profile and get back to you soon.
          </p>
          <Link href="/careers" className="btn-primary" style={{ padding: "0.875rem 2.5rem" }}>
            View Other Openings
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main style={{ minHeight: "100vh", background: "var(--background)", paddingTop: "8rem", paddingBottom: "10rem" }}>
      <div className="container mx-auto px-4 max-w-5xl">
        <Link 
          href="/careers" 
          className="inline-flex items-center gap-2 mb-8 text-sm font-bold transition-colors"
          style={{ color: "var(--primary)", textDecoration: "none" }}
        >
          <ArrowLeft size={16} />
          BACK TO ALL JOBS
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <h1 className="font-serif font-bold text-3xl md:text-5xl mb-6" style={{ color: "var(--text-primary)" }}>
              {job.title}
            </h1>
            
            <div className="flex flex-wrap gap-4 mb-10">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium" style={{ color: "var(--text-muted)" }}>
                <Building size={16} />
                {job.department}
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium" style={{ color: "var(--text-muted)" }}>
                <MapPin size={16} />
                {job.location || "Remote"}
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium" style={{ color: "var(--text-muted)" }}>
                <Briefcase size={16} />
                {job.type.replace('_', ' ')}
              </div>
              {job.isRemote && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-bold">
                  <Globe size={16} />
                  REMOTE
                </div>
              )}
            </div>

            <div className="prose prose-slate max-w-none mb-12">
              <h2 className="text-xl font-bold mb-4" style={{ color: "var(--text-primary)" }}>About the Role</h2>
              <div style={{ color: "var(--text-muted)", lineHeight: 1.8, whiteSpace: "pre-wrap" }}>
                {job.description}
              </div>

              {job.requirements && (
                <>
                  <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--text-primary)" }}>Requirements</h2>
                  <div style={{ color: "var(--text-muted)", lineHeight: 1.8, whiteSpace: "pre-wrap" }}>
                    {job.requirements}
                  </div>
                </>
              )}

              {job.benefits && (
                <>
                  <h2 className="text-xl font-bold mt-10 mb-4" style={{ color: "var(--text-primary)" }}>Benefits</h2>
                  <div style={{ color: "var(--text-muted)", lineHeight: 1.8, whiteSpace: "pre-wrap" }}>
                    {job.benefits}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Sidebar / Form */}
          <div className="lg:col-span-1">
            <div style={{
              position: "sticky",
              top: "7rem",
              padding: "2rem",
              background: "var(--background)",
              border: "1px solid var(--border)",
              borderRadius: "1.5rem",
              boxShadow: "0 20px 40px -12px rgba(0,0,0,0.05)"
            }}>
              <h3 className="text-xl font-bold mb-6" style={{ color: "var(--text-primary)" }}>Apply for this role</h3>
              
              {formError && (
                <div style={{ 
                  padding: "0.75rem 1rem", 
                  background: "#fef2f2", 
                  color: "#991b1b", 
                  borderRadius: "0.75rem", 
                  fontSize: "0.875rem",
                  marginBottom: "1.5rem",
                  border: "1px solid #fee2e2"
                }}>
                  {formError}
                </div>
              )}

              <form onSubmit={handleApply} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Full Name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    required
                    style={{
                      width: "100%",
                      height: "2.75rem",
                      padding: "0 1rem",
                      borderRadius: "0.75rem",
                      border: "1px solid var(--border)",
                      background: "var(--background)",
                      outline: "none"
                    }}
                    className="focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    style={{
                      width: "100%",
                      height: "2.75rem",
                      padding: "0 1rem",
                      borderRadius: "0.75rem",
                      border: "1px solid var(--border)",
                      background: "var(--background)",
                      outline: "none"
                    }}
                    className="focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Phone Number</label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    required
                    style={{
                      width: "100%",
                      height: "2.75rem",
                      padding: "0 1rem",
                      borderRadius: "0.75rem",
                      border: "1px solid var(--border)",
                      background: "var(--background)",
                      outline: "none"
                    }}
                    className="focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="resume" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Resume / CV (PDF)</label>
                  <div className="relative">
                    <input
                      id="resume"
                      name="resume"
                      type="file"
                      accept=".pdf,.doc,.docx"
                      required
                      style={{
                        width: "100%",
                        padding: "0.75rem 1rem",
                        borderRadius: "0.75rem",
                        border: "1px dashed var(--border)",
                        background: "color-mix(in srgb, var(--primary) 2%, transparent)",
                        outline: "none",
                        fontSize: "0.875rem"
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="coverLetter" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Cover Letter (Optional)</label>
                  <textarea
                    id="coverLetter"
                    name="coverLetter"
                    rows={4}
                    style={{
                      width: "100%",
                      padding: "1rem",
                      borderRadius: "0.75rem",
                      border: "1px solid var(--border)",
                      background: "var(--background)",
                      outline: "none",
                      resize: "none",
                      fontSize: "0.875rem"
                    }}
                    className="focus:ring-2 focus:ring-primary/20 transition-all"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full justify-center mt-4"
                  style={{ 
                    padding: "0.875rem", 
                    fontSize: "1rem",
                    opacity: submitting ? 0.7 : 1,
                    cursor: submitting ? "not-allowed" : "pointer"
                  }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="animate-spin mr-2 h-5 w-5" />
                      SUBMITTING...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-5 w-5" />
                      SUBMIT APPLICATION
                    </>
                  )}
                </button>
              </form>
              
              <div className="mt-6 pt-6 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  <Clock size={14} />
                  Posted on {new Date(job.postedAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
