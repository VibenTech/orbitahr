"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RichTextEditor } from "@/components/ui/rich-text-editor"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { DatePickerField } from "@/components/ui/date-picker"
import { ArrowLeft, Save, Eye } from "lucide-react"
import { useJob, useUpdateJob } from "@/lib/hooks/use-jobs"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { PageHeaderSkeleton, FormSkeleton } from "@/components/ui/skeletons"
import { toast } from "sonner"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { z } from "zod"
import {
  LIMITS,
  requiredText,
  optionalText,
  requiredLongText,
  optionalLongText,
} from "@/lib/validation/limits"

const jobSchema = z
  .object({
    title: requiredText("Job title", LIMITS.NAME),
    description: requiredLongText("Job description", LIMITS.RICH),
    department: requiredText("Department", LIMITS.SHORT),
    location: optionalText("Location", LIMITS.SHORT),
    salaryRange: optionalText("Salary range", LIMITS.SHORT),
    requirements: optionalLongText("Requirements", LIMITS.RICH),
    benefits: optionalLongText("Benefits", LIMITS.RICH),
    salaryMin: z.string().max(LIMITS.TINY).optional().or(z.literal("")),
    salaryMax: z.string().max(LIMITS.TINY).optional().or(z.literal("")),
  })
  .refine(
    (d) => !(d.salaryMin && d.salaryMax) || parseFloat(d.salaryMin) < parseFloat(d.salaryMax),
    { message: "Maximum salary must be greater than minimum salary", path: ["salaryMax"] },
  )

export default function EditJobPage() {
  const { t } = useTranslation()
  const params = useParams()
  const router = useRouter()
  const user = useUser()
  const jobId = params.id as string

  const { data: job, isLoading } = useJob(jobId)
  const hasPermission = useHasPermission()
  const updateJobMutation = useUpdateJob()

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    department: "",
    location: "",
    type: "FULL_TIME" as const,
    salaryMin: "",
    salaryMax: "",
    salaryRange: "",
    status: "DRAFT" as const,
    postedDate: null as Date | null,
    deadline: null as Date | null,
    requirements: "",
    benefits: "",
    experienceLevel: "",
    isRemote: false,
    isActive: true,
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  // Populate form data when job data is loaded
  useEffect(() => {
    if (job) {
      setFormData({
        title: job.title || "",
        description: job.description || "",
        department: job.department || "",
        location: job.location || "",
        type: (job.type || "FULL_TIME") as typeof formData.type,
        salaryMin: job.salaryMin?.toString() || "",
        salaryMax: job.salaryMax?.toString() || "",
        salaryRange: job.salaryRange || "",
        status: (job.status || "DRAFT") as typeof formData.status,
        postedDate: job.postedDate ? new Date(job.postedDate) : null,
        deadline: job.deadline ? new Date(job.deadline) : null,
        requirements: job.requirements || "",
        benefits: job.benefits || "",
        experienceLevel: job.experienceLevel || "",
        isRemote: job.isRemote || false,
        isActive: job.isActive !== undefined ? job.isActive : true,
      })
    }
  }, [job])

  const validateForm = () => {
    const result = jobSchema.safeParse(formData)
    if (result.success) {
      setErrors({})
      return true
    }
    const newErrors: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? "_form")
      if (!newErrors[key]) newErrors[key] = issue.message
    }
    setErrors(newErrors)
    return false
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    try {
      const jobData = {
        ...formData,
        salaryMin: formData.salaryMin ? parseFloat(formData.salaryMin) : undefined,
        salaryMax: formData.salaryMax ? parseFloat(formData.salaryMax) : undefined,
        postedDate: formData.postedDate ? formData.postedDate.toISOString() : undefined,
        deadline: formData.deadline ? formData.deadline.toISOString() : undefined,
      }

      await updateJobMutation.mutateAsync({ id: jobId, data: jobData })
      toast.success(t("jobs.form.toast_updated"))
      router.push(`/jobs/${jobId}`)
    } catch (error) {
      toast.error(t("jobs.form.toast_update_failed"))
    }
  }

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }))
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 py-2">
        <PageHeaderSkeleton withAction={false} />
        <div className="rounded-xl border border-border p-6">
          <FormSkeleton fields={6} />
        </div>
      </div>
    )
  }

  if (!user || !hasPermission("jobs:edit")) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t("jobs.form.access_denied")}</div>
          <p className="text-muted-foreground">{t("jobs.form.access_denied_edit")}</p>
          <Link href="/jobs">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("jobs.form.back_to_jobs")}
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (!job) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t("jobs.form.not_found")}</div>
          <p className="text-muted-foreground">{t("jobs.form.not_found_desc")}</p>
          <Link href="/jobs">
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("jobs.form.back_to_jobs")}
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild><Link href="/jobs">{t("jobs.form.breadcrumb_jobs")}</Link></BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild><Link href={`/jobs/${jobId}`}>{job?.title ?? t("jobs.form.breadcrumb_jobs")}</Link></BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{t("jobs.form.breadcrumb_edit")}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("jobs.form.edit_title")}</h1>
          <p className="text-muted-foreground">
            {t("jobs.form.edit_subtitle")}
          </p>
        </div>
        <Link href={`/jobs/${jobId}`}>
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("jobs.form.back_to_job")}
          </Button>
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Job Information */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("jobs.form.job_info_title")}</CardTitle>
                <CardDescription>
                  {t("jobs.form.job_info_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">{t("jobs.form.title_label")}</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange("title", e.target.value)}
                    placeholder={t("jobs.form.title_placeholder")}
                    className={errors.title ? "border-red-500" : ""}
                  />
                  {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">{t("jobs.form.description_label")}</Label>
                  <RichTextEditor
                    value={formData.description}
                    onChange={(value) => handleInputChange("description", value)}
                    placeholder={t("jobs.form.description_placeholder")}
                    height="200px"
                    className={errors.description ? "border-red-500" : ""}
                  />
                  {errors.description && <p className="text-sm text-red-500">{errors.description}</p>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="department">{t("jobs.form.department_label")}</Label>
                    <Input
                      id="department"
                      value={formData.department}
                      onChange={(e) => handleInputChange("department", e.target.value)}
                      placeholder={t("jobs.form.department_placeholder")}
                      className={errors.department ? "border-red-500" : ""}
                    />
                    {errors.department && <p className="text-sm text-red-500">{errors.department}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location">{t("jobs.form.location_label")}</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={(e) => handleInputChange("location", e.target.value)}
                      placeholder={t("jobs.form.location_placeholder")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">{t("jobs.form.type_label")}</Label>
                    <Select value={formData.type} onValueChange={(value) => handleInputChange("type", value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("jobs.form.type_placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FULL_TIME">{t("jobs.list.type.FULL_TIME")}</SelectItem>
                        <SelectItem value="PART_TIME">{t("jobs.list.type.PART_TIME")}</SelectItem>
                        <SelectItem value="CONTRACT">{t("jobs.list.type.CONTRACT")}</SelectItem>
                        <SelectItem value="INTERNSHIP">{t("jobs.list.type.INTERNSHIP")}</SelectItem>
                        <SelectItem value="FREELANCE">{t("jobs.list.type.FREELANCE")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="experienceLevel">{t("jobs.form.experience_label")}</Label>
                    <Select value={formData.experienceLevel} onValueChange={(value) => handleInputChange("experienceLevel", value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={t("jobs.form.experience_placeholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ENTRY">{t("jobs.form.experience.ENTRY")}</SelectItem>
                        <SelectItem value="MID">{t("jobs.form.experience.MID")}</SelectItem>
                        <SelectItem value="SENIOR">{t("jobs.form.experience.SENIOR")}</SelectItem>
                        <SelectItem value="LEAD">{t("jobs.form.experience.LEAD")}</SelectItem>
                        <SelectItem value="EXECUTIVE">{t("jobs.form.experience.EXECUTIVE")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="isRemote"
                    checked={formData.isRemote}
                    onCheckedChange={(checked) => handleInputChange("isRemote", checked)}
                  />
                  <Label htmlFor="isRemote">{t("jobs.form.remote_allowed")}</Label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("jobs.form.salary_title")}</CardTitle>
                <CardDescription>
                  {t("jobs.form.salary_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="salaryMin">{t("jobs.form.salary_min")}</Label>
                    <Input
                      id="salaryMin"
                      type="number"
                      value={formData.salaryMin}
                      onChange={(e) => handleInputChange("salaryMin", e.target.value)}
                      placeholder={t("jobs.form.salary_min_placeholder")}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="salaryMax">{t("jobs.form.salary_max")}</Label>
                    <Input
                      id="salaryMax"
                      type="number"
                      value={formData.salaryMax}
                      onChange={(e) => handleInputChange("salaryMax", e.target.value)}
                      placeholder={t("jobs.form.salary_max_placeholder")}
                      className={errors.salaryMax ? "border-red-500" : ""}
                    />
                    {errors.salaryMax && <p className="text-sm text-red-500">{errors.salaryMax}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="salaryRange">{t("jobs.form.salary_range_alt")}</Label>
                  <Input
                    id="salaryRange"
                    value={formData.salaryRange}
                    onChange={(e) => handleInputChange("salaryRange", e.target.value)}
                    placeholder={t("jobs.form.salary_range_placeholder")}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("jobs.form.requirements_benefits_title")}</CardTitle>
                <CardDescription>
                  {t("jobs.form.requirements_benefits_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="requirements">{t("jobs.form.requirements_label")}</Label>
                  <RichTextEditor
                    value={formData.requirements}
                    onChange={(value) => handleInputChange("requirements", value)}
                    placeholder={t("jobs.form.requirements_placeholder")}
                    height="150px"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="benefits">{t("jobs.form.benefits_label")}</Label>
                  <RichTextEditor
                    value={formData.benefits}
                    onChange={(value) => handleInputChange("benefits", value)}
                    placeholder={t("jobs.form.benefits_placeholder")}
                    height="150px"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("jobs.form.publishing_title")}</CardTitle>
                <CardDescription>
                  {t("jobs.form.publishing_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="status">{t("jobs.form.status_label")}</Label>
                  <Select value={formData.status} onValueChange={(value) => handleInputChange("status", value)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("jobs.form.status_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">{t("jobs.list.status.DRAFT")}</SelectItem>
                      <SelectItem value="PUBLISHED">{t("jobs.list.status.PUBLISHED")}</SelectItem>
                      <SelectItem value="CLOSED">{t("jobs.list.status.CLOSED")}</SelectItem>
                      <SelectItem value="CANCELLED">{t("jobs.list.status.CANCELLED")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t("jobs.form.post_date")}</Label>
                  <DatePickerField
                    value={formData.postedDate ?? undefined}
                    onChange={(date) => handleInputChange("postedDate", date ?? null)}
                    placeholder={t("jobs.form.date_placeholder")}
                  />
                </div>

                <div className="space-y-2">
                  <Label>{t("jobs.form.deadline")}</Label>
                  <DatePickerField
                    value={formData.deadline ?? undefined}
                    onChange={(date) => handleInputChange("deadline", date ?? null)}
                    placeholder={t("jobs.form.date_placeholder")}
                    fromDate={formData.postedDate ?? undefined}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="isActive"
                    checked={formData.isActive}
                    onCheckedChange={(checked) => handleInputChange("isActive", checked)}
                  />
                  <Label htmlFor="isActive">{t("jobs.form.active_label")}</Label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("jobs.form.actions_title")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={updateJobMutation.isPending}
                >
                  {updateJobMutation.isPending ? (
                    <>
                      <BrandSpinner className="mr-2 h-4 w-4" />
                      {t("jobs.form.updating")}
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      {t("jobs.form.update_job")}
                    </>
                  )}
                </Button>

                <Link href={`/jobs/${jobId}`}>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    {t("jobs.form.preview_job")}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  )
}
