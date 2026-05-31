
"use client"

import { useMemo, useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { z } from "zod"
import { LIMITS, optionalText, optionalLongText, validateForm } from "@/lib/validation/limits"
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
  ExternalLink,
  CalendarPlus,
  Ban,
  PencilLine,
  Search,
  Loader2,
  Plus,
  Briefcase,
  Gift,
  Building,
  Lock,
  Award,
  ChevronRight,
} from "lucide-react"
import {
  useJob,
  useDeleteJob,
  useUpdateJobApplication,
  useCreateInterview,
  useUpdateInterview,
  useEligibleInterviewers,
  useCreateOffer,
  useUpdateOfferStatus,
  useHireCandidate,
  type JobApplication,
  type Interview,
  type Offer,
} from "@/lib/hooks/use-jobs"
import { useUser } from "@/lib/stores/auth-store"
import { DetailPageSkeleton } from "@/components/ui/skeletons"
import { RichTextHtml } from "@/components/ui/rich-text-html"
import { toast } from "sonner"
import { formatDate } from "@/lib/format-date"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

type ApplicationViewModel = {
  id: string
  candidateName: string
  candidateEmail: string
  candidatePhone?: string
  status: string
  appliedDate?: string
  experience?: string
  rating?: number
  notes?: string
  coverLetter?: string
  resume?: string
  resumeUrl?: string
  resume_url?: string
  rejectionReason?: string
}

function resolveResumeFileUrl(application: {
  resumeUrl?: string
  resume_url?: string
  resume?: string
}): string | null {
  const rawUrl = (application.resumeUrl ?? application.resume_url)?.trim()
  if (rawUrl) {
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl
    if (typeof window === "undefined") return rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`
    return new URL(rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`, window.location.origin).href
  }
  const resume = application.resume?.trim()
  if (resume && /^https?:\/\//i.test(resume)) return resume
  return null
}

function isPlaintextResume(application: { resume?: string }) {
  const resume = application.resume?.trim()
  return Boolean(resume && !/^https?:\/\//i.test(resume))
}

function toDateInputValue(iso: string | undefined) {
  if (!iso) return ""
  try {
    return new Date(iso).toISOString().slice(0, 10)
  } catch {
    return iso.slice(0, 10)
  }
}

type InterviewFormDraft = {
  scheduledDate: string
  scheduledTime: string
  type: Interview["type"]
  interviewer: string
  interviewerId: string
  location: string
  meetingLink: string
  notes: string
}

const interviewDraftSchema = z.object({
  scheduledDate: z.string().min(1, "Pick a date for the interview"),
  scheduledTime: z
    .string()
    .trim()
    .min(1, "Pick a time for the interview")
    .max(LIMITS.TINY, `Time must be at most ${LIMITS.TINY} characters`),
  interviewer: z
    .string()
    .trim()
    .min(1, "Choose who will conduct the interview")
    .max(LIMITS.NAME, `Interviewer must be at most ${LIMITS.NAME} characters`),
  location: optionalText("Location", LIMITS.SHORT),
  meetingLink: optionalText("Meeting link", LIMITS.URL),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

function interviewDraftFromRow(iv: Interview): InterviewFormDraft {
  return {
    scheduledDate: toDateInputValue(iv.scheduledDate),
    scheduledTime: iv.scheduledTime ?? "",
    type: (iv.type as Interview["type"]) ?? "VIDEO",
    interviewer: iv.interviewer ?? "",
    interviewerId: iv.interviewerId ?? "",
    location: iv.location ?? "",
    meetingLink: iv.meetingLink ?? "",
    notes: iv.notes ?? "",
  }
}

function defaultScheduleDraft(): InterviewFormDraft {
  const d = new Date()
  const next = `${d.toISOString().slice(0, 10)}`
  return {
    scheduledDate: next,
    scheduledTime: "10:00",
    type: "VIDEO",
    interviewer: "",
    interviewerId: "",
    location: "",
    meetingLink: "",
    notes: "",
  }
}

function applicationCanScheduleInterview(a: Pick<JobApplication, "status">): boolean {
  return a.status !== "REJECTED" && a.status !== "WITHDRAWN"
}

const APPLICATION_FILTER_STATUSES = [
  "all",
  "APPLIED",
  "REVIEWED",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "INTERVIEWED",
  "OFFERED",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
  "HIRED",
] satisfies Array<"all" | JobApplication["status"]>

const INTERVIEW_STAGE_TYPES: Interview["type"][] = [
  "PHONE",
  "VIDEO",
  "IN_PERSON",
  "TECHNICAL",
  "HR",
  "FINAL",
]

export default function JobDetailPage() {
  const { t } = useTranslation()
  const params = useParams()
  const router = useRouter()
  const user = useUser()
  const jobId = params.id as string

  const { data: job, isLoading, error } = useJob(jobId)
  const deleteJobMutation = useDeleteJob()
  const updateApplicationMutation = useUpdateJobApplication()
  const createInterviewMutation = useCreateInterview()
  const updateInterviewMutation = useUpdateInterview()

  const { data: eligibleInterviewers = [], isLoading: eligibleLoading } = useEligibleInterviewers()
  const createOfferMutation = useCreateOffer()
  const updateOfferStatusMutation = useUpdateOfferStatus()
  const hireCandidateMutation = useHireCandidate()

  const [activeTab, setActiveTab] = useState("overview")
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [viewApplication, setViewApplication] = useState<ApplicationViewModel | null>(null)
  const [pendingApplicationId, setPendingApplicationId] = useState<string | null>(null)
  const [appSearch, setAppSearch] = useState("")
  const [applicationStatusFilter, setApplicationStatusFilter] =
    useState<(typeof APPLICATION_FILTER_STATUSES)[number]>("all")
  const [selectedApplicationIds, setSelectedApplicationIds] = useState<string[]>([])
  const [bulkActionBusy, setBulkActionBusy] = useState(false)
  const [scheduleTarget, setScheduleTarget] = useState<JobApplication | null>(null)
  const [scheduleDraft, setScheduleDraft] = useState<InterviewFormDraft>(() => defaultScheduleDraft())
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false)
  type ActiveInterviewUi = {
    interview: Interview
    editing: boolean
    draft: InterviewFormDraft
  }
  const [activeInterviewUi, setActiveInterviewUi] = useState<ActiveInterviewUi | null>(null)
  const [interviewSaveBusy, setInterviewSaveBusy] = useState(false)
  const [interviewCancelId, setInterviewCancelId] = useState<string | null>(null)

  // Offer drawer state
  const [offerTarget, setOfferTarget] = useState<JobApplication | null>(null)
  const [offerDraft, setOfferDraft] = useState({
    salary: "",
    joiningDate: "",
    position: "",
    department: "",
    managerId: "",
    expiryDate: "",
    notes: "",
  })
  const [offerSubmitting, setOfferSubmitting] = useState(false)
  // For update offer status
  const [offerStatusTarget, setOfferStatusTarget] = useState<{ app: JobApplication; offer: Offer } | null>(null)

  // Hire wizard state
  type HireWizardStep = 1 | 2 | 3
  const [hireTarget, setHireTarget] = useState<JobApplication | null>(null)
  const [hireWizardStep, setHireWizardStep] = useState<HireWizardStep>(1)
  const [hireDraft, setHireDraft] = useState({
    joiningDate: "",
    departmentId: "",
    positionId: "",
    managerId: "",
    salary: "",
    accountMode: "INVITE" as "INVITE" | "DIRECT",
    password: "",
    initiateOnboarding: true,
    assetIds: [] as string[],
    sendAnnouncement: true,
    sendWelcomeEmail: true,
  })
  const [hireSubmitting, setHireSubmitting] = useState(false)

  const role = user?.role
  const canScreenCandidates = role === "ADMIN" || role === "HR" || role === "MANAGER"
  const canScheduleInterview = role === "ADMIN" || role === "HR"
  const canModifyInterviewBooking = role === "ADMIN" || role === "HR" || role === "MANAGER"

  const filteredApplications = useMemo(() => {
    if (!job) return []
    const applications = ((job as unknown as Record<string, unknown>).applications ?? []) as JobApplication[]
    const needle = appSearch.trim().toLowerCase()
    return applications.filter((a) => {
      const matchPipe =
        applicationStatusFilter === "all" || a.status === applicationStatusFilter
      const matchSearch =
        !needle ||
        a.candidateName.toLowerCase().includes(needle) ||
        a.candidateEmail.toLowerCase().includes(needle)
      return matchPipe && matchSearch
    })
  }, [job, appSearch, applicationStatusFilter])

  useEffect(() => {
    if (!job || !scheduleTarget) return
    const d = defaultScheduleDraft()
    const first = eligibleInterviewers[0]
    if (first) {
      d.interviewerId = first.id
      d.interviewer = `${first.firstName} ${first.lastName}`.trim()
    }
    setScheduleDraft(d)
  }, [job, scheduleTarget, eligibleInterviewers])

  const handleDeleteJob = async () => {
    try {
      await deleteJobMutation.mutateAsync(jobId)
      toast.success(t("jobs.detail.toast_deleted"))
      setShowDeleteDialog(false)
      router.push("/jobs")
    } catch (error) {
      toast.error(t("jobs.detail.toast_delete_failed"))
    }
  }

  const handleApplicationStatusChange = async (applicationId: string, status: string) => {
    setPendingApplicationId(applicationId)
    try {
      await updateApplicationMutation.mutateAsync({
        id: applicationId,
        data: { status: status as JobApplication["status"] },
      })
      toast.success(t("jobs.detail.toast_app_updated"))
    } catch {
      toast.error(t("jobs.detail.toast_app_update_failed"))
    } finally {
      setPendingApplicationId(null)
    }
  }

  const openResumeInNewTab = (application: {
    resumeUrl?: string
    resume_url?: string
    resume?: string
  }) => {
    const url = resolveResumeFileUrl(application)
    if (!url || typeof window === "undefined") {
      toast.error(t("jobs.detail.toast_no_resume"))
      return
    }
    window.open(url, "_blank", "noopener")
  }

  const toggleApplicationSelected = (id: string, checked: boolean) => {
    setSelectedApplicationIds((prev) =>
      checked
        ? prev.includes(id)
          ? prev
          : [...prev, id]
        : prev.filter((x) => x !== id)
    )
  }

  const toggleSelectAllFiltered = () => {
    const ids = filteredApplications.map((a) => a.id)
    const allSelected =
      ids.length > 0 && ids.every((id) => selectedApplicationIds.includes(id))
    if (allSelected) {
      setSelectedApplicationIds((prev) =>
        prev.filter((id) => !ids.includes(id))
      )
    } else {
      setSelectedApplicationIds((prev) => Array.from(new Set([...prev, ...ids])))
    }
  }

  const clearApplicationSelection = () => setSelectedApplicationIds([])

  const runBulkApplicationStatus = async (
    status: JobApplication["status"]
  ) => {
    if (selectedApplicationIds.length === 0 || !canScreenCandidates) return
    setBulkActionBusy(true)
    try {
      await Promise.all(
        selectedApplicationIds.map((id) =>
          updateApplicationMutation.mutateAsync({
            id,
            data: { status },
          })
        )
      )
      toast.success(t("jobs.detail.toast_bulk_updated", { count: selectedApplicationIds.length }))
      clearApplicationSelection()
    } catch {
      toast.error(t("jobs.detail.toast_bulk_failed"))
    } finally {
      setBulkActionBusy(false)
    }
  }

  const openScheduleDialog = (a: JobApplication) => setScheduleTarget(a)

  const submitScheduleInterview = async () => {
    if (!job || !scheduleTarget) return
    const check = validateForm(interviewDraftSchema, scheduleDraft)
    if (!check.success) {
      toast.error(check.firstError ?? t("jobs.detail.toast_interview_validation"))
      return
    }
    const interviewer = scheduleDraft.interviewer.trim()
    setScheduleSubmitting(true)
    try {
      await createInterviewMutation.mutateAsync({
        jobId: job.id,
        applicationId: scheduleTarget.id,
        scheduledDate: `${scheduleDraft.scheduledDate}T12:00:00.000Z`,
        scheduledTime: scheduleDraft.scheduledTime.trim(),
        type: scheduleDraft.type,
        interviewer,
        interviewerId: scheduleDraft.interviewerId || undefined,
        location: scheduleDraft.location.trim() || undefined,
        meetingLink: scheduleDraft.meetingLink.trim() || undefined,
        notes: scheduleDraft.notes.trim() || undefined,
      })
      await updateApplicationMutation.mutateAsync({
        id: scheduleTarget.id,
        data: { status: "INTERVIEW_SCHEDULED" },
      })
      toast.success(t("jobs.detail.toast_interview_scheduled"))
      setScheduleTarget(null)
      clearApplicationSelection()
    } catch {
      toast.error(t("jobs.detail.toast_interview_schedule_failed"))
    } finally {
      setScheduleSubmitting(false)
    }
  }

  const openInterviewPanel = (interviewRow: Interview) => {
    setActiveInterviewUi({
      interview: interviewRow,
      editing: false,
      draft: interviewDraftFromRow(interviewRow),
    })
  }

  const resetInterviewDraft = () =>
    setActiveInterviewUi((prev) =>
      prev
        ? { ...prev, editing: false, draft: interviewDraftFromRow(prev.interview) }
        : null
    )

  const saveInterviewReschedule = async () => {
    if (!activeInterviewUi) return
    const { draft, interview } = activeInterviewUi
    const check = validateForm(interviewDraftSchema, draft)
    if (!check.success) {
      toast.error(check.firstError ?? t("jobs.detail.toast_interview_validation"))
      return
    }
    setInterviewSaveBusy(true)
    try {
      await updateInterviewMutation.mutateAsync({
        id: interview.id,
        data: {
          scheduledDate: `${draft.scheduledDate}T12:00:00.000Z`,
          scheduledTime: draft.scheduledTime.trim(),
          type: draft.type,
          interviewer: draft.interviewer.trim(),
          interviewerId: draft.interviewerId || undefined,
          location: draft.location.trim() || undefined,
          meetingLink: draft.meetingLink.trim() || undefined,
          notes: draft.notes.trim() || undefined,
          status:
            interview.status === "COMPLETED" || interview.status === "CANCELLED"
              ? undefined
              : "RESCHEDULED",
        },
      })
      toast.success(t("jobs.detail.toast_interview_updated"))
      setActiveInterviewUi(null)
    } catch {
      toast.error(t("jobs.detail.toast_interview_update_failed"))
    } finally {
      setInterviewSaveBusy(false)
    }
  }

  const confirmInterviewCancel = async () => {
    if (!interviewCancelId) return
    setInterviewSaveBusy(true)
    try {
      await updateInterviewMutation.mutateAsync({
        id: interviewCancelId,
        data: { status: "CANCELLED" },
      })
      toast.success(t("jobs.detail.toast_interview_cancelled"))
      setInterviewCancelId(null)
      setActiveInterviewUi(null)
    } catch {
      toast.error(t("jobs.detail.toast_interview_cancel_failed"))
    } finally {
      setInterviewSaveBusy(false)
    }
  }

  const getInterviewStatusBadge = (status: string) => {
    switch (status) {
      case "SCHEDULED":
        return <Badge className="bg-blue-100 text-blue-800">{t("jobs.detail.interview_status.SCHEDULED")}</Badge>
      case "IN_PROGRESS":
        return <Badge className="bg-amber-100 text-amber-900">{t("jobs.detail.interview_status.IN_PROGRESS")}</Badge>
      case "COMPLETED":
        return <Badge className="bg-green-100 text-green-800">{t("jobs.detail.interview_status.COMPLETED")}</Badge>
      case "CANCELLED":
        return <Badge className="bg-gray-100 text-gray-700">{t("jobs.detail.interview_status.CANCELLED")}</Badge>
      case "RESCHEDULED":
        return <Badge className="bg-violet-100 text-violet-800">{t("jobs.detail.interview_status.RESCHEDULED")}</Badge>
      case "NO_SHOW":
        return <Badge className="bg-red-100 text-red-800">{t("jobs.detail.interview_status.NO_SHOW")}</Badge>
      default:
        return <Badge variant="outline">{status.replace(/_/g, " ")}</Badge>
    }
  }

  const getRecommendationBadge = (rec?: string) => {
    if (!rec) return null
    switch (rec) {
      case "STRONG_HIRE":
        return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">{t("jobs.detail.recommendation.STRONG_HIRE")}</Badge>
      case "HIRE":
        return <Badge className="bg-green-100 text-green-800 border-green-200">{t("jobs.detail.recommendation.HIRE")}</Badge>
      case "NEUTRAL":
        return <Badge className="bg-slate-100 text-slate-800 border-slate-200">{t("jobs.detail.recommendation.NEUTRAL")}</Badge>
      case "NO_HIRE":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">{t("jobs.detail.recommendation.NO_HIRE")}</Badge>
      case "STRONG_NO_HIRE":
        return <Badge className="bg-rose-100 text-rose-800 border-rose-200">{t("jobs.detail.recommendation.STRONG_NO_HIRE")}</Badge>
      default:
        return <Badge variant="outline">{rec}</Badge>
    }
  }

  const formatInterviewStageType = (stageType: string) => stageType.replace(/_/g, " ")

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return <Badge className="bg-green-100 text-green-800">{t("jobs.list.status.PUBLISHED")}</Badge>
      case 'DRAFT':
        return <Badge className="bg-yellow-100 text-yellow-800">{t("jobs.list.status.DRAFT")}</Badge>
      case 'CLOSED':
        return <Badge className="bg-gray-100 text-gray-800">{t("jobs.list.status.CLOSED")}</Badge>
      case 'CANCELLED':
        return <Badge className="bg-red-100 text-red-800">{t("jobs.list.status.CANCELLED")}</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'FULL_TIME':
        return <Badge variant="outline">{t("jobs.list.type.FULL_TIME")}</Badge>
      case 'PART_TIME':
        return <Badge variant="outline">{t("jobs.list.type.PART_TIME")}</Badge>
      case 'CONTRACT':
        return <Badge variant="outline">{t("jobs.list.type.CONTRACT")}</Badge>
      case 'INTERNSHIP':
        return <Badge variant="outline">{t("jobs.list.type.INTERNSHIP")}</Badge>
      case 'FREELANCE':
        return <Badge variant="outline">{t("jobs.list.type.FREELANCE")}</Badge>
      default:
        return <Badge variant="outline">{type}</Badge>
    }
  }

  const getApplicationStatusBadge = (status: string) => {
    switch (status) {
      case 'APPLIED':
        return <Badge className="bg-blue-100 text-blue-800">{t("jobs.detail.application_status.APPLIED")}</Badge>
      case 'REVIEWED':
        return <Badge className="bg-purple-100 text-purple-800">{t("jobs.detail.application_status.REVIEWED")}</Badge>
      case 'SHORTLISTED':
        return <Badge className="bg-green-100 text-green-800">{t("jobs.detail.application_status.SHORTLISTED")}</Badge>
      case 'INTERVIEW_SCHEDULED':
        return <Badge className="bg-orange-100 text-orange-800">{t("jobs.detail.application_status.INTERVIEW_SCHEDULED")}</Badge>
      case 'INTERVIEWED':
        return <Badge className="bg-indigo-100 text-indigo-800">{t("jobs.detail.application_status.INTERVIEWED")}</Badge>
      case 'OFFERED':
        return <Badge className="bg-emerald-100 text-emerald-800">{t("jobs.detail.application_status.OFFERED")}</Badge>
      case 'ACCEPTED':
        return <Badge className="bg-green-100 text-green-800">{t("jobs.detail.application_status.ACCEPTED")}</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">{t("jobs.detail.application_status.REJECTED")}</Badge>
      case 'WITHDRAWN':
        return <Badge className="bg-gray-100 text-gray-800">{t("jobs.detail.application_status.WITHDRAWN")}</Badge>
      case 'HIRED':
        return <Badge className="bg-teal-100 text-teal-800 font-semibold">{t("jobs.detail.application_status.HIRED")}</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  // Offer form handler
  const submitCreateOffer = async () => {
    if (!offerTarget) return
    if (!offerDraft.salary || !offerDraft.joiningDate || !offerDraft.position || !offerDraft.department || !offerDraft.expiryDate) {
      toast.error(t("jobs.detail.toast_offer_fields"))
      return
    }
    setOfferSubmitting(true)
    try {
      await createOfferMutation.mutateAsync({
        applicationId: offerTarget.id,
        data: {
          salary: parseFloat(offerDraft.salary),
          joiningDate: offerDraft.joiningDate,
          position: offerDraft.position,
          department: offerDraft.department,
          managerId: offerDraft.managerId || undefined,
          expiryDate: offerDraft.expiryDate,
          notes: offerDraft.notes || undefined,
        },
      })
      toast.success(t("jobs.detail.toast_offer_sent"))
      setOfferTarget(null)
    } catch (err: any) {
      toast.error(err?.message ?? t("jobs.detail.toast_offer_failed"))
    } finally {
      setOfferSubmitting(false)
    }
  }

  const submitUpdateOfferStatus = async (status: string) => {
    if (!offerStatusTarget) return
    try {
      await updateOfferStatusMutation.mutateAsync({
        applicationId: offerStatusTarget.app.id,
        status,
      })
      toast.success(`Offer ${status.toLowerCase()} successfully`)
      setOfferStatusTarget(null)
    } catch (err: any) {
      toast.error(err?.message ?? t("jobs.detail.toast_offer_status_failed"))
    }
  }

  // Hire wizard submit
  const submitHireCandidate = async () => {
    if (!hireTarget) return
    if (!hireDraft.joiningDate) {
      toast.error(t("jobs.detail.toast_joining_required"))
      return
    }
    if (hireDraft.accountMode === "DIRECT" && !hireDraft.password) {
      toast.error("A password is required for direct account creation")
      return
    }
    setHireSubmitting(true)
    try {
      await hireCandidateMutation.mutateAsync({
        applicationId: hireTarget.id,
        data: {
          joiningDate: hireDraft.joiningDate,
          departmentId: hireDraft.departmentId || undefined,
          positionId: hireDraft.positionId || undefined,
          managerId: hireDraft.managerId || undefined,
          salary: hireDraft.salary ? parseFloat(hireDraft.salary) : undefined,
          accountMode: hireDraft.accountMode,
          password: hireDraft.password || undefined,
          initiateOnboarding: hireDraft.initiateOnboarding,
          assetIds: hireDraft.assetIds.length > 0 ? hireDraft.assetIds : undefined,
          sendAnnouncement: hireDraft.sendAnnouncement,
          sendWelcomeEmail: hireDraft.sendWelcomeEmail,
        },
      })
      toast.success(`${hireTarget.candidateName} has been hired! 🎊`)
      setHireTarget(null)
      setHireWizardStep(1)
    } catch (err: any) {
      toast.error(err?.message ?? t("jobs.detail.toast_hire_failed"))
    } finally {
      setHireSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="py-2">
        <DetailPageSkeleton />
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t("jobs.detail.not_found")}</div>
          <p className="text-muted-foreground">{t("jobs.detail.not_found_desc")}</p>
          <Link href="/jobs">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("jobs.detail.back_to_jobs")}
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  // Ensure job has the required properties with fallbacks.
  // getJobById historically omitted _count; derive from loaded arrays when missing.
  const applications = ((job as unknown as Record<string, unknown>).applications ?? []) as JobApplication[]
  const interviews = ((job as unknown as Record<string, unknown>).interviews ?? []) as Interview[]
  const apiCount = job._count
  const jobWithDefaults = {
    ...job,
    _count: {
      applications: Math.max(apiCount?.applications ?? 0, applications.length),
      interviews: Math.max(apiCount?.interviews ?? 0, interviews.length),
    },
    applications,
    interviews,
  }

  const applicationsList = jobWithDefaults.applications as JobApplication[]
  const scheduleBulkTarget =
    selectedApplicationIds.length === 1
      ? applicationsList.find((a) => a.id === selectedApplicationIds[0])
      : undefined

  const interviewAllowsBookingMutations = (status: Interview["status"]) =>
    status !== "COMPLETED" && status !== "CANCELLED"

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/jobs">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("jobs.detail.back")}
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <h1 className="text-3xl font-bold tracking-tight">{job.title}</h1>
              {getStatusBadge(job.status)}
              {getTypeBadge(job.type)}
            </div>
            <p className="text-muted-foreground">
              {t("jobs.detail.meta", {
                department: job.department,
                location: job.location || t("jobs.detail.remote"),
                date: formatDate(job.createdAt),
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {(user?.role === 'ADMIN' || user?.role === 'HR') && (
            <>
              <Link href={`/jobs/${job.id}/edit`}>
                <Button variant="outline">
                  <Edit className="mr-2 h-4 w-4" />
                  {t("jobs.detail.edit")}
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(true)}
                disabled={deleteJobMutation.isPending}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {t("jobs.detail.delete")}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Job Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("jobs.detail.stats_applications")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jobWithDefaults._count.applications}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("jobs.detail.stats_interviews")}</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jobWithDefaults._count.interviews}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("jobs.detail.posted")}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {job.postedDate ? formatDate(job.postedDate) : t("jobs.detail.not_posted")}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("jobs.detail.deadline_label")}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {job.deadline ? formatDate(job.deadline) : t("jobs.detail.no_deadline")}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Job Details Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-4 min-w-[420px] w-full">
            <TabsTrigger value="overview">{t("jobs.detail.tab_overview")}</TabsTrigger>
            <TabsTrigger value="applications">{t("jobs.detail.tab_applications", { count: jobWithDefaults._count.applications })}</TabsTrigger>
            <TabsTrigger value="interviews">{t("jobs.detail.tab_interviews", { count: jobWithDefaults._count.interviews })}</TabsTrigger>
            <TabsTrigger value="details">{t("jobs.detail.tab_details")}</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("jobs.detail.job_description")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <RichTextHtml html={job.description} className="max-w-none" />
                </CardContent>
              </Card>

              {job.requirements && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("jobs.detail.requirements")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <RichTextHtml html={job.requirements} className="max-w-none" />
                  </CardContent>
                </Card>
              )}

              {job.benefits && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("jobs.detail.benefits")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <RichTextHtml html={job.benefits} className="max-w-none" />
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("jobs.detail.job_details")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                    <span>{job.location || t("jobs.detail.remote")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{job.experienceLevel || t("jobs.list.any_level")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {job.salaryRange || 
                       (job.salaryMin && job.salaryMax ? 
                        `$${job.salaryMin.toLocaleString()} - $${job.salaryMax.toLocaleString()}` : 
                        t("jobs.list.salary_not_specified")
                       )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{job.isRemote ? t("jobs.form.remote_allowed") : t("jobs.detail.onsite_only", "On-site only")}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("jobs.detail.created_by_title", "Created By")}</CardTitle>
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
              <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                <div>
                  <CardTitle>{t("jobs.detail.applications_title")}</CardTitle>
                  <CardDescription>
                    {t("jobs.detail.applications_count_desc", { 
                      total: jobWithDefaults._count.applications, 
                      filtered: filteredApplications.length,
                      defaultValue: `{{total}} applications received · showing {{filtered}} matching your filters`
                    })}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {applicationsList.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.detail.no_applications_yet")}</h3>
                  <p className="text-muted-foreground">{t("jobs.detail.applications_empty")}</p>
                </div>
              ) : filteredApplications.length === 0 ? (
                <div className="text-center py-8">
                  <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.detail.no_filter_match")}</h3>
                  <p className="text-muted-foreground mb-4">
                    {t("jobs.detail.adjust_filters_hint", "Try clearing search or widening the pipeline filter.")}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setApplicationStatusFilter("all")
                      setAppSearch("")
                    }}
                  >
                    {t("jobs.detail.reset_filters", "Reset filters")}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative min-w-[200px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        className="pl-9"
                        placeholder={t("jobs.detail.search_applicants")}
                        value={appSearch}
                        onChange={(event) => setAppSearch(event.target.value)}
                      />
                    </div>
                    <Select
                      value={applicationStatusFilter}
                      onValueChange={(v: (typeof APPLICATION_FILTER_STATUSES)[number]) =>
                        setApplicationStatusFilter(v)
                      }
                    >
                      <SelectTrigger className="w-[200px]" size="sm">
                        <SelectValue placeholder={t("jobs.detail.pipeline_placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {APPLICATION_FILTER_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s === "all" ? t("jobs.detail.all_stages") : s.replace(/_/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {canScreenCandidates ? (
                      <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
                        <Checkbox
                          id="applications-select-visible"
                          checked={
                            filteredApplications.length > 0 &&
                            filteredApplications.every((application) =>
                              selectedApplicationIds.includes(application.id)
                            )
                          }
                          onCheckedChange={() => toggleSelectAllFiltered()}
                          disabled={
                            filteredApplications.length === 0 ||
                            bulkActionBusy ||
                            scheduleSubmitting
                          }
                          aria-labelledby="applications-select-visible-label"
                        />
                        <Label
                          id="applications-select-visible-label"
                          htmlFor="applications-select-visible"
                          className="cursor-pointer text-xs font-normal"
                        >
                          {t("jobs.detail.select_visible", { count: filteredApplications.length })}
                        </Label>
                      </div>
                    ) : null}
                  </div>
                  {canScreenCandidates && selectedApplicationIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3">
                      <span className="text-sm font-medium">
                        {t("jobs.detail.selected_count", { count: selectedApplicationIds.length })}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={clearApplicationSelection}
                        disabled={bulkActionBusy || scheduleSubmitting}
                      >
                        {t("jobs.detail.clear")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={bulkActionBusy || pendingApplicationId !== null}
                        onClick={() => runBulkApplicationStatus("REVIEWED")}
                      >
                        {bulkActionBusy ? (
                          <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                        ) : null}
                        {t("jobs.detail.mark_reviewed")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={bulkActionBusy || pendingApplicationId !== null}
                        onClick={() => runBulkApplicationStatus("SHORTLISTED")}
                      >
                        {t("jobs.detail.bulk_shortlist")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={bulkActionBusy || pendingApplicationId !== null}
                        className="text-destructive hover:text-destructive"
                        onClick={() => runBulkApplicationStatus("REJECTED")}
                      >
                        {t("jobs.detail.bulk_reject_btn")}
                      </Button>
                      {canScheduleInterview && scheduleBulkTarget && applicationCanScheduleInterview(scheduleBulkTarget) ? (
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          onClick={() => openScheduleDialog(scheduleBulkTarget)}
                          disabled={scheduleSubmitting || bulkActionBusy}
                        >
                          <CalendarPlus className="mr-2 h-3 w-3" />
                          {t("jobs.detail.schedule_interview")}
                        </Button>
                      ) : canScheduleInterview && selectedApplicationIds.length > 1 ? (
                        <span className="text-xs text-muted-foreground">
                          {t("jobs.detail.schedule_one_only")}
                        </span>
                      ) : null}
                    </div>
                  )}
                  {filteredApplications.map((application) => {
                    const selectable = selectedApplicationIds.includes(application.id)
                    return (
                      <Card key={application.id}>
                        <CardContent className="pt-4">
                          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                            <div className="flex gap-3">
                              {canScreenCandidates ? (
                                <div className="pt-1">
                                  <Checkbox
                                    checked={selectable}
                                    onCheckedChange={(value) =>
                                      toggleApplicationSelected(
                                        application.id,
                                        Boolean(value === true),
                                      )}
                                    aria-label={`Select ${application.candidateName}`}
                                    disabled={
                                      bulkActionBusy ||
                                      scheduleSubmitting ||
                                      pendingApplicationId === application.id
                                    }
                                  />
                                </div>
                              ) : null}
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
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
                                  <span>{t("jobs.detail.applied_on", { date: formatDate(application.appliedDate), defaultValue: `Applied ${formatDate(application.appliedDate)}` })}</span>
                                </div>
                                {application.experience && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <User className="h-3 w-3" />
                                    <span>{t("jobs.detail.experience_years", "{{count}} years experience", { count: Number(application.experience) || 0 })}</span>
                                  </div>
                                )}
                                {application.rating && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Star className="h-3 w-3" />
                                    <span>{t("jobs.detail.rating_value", { rating: application.rating, defaultValue: `${application.rating}/5 rating` })}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {(resolveResumeFileUrl(application) != null ||
                                isPlaintextResume(application)) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const fileUrl = resolveResumeFileUrl(application)
                                    if (fileUrl != null) {
                                      openResumeInNewTab(application)
                                      return
                                    }
                                    setViewApplication(application as ApplicationViewModel)
                                  }}
                                >
                                  <FileText className="mr-2 h-3 w-3" />
                                  {t("jobs.detail.resume")}
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setViewApplication(application as ApplicationViewModel)}
                              >
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.detail.view")}
                              </Button>
                              {canScheduleInterview && applicationCanScheduleInterview(application) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openScheduleDialog(application)}
                                  disabled={scheduleSubmitting}
                                >
                                  <CalendarPlus className="mr-2 h-3 w-3" />
                                  {t("jobs.detail.schedule")}
                                </Button>
                              )}
                              {canScreenCandidates ? (
                                <div className="flex flex-wrap items-center gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      handleApplicationStatusChange(application.id, "SHORTLISTED")
                                    }
                                    disabled={
                                      pendingApplicationId === application.id ||
                                      bulkActionBusy ||
                                      application.status === "REJECTED" ||
                                      application.status === "WITHDRAWN" ||
                                      application.status === "HIRED"
                                    }
                                  >
                                    <CheckCircle className="mr-2 h-3 w-3" />
                                    {t("jobs.detail.shortlist")}
                                  </Button>
                                  {(user?.role === "ADMIN" || user?.role === "HR") &&
                                    (application.status === "INTERVIEWED" || application.status === "SHORTLISTED") &&
                                    !(application as any).offer && (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-500"
                                        onClick={() => {
                                          setOfferDraft({
                                            salary: "",
                                            joiningDate: "",
                                            position: (job as any).title ?? "",
                                            department: (job as any).department ?? "",
                                            managerId: "",
                                            expiryDate: "",
                                            notes: "",
                                          })
                                          setOfferTarget(application)
                                        }}
                                      >
                                        <Gift className="mr-2 h-3 w-3" />
                                        {t("jobs.detail.send_offer")}
                                      </Button>
                                    )}
                                  {(user?.role === "ADMIN" || user?.role === "HR") &&
                                    (application.status === "OFFERED" || application.status === "ACCEPTED" || application.status === "INTERVIEWED") &&
                                    !application.hiredUserId && (
                                      <Button
                                        variant="default"
                                        size="sm"
                                        className="bg-teal-600 hover:bg-teal-700 text-white"
                                        onClick={() => {
                                          setHireDraft({
                                            joiningDate: "",
                                            departmentId: "",
                                            positionId: "",
                                            managerId: "",
                                            salary: "",
                                            accountMode: "INVITE",
                                            password: "",
                                            initiateOnboarding: true,
                                            assetIds: [],
                                            sendAnnouncement: true,
                                            sendWelcomeEmail: true,
                                          })
                                          setHireWizardStep(1)
                                          setHireTarget(application)
                                        }}
                                      >
                                        <Briefcase className="mr-2 h-3 w-3" />
                                        {t("jobs.detail.hire")}
                                      </Button>
                                    )}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      handleApplicationStatusChange(application.id, "REJECTED")
                                    }
                                    disabled={
                                      pendingApplicationId === application.id ||
                                      bulkActionBusy ||
                                      application.status === "REJECTED" ||
                                      application.status === "WITHDRAWN" ||
                                      application.status === "HIRED"
                                    }
                                  >
                                    <XCircle className="mr-2 h-3 w-3" />
                                    {t("jobs.detail.reject")}
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Interviews Tab */}
        <TabsContent value="interviews">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.detail.interviews")}</CardTitle>
              <CardDescription>
                {t("jobs.detail.interviews_count_desc", { count: jobWithDefaults._count.interviews, defaultValue: `{{count}} interviews for this job · update status without leaving the hiring flow` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {jobWithDefaults.interviews.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("jobs.detail.no_interviews_scheduled")}</h3>
                  <p className="text-muted-foreground mb-6">
                    {t("jobs.detail.shortlist_hint")}
                  </p>
                  {(user?.role === "ADMIN" || user?.role === "HR") && applicationsList.some(applicationCanScheduleInterview) ? (
                    <Button variant="outline" onClick={() => setActiveTab("applications")}>
                      {t("jobs.detail.go_applications")}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4">
                  {(jobWithDefaults.interviews as Interview[]).map((interviewRow) => {
                    const actionable = interviewAllowsBookingMutations(interviewRow.status)
                    return (
                      <Card key={interviewRow.id}>
                        <CardContent className="pt-4">
                          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold">{interviewRow.application?.candidateName}</h3>
                                <Badge variant="outline">{formatInterviewStageType(interviewRow.type)}</Badge>
                                {getInterviewStatusBadge(interviewRow.status)}
                                {interviewRow.round && (
                                  <Badge variant="secondary" className="bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200">
                                    {t("jobs.detail.round", { round: interviewRow.round })}
                                  </Badge>
                                )}
                                {interviewRow.recommendation && getRecommendationBadge(interviewRow.recommendation)}
                              </div>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                <span>
                                  {t("jobs.detail.interview_time", { date: formatDate(interviewRow.scheduledDate), time: interviewRow.scheduledTime, defaultValue: `{{date}} at {{time}}` })}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <User className="h-3 w-3" />
                                <span>{t("jobs.detail.interviewer", { name: interviewRow.interviewer })}</span>
                              </div>
                              {interviewRow.location ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <MapPin className="h-3 w-3" />
                                  <span>{interviewRow.location}</span>
                                </div>
                              ) : null}
                              {interviewRow.meetingLink ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <ExternalLink className="h-3 w-3" />
                                  <a
                                    href={interviewRow.meetingLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-primary underline-offset-4 hover:underline"
                                  >
                                    {t("jobs.detail.meeting_link")}
                                  </a>
                                </div>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openInterviewPanel(interviewRow)}
                              >
                                <Eye className="mr-2 h-3 w-3" />
                                {t("jobs.detail.view")}
                              </Button>
                              {interviewRow.status === "COMPLETED" && (canModifyInterviewBooking || user?.role === "ADMIN" || user?.role === "HR") && interviewRow.application ? (
                                <Button
                                  variant="default"
                                  size="sm"
                                  className="bg-green-600 hover:bg-green-700 text-white font-medium"
                                  onClick={() => openScheduleDialog(interviewRow.application as any)}
                                  disabled={interviewSaveBusy}
                                >
                                  <Plus className="mr-2 h-3 w-3" />
                                  {t("jobs.detail.advance_next_round")}
                                </Button>
                              ) : null}
                              {canModifyInterviewBooking && actionable ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setActiveInterviewUi({
                                      interview: interviewRow,
                                      editing: true,
                                      draft: interviewDraftFromRow(interviewRow),
                                    })
                                  }
                                  disabled={interviewSaveBusy}
                                >
                                  <PencilLine className="mr-2 h-3 w-3" />
                                  {t("jobs.detail.reschedule")}
                                </Button>
                              ) : null}
                              {canModifyInterviewBooking && actionable ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => setInterviewCancelId(interviewRow.id)}
                                  disabled={interviewSaveBusy}
                                >
                                  <Ban className="mr-2 h-3 w-3" />
                                  {t("jobs.detail.cancel")}
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Details Tab */}
        <TabsContent value="details">
          <Card>
            <CardHeader>
              <CardTitle>{t("jobs.detail.job_details")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.job_id")}</Label>
                  <p className="text-sm text-muted-foreground">{job.id}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.status")}</Label>
                  <p className="text-sm text-muted-foreground">{job.status}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.type")}</Label>
                  <p className="text-sm text-muted-foreground">{job.type}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.department")}</Label>
                  <p className="text-sm text-muted-foreground">{job.department}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.location")}</Label>
                  <p className="text-sm text-muted-foreground">{job.location || t("jobs.detail.remote")}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.experience_level")}</Label>
                  <p className="text-sm text-muted-foreground">{job.experienceLevel || t("jobs.list.any_level")}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.remote_work")}</Label>
                  <p className="text-sm text-muted-foreground">{job.isRemote ? t("common.yes") : t("common.no")}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.active")}</Label>
                  <p className="text-sm text-muted-foreground">{job.isActive ? t("common.yes") : t("common.no")}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.created")}</Label>
                  <p className="text-sm text-muted-foreground">{formatDate(job.createdAt)}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">{t("jobs.detail.last_updated")}</Label>
                  <p className="text-sm text-muted-foreground">{formatDate(job.updatedAt)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={viewApplication !== null}
        onOpenChange={(open) => {
          if (!open) setViewApplication(null)
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewApplication?.candidateName ?? t("jobs.detail.application_dialog_title")}</DialogTitle>
            <DialogDescription>
              {t("jobs.detail.application_details_for", { title: job.title, defaultValue: `Application details for “{{title}}”.` })}
            </DialogDescription>
          </DialogHeader>
          {viewApplication && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">{getApplicationStatusBadge(viewApplication.status)}</div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.email")}</p>
                <p className="mt-0.5 flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <a href={`mailto:${viewApplication.candidateEmail}`} className="text-primary underline-offset-4 hover:underline">
                    {viewApplication.candidateEmail}
                  </a>
                </p>
              </div>
              {viewApplication.candidatePhone && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.phone")}</p>
                  <p className="mt-0.5 flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <a href={`tel:${viewApplication.candidatePhone}`} className="text-primary underline-offset-4 hover:underline">
                      {viewApplication.candidatePhone}
                    </a>
                  </p>
                </div>
              )}
              {viewApplication.appliedDate && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.applied")}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-foreground">
                    <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                    {formatDate(viewApplication.appliedDate)}
                  </p>
                </div>
              )}
              {viewApplication.experience !== undefined && viewApplication.experience !== "" && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.experience")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">{viewApplication.experience}</p>
                </div>
              )}
              {viewApplication.rating != null && (
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {t("jobs.detail.rating_value", { rating: viewApplication.rating, defaultValue: `Rating: ${viewApplication.rating}/5` })}
                  </span>
                </div>
              )}
              {viewApplication.coverLetter && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.cover_letter")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">{viewApplication.coverLetter}</p>
                </div>
              )}
              {viewApplication.notes && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.internal_notes")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">{viewApplication.notes}</p>
                </div>
              )}
              {viewApplication.rejectionReason && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.rejection_reason")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">{viewApplication.rejectionReason}</p>
                </div>
              )}
              {isPlaintextResume(viewApplication) && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.resume_text")}</p>
                  <p className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-2 text-foreground">
                    {viewApplication.resume}
                  </p>
                </div>
              )}
              {resolveResumeFileUrl(viewApplication) != null && (
                <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => openResumeInNewTab(viewApplication)}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {t("jobs.detail.open_resume_file")}
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Sheet
        open={activeInterviewUi !== null}
        onOpenChange={(open) => {
          if (!open && !interviewSaveBusy) setActiveInterviewUi(null)
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>
              {activeInterviewUi?.editing ? t("jobs.detail.interview_update_slot") : t("jobs.detail.interview_details")}
            </SheetTitle>
            <SheetDescription>
              {activeInterviewUi?.interview.application?.candidateName
                ? t("jobs.detail.interview_candidate", { name: activeInterviewUi.interview.application.candidateName, defaultValue: `Candidate · ${activeInterviewUi.interview.application.candidateName}` })
                : job.title}{" "}
              · {t("jobs.detail.interview_stage", { stage: activeInterviewUi ? formatInterviewStageType(activeInterviewUi.interview.type) : "", defaultValue: `Stage ${activeInterviewUi ? formatInterviewStageType(activeInterviewUi.interview.type) : ""}` })}
            </SheetDescription>
          </SheetHeader>
          {activeInterviewUi && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
              {!activeInterviewUi.editing ? (
                <div className="space-y-4 text-sm">
                  <div className="flex flex-wrap gap-2">
                    {getInterviewStatusBadge(activeInterviewUi.interview.status)}
                    {activeInterviewUi.interview.round && (
                      <Badge variant="secondary" className="bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200">
                        {t("jobs.detail.round", { round: activeInterviewUi.interview.round })}
                      </Badge>
                    )}
                    {activeInterviewUi.interview.recommendation && getRecommendationBadge(activeInterviewUi.interview.recommendation)}
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.when", "When")}</p>
                    <p className="mt-1 flex items-center gap-2 text-foreground">
                      <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                      {t("jobs.detail.interview_time", { date: formatDate(activeInterviewUi.interview.scheduledDate), time: activeInterviewUi.interview.scheduledTime, defaultValue: `{{date}} at {{time}}` })}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.interviewer_label", "Interviewer")}</p>
                    <p className="mt-1 flex items-center gap-2">
                      <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                      {activeInterviewUi.interview.interviewer}
                      {activeInterviewUi.interview.interviewerUser?.email ? (
                        <span className="text-muted-foreground">
                          ({activeInterviewUi.interview.interviewerUser.email})
                        </span>
                      ) : null}
                    </p>
                  </div>
                  {activeInterviewUi.interview.location ? (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.location")}</p>
                      <p className="mt-1 flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {activeInterviewUi.interview.location}
                      </p>
                    </div>
                  ) : null}
                  {activeInterviewUi.interview.meetingLink ? (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.meeting_link")}</p>
                      <a
                        href={activeInterviewUi.interview.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-2 text-primary underline-offset-4 hover:underline"
                      >
                        <ExternalLink className="h-4 w-4" />
                        {t("jobs.detail.join_meeting")}
                      </a>
                    </div>
                  ) : null}
                  {(activeInterviewUi.interview.notes || activeInterviewUi.interview.scorecard) ? (() => {
                    const SKILLS_KEY = "__skills__"
                    const raw = activeInterviewUi.interview.notes || ""
                    const idx = raw.indexOf(SKILLS_KEY)
                    const suggestions = idx !== -1 ? raw.slice(0, idx).trim() : raw
                    let skills: { skill: string; rating: number }[] = activeInterviewUi.interview.scorecard || []
                    if (skills.length === 0 && idx !== -1) {
                      try { skills = JSON.parse(raw.slice(idx + SKILLS_KEY.length)) } catch { /* */ }
                    }
                    const ratedSkills = skills.filter((s) => s.rating > 0)
                    return (
                      <>
                        {suggestions && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.internal_notes")}</p>
                            <p className="mt-1 whitespace-pre-wrap text-foreground">{suggestions}</p>
                          </div>
                        )}
                        {ratedSkills.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.skills_assessment", "Skills Assessment")}</p>
                            <div className="mt-2 rounded-lg border border-border divide-y divide-border">
                              {ratedSkills.map((sk, i) => (
                                <div key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                                  <span className="text-sm text-foreground">{sk.skill}</span>
                                  <span className="flex items-center gap-0.5">
                                    {[1,2,3,4,5].map((n) => (
                                      <Star
                                        key={n}
                                        className={`h-3.5 w-3.5 ${n <= sk.rating ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}`}
                                      />
                                    ))}
                                    <span className="ml-1 text-xs text-muted-foreground">{sk.rating}/5</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )
                  })() : null}
                  {activeInterviewUi.interview.feedback ? (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.feedback", "Feedback")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-foreground">
                        {activeInterviewUi.interview.feedback}
                      </p>
                    </div>
                  ) : null}
                  {(activeInterviewUi.interview.rating != null ||
                    activeInterviewUi.interview.duration != null) && (
                    <div className="flex flex-wrap gap-4 text-foreground">
                      {activeInterviewUi.interview.rating != null && (
                        <span className="flex items-center gap-2">
                          <Star className="h-4 w-4 text-muted-foreground" />
                          {t("jobs.detail.rating_value", { rating: activeInterviewUi.interview.rating, defaultValue: `${activeInterviewUi.interview.rating}/5` })}
                        </span>
                      )}
                      {activeInterviewUi.interview.duration != null && (
                        <span className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {t("jobs.detail.duration_minutes", { minutes: activeInterviewUi.interview.duration, defaultValue: `${activeInterviewUi.interview.duration} minutes` })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-3 text-sm">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="intr-date">{t("common.date")}</Label>
                      <Input
                        id="intr-date"
                        type="date"
                        value={activeInterviewUi.draft.scheduledDate}
                        className="mt-1"
                        onChange={(e) =>
                          setActiveInterviewUi((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  draft: { ...prev.draft, scheduledDate: e.target.value },
                                }
                              : prev
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor="intr-time">{t("jobs.detail.start_time", "Start time")}</Label>
                      <Input
                        id="intr-time"
                        type="time"
                        value={activeInterviewUi.draft.scheduledTime}
                        className="mt-1"
                        onChange={(e) =>
                          setActiveInterviewUi((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  draft: { ...prev.draft, scheduledTime: e.target.value },
                                }
                              : prev
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("jobs.detail.stage_type", "Stage type")}</Label>
                    <Select
                      value={activeInterviewUi.draft.type}
                      onValueChange={(v) =>
                        setActiveInterviewUi((prev) =>
                          prev
                            ? { ...prev, draft: { ...prev.draft, type: v as Interview["type"] } }
                            : prev
                        )
                      }
                    >
                      <SelectTrigger className="w-full mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INTERVIEW_STAGE_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {formatInterviewStageType(t)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("jobs.detail.interviewer_label", "Interviewer")}</Label>
                    <Select
                      value={activeInterviewUi.draft.interviewerId || "__unassigned"}
                      onValueChange={(value) =>
                        setActiveInterviewUi((prev) => {
                          if (!prev) return prev
                          if (value === "__unassigned") {
                            return {
                              ...prev,
                              draft: { ...prev.draft, interviewerId: "", interviewer: "" },
                            }
                          }
                          const person = eligibleInterviewers.find((p) => p.id === value)
                          return person
                            ? {
                                ...prev,
                                draft: {
                                  ...prev.draft,
                                  interviewerId: person.id,
                                  interviewer:
                                    `${person.firstName} ${person.lastName}`.trim(),
                                },
                              }
                            : prev
                        })
                      }
                    >
                      <SelectTrigger className="w-full mt-1">
                        <SelectValue
                          placeholder={eligibleLoading ? t("jobs.detail.loading_roster") : t("jobs.detail.assign_interviewer")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__unassigned">{t("common.none")}</SelectItem>
                        {eligibleInterviewers.map((person) => (
                          <SelectItem key={person.id} value={person.id}>
                            {`${person.firstName} ${person.lastName}`.trim()} ({person.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="intr-loc">{t("jobs.detail.location")}</Label>
                    <Input
                      id="intr-loc"
                      className="mt-1"
                      value={activeInterviewUi.draft.location}
                      onChange={(e) =>
                        setActiveInterviewUi((prev) =>
                          prev
                            ? { ...prev, draft: { ...prev.draft, location: e.target.value } }
                            : prev
                        )
                      }
                      placeholder={t("jobs.detail.room_optional")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="intr-link">{t("jobs.detail.meeting_link")}</Label>
                    <Input
                      id="intr-link"
                      className="mt-1"
                      value={activeInterviewUi.draft.meetingLink}
                      onChange={(e) =>
                        setActiveInterviewUi((prev) =>
                          prev
                            ? { ...prev, draft: { ...prev.draft, meetingLink: e.target.value } }
                            : prev
                        )
                      }
                      placeholder="https://..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="intr-notes">{t("jobs.detail.internal_notes")}</Label>
                    <Textarea
                      id="intr-notes"
                      className="mt-1"
                      rows={3}
                      value={activeInterviewUi.draft.notes}
                      onChange={(e) =>
                        setActiveInterviewUi((prev) =>
                          prev ? { ...prev, draft: { ...prev.draft, notes: e.target.value } } : prev
                        )
                      }
                    />
                  </div>
                </div>
              )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 border-t bg-background px-6 py-4">
                {!activeInterviewUi.editing ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 min-w-[100px]"
                      onClick={() => setActiveInterviewUi(null)}
                    >
                      {t("jobs.detail.close")}
                    </Button>
                    {canModifyInterviewBooking &&
                    interviewAllowsBookingMutations(activeInterviewUi.interview.status) ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          className="flex-1 min-w-[100px]"
                          onClick={() =>
                            setActiveInterviewUi((prev) =>
                              prev ? { ...prev, editing: true } : prev
                            )
                          }
                        >
                          <PencilLine className="mr-2 h-4 w-4" />
                          {t("jobs.detail.edit")}
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          className="flex-1 min-w-[100px]"
                          onClick={() => {
                            const tid = activeInterviewUi.interview.id
                            setActiveInterviewUi(null)
                            setInterviewCancelId(tid)
                          }}
                        >
                          {t("jobs.detail.cancel_interview_btn")}
                        </Button>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      className="flex-1"
                      onClick={() => resetInterviewDraft()}
                      disabled={interviewSaveBusy}
                    >
                      {t("jobs.detail.discard_edits", "Discard edits")}
                    </Button>
                    <Button
                      type="button"
                      className="flex-1"
                      onClick={() => saveInterviewReschedule()}
                      disabled={interviewSaveBusy}
                    >
                      {interviewSaveBusy ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      {t("jobs.detail.save_updates", "Save updates")}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet
        open={scheduleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !scheduleSubmitting) setScheduleTarget(null)
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("jobs.detail.schedule_interview")}</SheetTitle>
            <SheetDescription>
              {scheduleTarget
                ? t("jobs.detail.plan_conversation", { name: scheduleTarget.candidateName, defaultValue: `Plan a conversation with {{name}}.` })
                : t("jobs.detail.schedule_invite")}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5">
          {scheduleTarget ? (
            <div className="grid gap-3 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("jobs.detail.candidate")}</p>
                <p className="font-medium">{scheduleTarget.candidateName}</p>
                <p className="text-xs text-muted-foreground">{scheduleTarget.candidateEmail}</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="sch-date">{t("common.date")}</Label>
                  <Input
                    id="sch-date"
                    type="date"
                    className="mt-1"
                    value={scheduleDraft.scheduledDate}
                    onChange={(e) =>
                      setScheduleDraft((draft) => ({ ...draft, scheduledDate: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="sch-time">{t("jobs.detail.start_time", "Start time")}</Label>
                  <Input
                    id="sch-time"
                    type="time"
                    className="mt-1"
                    value={scheduleDraft.scheduledTime}
                    onChange={(e) =>
                      setScheduleDraft((draft) => ({ ...draft, scheduledTime: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Stage type</Label>
                <Select
                  value={scheduleDraft.type}
                  onValueChange={(v) =>
                    setScheduleDraft((draft) => ({ ...draft, type: v as Interview["type"] }))
                  }
                >
                  <SelectTrigger className="w-full mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INTERVIEW_STAGE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {formatInterviewStageType(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Interviewer</Label>
                <Select
                  value={scheduleDraft.interviewerId || "__unassigned"}
                  onValueChange={(value) => {
                    setScheduleDraft((draft) => {
                      if (value === "__unassigned") {
                        return { ...draft, interviewerId: "", interviewer: "" }
                      }
                      const person = eligibleInterviewers.find((p) => p.id === value)
                      return person
                        ? {
                            ...draft,
                            interviewerId: person.id,
                            interviewer: `${person.firstName} ${person.lastName}`.trim(),
                          }
                        : draft
                    })
                  }}
                >
                  <SelectTrigger className="w-full mt-1">
                    <SelectValue placeholder={t("jobs.detail.assign_interviewer")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unassigned">Unassigned</SelectItem>
                    {eligibleInterviewers.map((person) => (
                      <SelectItem key={person.id} value={person.id}>
                        {`${person.firstName} ${person.lastName}`.trim()} ({person.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="sch-loc">Location</Label>
                <Input
                  id="sch-loc"
                  className="mt-1"
                  placeholder={t("jobs.detail.schedule_room")}
                  value={scheduleDraft.location}
                  onChange={(e) =>
                    setScheduleDraft((draft) => ({ ...draft, location: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sch-link">Meeting link</Label>
                <Input
                  id="sch-link"
                  className="mt-1"
                  placeholder={t("jobs.detail.schedule_link")}
                  value={scheduleDraft.meetingLink}
                  onChange={(e) =>
                    setScheduleDraft((draft) => ({ ...draft, meetingLink: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sch-notes">Notes</Label>
                <Textarea
                  id="sch-notes"
                  rows={3}
                  value={scheduleDraft.notes}
                  className="mt-1"
                  onChange={(e) =>
                    setScheduleDraft((draft) => ({ ...draft, notes: e.target.value }))
                  }
                />
              </div>
            </div>
          ) : null}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button
                variant="outline"
                type="button"
                className="flex-1"
                disabled={scheduleSubmitting}
                onClick={() => setScheduleTarget(null)}
              >
                {t("jobs.detail.close")}
              </Button>
              <Button type="button" className="flex-1" onClick={() => submitScheduleInterview()} disabled={scheduleSubmitting}>
                {scheduleSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CalendarPlus className="mr-2 h-4 w-4" />
                )}
                {t("jobs.detail.confirm_schedule")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={interviewCancelId !== null}
        onOpenChange={(open) => {
          if (!open && !interviewSaveBusy) setInterviewCancelId(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("jobs.detail.cancel_interview_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("jobs.detail.cancel_interview_desc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={interviewSaveBusy}>{t("jobs.detail.back")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault()
                confirmInterviewCancel()
              }}
              disabled={interviewSaveBusy}
            >
              {interviewSaveBusy ? t("jobs.detail.working") : t("jobs.detail.cancel_interview_btn")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("jobs.list.delete_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("jobs.list.delete_desc", { title: job.title })}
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
              {deleteJobMutation.isPending ? t("jobs.list.deleting") : t("jobs.detail.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Offer Drawer ──────────────────────────────────────────────────── */}
      <Sheet open={offerTarget !== null} onOpenChange={(open) => { if (!open && !offerSubmitting) setOfferTarget(null) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-lg overflow-y-auto">
          <SheetHeader className="px-6 pt-6 pb-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-emerald-600" />
              {t("jobs.detail.send_offer_title")}
            </SheetTitle>
            <SheetDescription>
              {offerTarget?.candidateName} · {(offerTarget as any)?.candidateEmail}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="offer-position">Position *</Label>
                <Input
                  id="offer-position"
                  value={offerDraft.position}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, position: e.target.value }))}
                  placeholder="e.g. Senior Engineer"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="offer-department">Department *</Label>
                <Input
                  id="offer-department"
                  value={offerDraft.department}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, department: e.target.value }))}
                  placeholder="e.g. Engineering"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="offer-salary">Annual Salary (USD) *</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="offer-salary"
                  type="number"
                  min={0}
                  step={1000}
                  className="pl-9"
                  value={offerDraft.salary}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, salary: e.target.value }))}
                  placeholder="85000"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="offer-joining">Joining Date *</Label>
                <Input
                  id="offer-joining"
                  type="date"
                  value={offerDraft.joiningDate}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, joiningDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="offer-expiry">Offer Expires *</Label>
                <Input
                  id="offer-expiry"
                  type="date"
                  value={offerDraft.expiryDate}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, expiryDate: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="offer-notes">Notes (optional)</Label>
              <Textarea
                id="offer-notes"
                rows={3}
                value={offerDraft.notes}
                onChange={(e) => setOfferDraft((d) => ({ ...d, notes: e.target.value }))}
                placeholder={t("jobs.detail.offer_terms_placeholder")}
              />
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              <strong>📧 Email notice:</strong> An offer letter email will be sent to the candidate automatically after saving.
            </div>
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" disabled={offerSubmitting} onClick={() => setOfferTarget(null)}>
              Cancel
            </Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={submitCreateOffer} disabled={offerSubmitting}>
              {offerSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Gift className="mr-2 h-4 w-4" />}
              Send Offer
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Hire Wizard Dialog ─────────────────────────────────────────────── */}
      <Dialog open={hireTarget !== null} onOpenChange={(open) => { if (!open && !hireSubmitting) { setHireTarget(null); setHireWizardStep(1) } }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-teal-600" />
              {t("jobs.hire.title", "Hire Candidate")} — {hireTarget?.candidateName}
            </DialogTitle>
            <DialogDescription>
              {t("jobs.hire.step_of", { current: hireWizardStep, total: 3 })} ·{" "}
              {hireWizardStep === 1 ? t("jobs.detail.hire_step_1") : hireWizardStep === 2 ? t("jobs.detail.hire_step_2") : t("jobs.detail.hire_step_3")}
            </DialogDescription>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center gap-1 mb-2">
            {([1, 2, 3] as const).map((step) => (
              <div key={step} className="flex items-center gap-1">
                <div className={`h-2 rounded-full flex-1 min-w-[64px] transition-colors ${hireWizardStep >= step ? "bg-teal-600" : "bg-muted"}`} />
                {step < 3 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
              </div>
            ))}
          </div>

          {/* Step 1: Employment details */}
          {hireWizardStep === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="hire-joining">{t("jobs.hire.joining_date", "Joining Date")} *</Label>
                <Input
                  id="hire-joining"
                  type="date"
                  value={hireDraft.joiningDate}
                  onChange={(e) => setHireDraft((d) => ({ ...d, joiningDate: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hire-salary">{t("jobs.hire.salary_optional", "Salary (optional)")}</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="hire-salary"
                    type="number"
                    min={0}
                    className="pl-9"
                    placeholder={t("jobs.detail.salary_placeholder")}
                    value={hireDraft.salary}
                    onChange={(e) => setHireDraft((d) => ({ ...d, salary: e.target.value }))}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("jobs.hire.configured_after", "Department and position can be configured from the employee profile after hiring.")}
              </p>
            </div>
          )}

          {/* Step 2: Account creation */}
          {hireWizardStep === 2 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t("jobs.hire.account_mode", "Account Creation Mode")}</Label>
                <div className="grid grid-cols-2 gap-3">
                  {(["INVITE", "DIRECT"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHireDraft((d) => ({ ...d, accountMode: mode }))}
                      className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left text-sm transition-colors ${hireDraft.accountMode === mode ? "border-teal-600 bg-teal-50 text-teal-800" : "border-border hover:bg-muted/50"}`}
                    >
                      {mode === "INVITE" ? (
                        <>
                          <span className="font-semibold flex items-center gap-1"><Mail className="h-4 w-4" /> {t("jobs.hire.invite_link", "Invite Link")}</span>
                          <span className="text-xs text-muted-foreground">{t("jobs.hire.invite_desc", "Send a secure invite email; employee sets their own password.")}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-semibold flex items-center gap-1"><Lock className="h-4 w-4" /> {t("jobs.hire.direct_create", "Direct Create")}</span>
                          <span className="text-xs text-muted-foreground">{t("jobs.hire.direct_desc", "Set a temporary password now; share it securely.")}</span>
                        </>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              {hireDraft.accountMode === "DIRECT" && (
                <div className="space-y-1">
                  <Label htmlFor="hire-password">{t("jobs.hire.temp_password", "Temporary Password")} *</Label>
                  <Input
                    id="hire-password"
                    type="password"
                    placeholder={t("jobs.detail.password_placeholder")}
                    value={hireDraft.password}
                    onChange={(e) => setHireDraft((d) => ({ ...d, password: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">{t("jobs.hire.password_desc", "Share this securely with the new employee and ask them to change it on first login.")}</p>
                </div>
              )}
              <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="font-medium mb-1">{t("jobs.hire.employee_email", "New employee email:")}</p>
                <p className="text-muted-foreground font-mono text-xs">{hireTarget?.candidateEmail}</p>
              </div>
            </div>
          )}

          {/* Step 3: Options */}
          {hireWizardStep === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("jobs.hire.options_desc", "Choose what happens automatically when you complete the hire:")}</p>
              {[
                { key: "initiateOnboarding", label: t("jobs.detail.hire_onboarding"), icon: <Award className="h-4 w-4 text-blue-600" /> },
                { key: "sendWelcomeEmail", label: t("jobs.detail.hire_welcome_email"), icon: <Mail className="h-4 w-4 text-purple-600" /> },
                { key: "sendAnnouncement", label: t("jobs.detail.hire_announcement"), icon: <Users className="h-4 w-4 text-orange-600" /> },
              ].map(({ key, label, icon }) => (
                <div
                  key={key}
                  role="button"
                  onClick={() => setHireDraft((d) => ({ ...d, [key]: !d[key as keyof typeof d] }))}
                  className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${(hireDraft as any)[key] ? "border-teal-500 bg-teal-50" : "border-border hover:bg-muted/50"}`}
                >
                  {icon}
                  <span className="text-sm font-medium flex-1">{label}</span>
                  <Checkbox
                    checked={(hireDraft as any)[key]}
                    onCheckedChange={(v) => setHireDraft((d) => ({ ...d, [key]: Boolean(v) }))}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 mt-2">
            {hireWizardStep > 1 && (
              <Button variant="outline" className="flex-1" disabled={hireSubmitting}
                onClick={() => setHireWizardStep((s) => Math.max(1, s - 1) as 1 | 2 | 3)}>
                {t("jobs.hire.back", "Back")}
              </Button>
            )}
            {hireWizardStep < 3 ? (
              <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white"
                onClick={() => {
                  if (hireWizardStep === 1 && !hireDraft.joiningDate) {
                    toast.error(t("jobs.detail.toast_joining_required"))
                    return
                  }
                  if (hireWizardStep === 2 && hireDraft.accountMode === "DIRECT" && hireDraft.password.length < 8) {
                    toast.error(t("jobs.detail.password_min_error"))
                    return
                  }
                  setHireWizardStep((s) => Math.min(3, s + 1) as 1 | 2 | 3)
                }}>
                {t("jobs.hire.next", "Next")} <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button className="flex-1 bg-teal-600 hover:bg-teal-700 text-white" onClick={submitHireCandidate} disabled={hireSubmitting}>
                {hireSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Briefcase className="mr-2 h-4 w-4" />}
                {t("jobs.hire.complete", "Complete Hire")}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  )
}
