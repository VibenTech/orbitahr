"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Clock,
  AlertCircle,
  CheckCircle,
} from "lucide-react"
import { useCreateLeaveRequest, useLeaveTypes, useLeaveBalances } from "@/lib/hooks/use-leave"
import { toast } from "sonner"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useOfflineQueue } from "@/hooks/use-offline-queue"
import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"

type DurationType = "FULL" | "PARTIAL" | "HOURLY"

interface LeaveFormData {
  startDate: Date | undefined
  endDate: Date | undefined
  type: string
  reason: string
  durationType: DurationType
  dayPortion: string // "0.25" | "0.5" | "0.75"
  hours: string
  halfDayType: string
  attachmentUrl: string
  attachmentName: string
}

interface LeaveApplicationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function LeaveApplicationModal({ open, onOpenChange, onSuccess }: LeaveApplicationModalProps) {
  const { t } = useTranslation()
  const user = useUser()
  const { isOnline, queueLeave } = useOfflineQueue()

  // React Query hooks
  const createLeaveRequestMutation = useCreateLeaveRequest()
  const { data: leaveTypes = [], isLoading: typesLoading } = useLeaveTypes()
  const { data: leaveBalances } = useLeaveBalances(user?.id || "")
  const { data: approvalPolicy } = useQuery({
    queryKey: ["leave-approval-policy"],
    queryFn: async () => {
      const res = await apiClient.getLeaveApprovalPolicy()
      return res.success && res.data
        ? res.data
        : { requireManagerLeaveApproval: true, requireHrLeaveApproval: true, requireAdminLeaveApproval: false }
    },
  })

  const balancesArr: any[] = Array.isArray(leaveBalances) ? leaveBalances : []
  const [formData, setFormData] = useState<LeaveFormData>({
    startDate: undefined,
    endDate: undefined,
    type: "",
    reason: "",
    durationType: "FULL",
    dayPortion: "0.5",
    hours: "",
    halfDayType: "first_half",
    attachmentUrl: "",
    attachmentName: "",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  const isSingleDayMode = formData.durationType !== "FULL"

  // Use leave types from API or fallback to default
  const availableLeaveTypes = leaveTypes.length > 0 ? leaveTypes.map(type => ({
    value: type.id || type.name,
    label: type.name
  })) : [
    { value: "SICK_LEAVE", label: t('leave.type.sick', 'Sick Leave') },
    { value: "CASUAL_LEAVE", label: t('leave.type.casual', 'Casual Leave') },
    { value: "ANNUAL_LEAVE", label: t('leave.type.annual', 'Annual Leave') },
    { value: "EMERGENCY_LEAVE", label: t('leave.type.emergency', 'Emergency Leave') },
    { value: "MATERNITY_LEAVE", label: t('leave.type.maternity', 'Maternity Leave') },
    { value: "PATERNITY_LEAVE", label: t('leave.type.paternity', 'Paternity Leave') },
    { value: "COMPENSATORY_LEAVE", label: t('leave.type.compensatory', 'Compensatory Leave') }
  ]

  const halfDayTypes = [
    { value: "first_half", label: t('leave.apply.timing.first_half') },
    { value: "second_half", label: t('leave.apply.timing.second_half') }
  ]

  // Returns chargeable days; hourly is shown separately as hours.
  const calculateDays = () => {
    if (!formData.startDate) return 0
    if (formData.durationType === "PARTIAL") return Number(formData.dayPortion)
    if (formData.durationType === "HOURLY") return 0 // displayed as hours instead
    if (!formData.endDate) return 0
    const timeDiff = formData.endDate.getTime() - formData.startDate.getTime()
    return Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.startDate) {
      newErrors.startDate = t('leave.apply.error.start_date_required')
    }

    if (formData.durationType === "FULL") {
      if (!formData.endDate) {
        newErrors.endDate = t('leave.apply.error.end_date_required')
      }
      if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
        newErrors.endDate = t('leave.apply.error.date_order')
      }
    }

    if (formData.durationType === "HOURLY") {
      const h = Number(formData.hours)
      if (!formData.hours || Number.isNaN(h) || h <= 0) {
        newErrors.hours = t('leave.apply.error.hours_required')
      } else if (h > 24) {
        newErrors.hours = t('leave.apply.error.hours_max')
      }
    }

    if (!formData.type) {
      newErrors.type = t('leave.apply.error.type_required')
    }

    if (!formData.reason.trim()) {
      newErrors.reason = t('leave.apply.error.reason_required')
    }

    if (formData.reason.length > 500) {
      newErrors.reason = t('leave.apply.error.reason_length')
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const resetForm = () => {
    setFormData({
      startDate: undefined, endDate: undefined, type: "", reason: "",
      durationType: "FULL", dayPortion: "0.5", hours: "", halfDayType: "first_half",
      attachmentUrl: "", attachmentName: "",
    })
    setErrors({})
  }

  const handleAttachmentChange = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const res = await apiClient.uploadFile(file, { category: "documents" })
      if (res.success && res.data?.url) {
        setFormData(prev => ({ ...prev, attachmentUrl: res.data!.url, attachmentName: file.name }))
        toast.success(t('leave.apply.toast.upload_success'))
      } else {
        toast.error(res.message || t('profile.upload_failed'))
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('profile.upload_failed'))
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast.error(t('leave.apply.toast.fix_errors'))
      return
    }

    const startDateStr = formData.startDate?.toISOString().split('T')[0] || ''
    const isPartial = formData.durationType === "PARTIAL"
    const isHourly = formData.durationType === "HOURLY"
    const isHalf = isPartial && formData.dayPortion === "0.5"
    const payload = {
      startDate: startDateStr,
      // Partial-day & hourly leave must start and end on the same calendar day.
      endDate: isPartial || isHourly
        ? startDateStr
        : formData.endDate?.toISOString().split('T')[0] || '',
      leaveType: formData.type,
      reason: formData.reason,
      unit: isHourly ? ("HOUR" as const) : ("DAY" as const),
      isHalfDay: isHalf,
      halfDayType: isHalf ? (formData.halfDayType as 'first_half' | 'second_half') : undefined,
      dayPortion: isPartial ? Number(formData.dayPortion) : undefined,
      hours: isHourly ? Number(formData.hours) : undefined,
      attachmentUrl: formData.attachmentUrl || undefined,
      attachmentName: formData.attachmentName || undefined,
    }

    // Queue for later if offline — BFF cookies will handle auth on sync
    if (!isOnline) {
      await queueLeave(payload)
      toast.success(t('leave.apply.toast.offline_saved'))
      resetForm()
      onOpenChange(false)
      onSuccess?.()
      return
    }

    await createLeaveRequestMutation.mutateAsync(payload)
    resetForm()
    onOpenChange(false)
    onSuccess?.()
  }

  const handleDateChange = (field: 'startDate' | 'endDate', date: Date | undefined) => {
    setFormData(prev => ({ ...prev, [field]: date }))

    // Clear errors for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  if (!user) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <div className="space-y-3 pr-8">
            <SheetTitle className="text-xl sm:text-2xl">{t('leave.apply.title')}</SheetTitle>
            <Badge variant="outline" className="capitalize w-fit">
              {user.role}
            </Badge>
            <SheetDescription className="text-sm sm:text-base leading-relaxed keep-words-intact">
              {t('leave.apply.description')}
            </SheetDescription>
          </div>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 sm:space-y-6">
          {/* Date Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">{t('leave.apply.label.start_date')}</Label>
              <Input
                id="startDate"
                type="date"
                value={formData.startDate ? formData.startDate.toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  const date = e.target.value ? new Date(e.target.value) : undefined
                  handleDateChange('startDate', date)
                }}
                min={new Date().toISOString().split('T')[0]}
                aria-invalid={Boolean(errors.startDate) || undefined}
                aria-describedby={errors.startDate ? 'startDate-error' : undefined}
              />
              {errors.startDate && (
                <p id="startDate-error" role="alert" className="text-sm text-red-500 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.startDate}
                </p>
              )}
            </div>

            {formData.durationType === "FULL" && (
              <div className="space-y-2">
                <Label htmlFor="endDate">{t('leave.apply.label.end_date')}</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate ? formData.endDate.toISOString().split('T')[0] : ''}
                  onChange={(e) => {
                    const date = e.target.value ? new Date(e.target.value) : undefined
                    handleDateChange('endDate', date)
                  }}
                  min={formData.startDate ? formData.startDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}
                  aria-invalid={Boolean(errors.endDate) || undefined}
                  aria-describedby={errors.endDate ? 'endDate-error' : undefined}
                />
                {errors.endDate && (
                  <p id="endDate-error" role="alert" className="text-sm text-red-500 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.endDate}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Duration type */}
          <div className="space-y-2">
            <Label htmlFor="durationType">{t('leave.apply.label.duration')}</Label>
            <Select
              value={formData.durationType}
              onValueChange={(value) => setFormData(prev => ({ ...prev, durationType: value as DurationType }))}
            >
              <SelectTrigger id="durationType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="FULL">{t('leave.apply.duration.full')}</SelectItem>
                <SelectItem value="PARTIAL">{t('leave.apply.duration.partial')}</SelectItem>
                <SelectItem value="HOURLY">{t('leave.apply.duration.hourly')}</SelectItem>
              </SelectContent>
            </Select>
            {isSingleDayMode && (
              <p className="text-xs text-muted-foreground">{t('leave.apply.duration.partial_help')}</p>
            )}
          </div>

          {/* Partial-day portion */}
          {formData.durationType === "PARTIAL" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dayPortion">{t('leave.apply.label.portion')}</Label>
                <Select
                  value={formData.dayPortion}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, dayPortion: value }))}
                >
                  <SelectTrigger id="dayPortion">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.25">{t('leave.apply.portion.quarter')}</SelectItem>
                    <SelectItem value="0.5">{t('leave.apply.portion.half')}</SelectItem>
                    <SelectItem value="0.75">{t('leave.apply.portion.three_quarter')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.dayPortion === "0.5" && (
                <div className="space-y-2">
                  <Label htmlFor="halfDayType">{t('leave.apply.label.half_day_timing')}</Label>
                  <Select
                    value={formData.halfDayType}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, halfDayType: value }))}
                  >
                    <SelectTrigger id="halfDayType">
                      <SelectValue placeholder={t('leave.apply.placeholder.half_day_type') || "Select timing"} />
                    </SelectTrigger>
                    <SelectContent>
                      {halfDayTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* Hourly */}
          {formData.durationType === "HOURLY" && (
            <div className="space-y-2">
              <Label htmlFor="hours">{t('leave.apply.label.hours')}</Label>
              <Input
                id="hours"
                type="number"
                min="0.25"
                step="0.25"
                max="24"
                placeholder={t('leave.apply.placeholder.hours')}
                value={formData.hours}
                onChange={(e) => setFormData(prev => ({ ...prev, hours: e.target.value }))}
                aria-invalid={Boolean(errors.hours) || undefined}
              />
              {errors.hours && (
                <p role="alert" className="text-sm text-red-500 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {errors.hours}
                </p>
              )}
            </div>
          )}

          {/* Leave Type */}
          <div className="space-y-2">
            <Label htmlFor="type">{t('leave.apply.label.type')}</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => {
                setFormData(prev => ({ ...prev, type: value }))
                if (errors.type) {
                  setErrors(prev => {
                    const newErrors = { ...prev }
                    delete newErrors.type
                    return newErrors
                  })
                }
              }}
            >
              <SelectTrigger
                id="type"
                aria-invalid={Boolean(errors.type) || undefined}
                aria-describedby={errors.type ? "type-error" : undefined}
              >
                <SelectValue placeholder={t('leave.apply.placeholder.type')} />
              </SelectTrigger>
              <SelectContent>
                {availableLeaveTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.type && (
              <p id="type-error" role="alert" className="text-sm text-red-500 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {errors.type}
              </p>
            )}
            {(() => {
              if (!formData.type) return null
              const bal = balancesArr.find(
                (b) => b.leaveTypeId === formData.type || b.type === formData.type,
              )
              if (!bal) return null
              const requested = calculateDays()
              const insufficient = requested > 0 && Number(bal.remaining) < requested
              return (
                <p className={cn("text-xs", insufficient ? "text-red-500" : "text-muted-foreground")}>
                  {t('leave.apply.balance_info', { remaining: bal.remaining, allowance: bal.allowance })}
                  {insufficient && t('leave.apply.insufficient_balance')}
                </p>
              )
            })()}
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <Label htmlFor="reason">{t('leave.apply.label.reason')}</Label>
            <Textarea
              id="reason"
              placeholder={t('leave.apply.placeholder.reason')}
              value={formData.reason}
              onChange={(e) => {
                setFormData(prev => ({ ...prev, reason: e.target.value }))
                if (errors.reason) {
                  setErrors(prev => {
                    const newErrors = { ...prev }
                    delete newErrors.reason
                    return newErrors
                  })
                }
              }}
              rows={4}
              maxLength={500}
              className="resize-none"
              aria-invalid={Boolean(errors.reason) || undefined}
              aria-describedby={errors.reason ? 'reason-error' : undefined}
            />
            <div className="flex flex-col space-y-2 sm:flex-row sm:justify-between sm:items-center sm:space-y-0">
              {errors.reason && (
                <p id="reason-error" role="alert" className="text-sm text-red-500 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3 flex-shrink-0" />
                  <span className="break-words">{errors.reason}</span>
                </p>
              )}
              <p className="text-sm text-muted-foreground sm:ml-auto">
                {t('leave.apply.char_count', { count: formData.reason.length })}
              </p>
            </div>
          </div>

          {/* Attachment */}
          <div className="space-y-2">
            <Label htmlFor="attachment">{t('leave.apply.label.attachment')}</Label>
            {formData.attachmentUrl ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span className="truncate">{formData.attachmentName}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFormData(prev => ({ ...prev, attachmentUrl: "", attachmentName: "" }))}
                >
                  {t('common.delete')}
                </Button>
              </div>
            ) : (
              <Input
                id="attachment"
                type="file"
                accept=".pdf,.doc,.docx,image/*"
                disabled={uploading}
                onChange={(e) => handleAttachmentChange(e.target.files?.[0])}
              />
            )}
            <p className="text-xs text-muted-foreground">
              {uploading ? t('common.loading') : t('leave.apply.attachment_help')}
            </p>
          </div>

          {/* Summary */}
          <div className="bg-muted/50 p-3 sm:p-4 rounded-lg space-y-2">
            <h4 className="font-medium text-sm sm:text-base">{t('leave.apply.summary.title')}</h4>
            <div className="flex justify-between items-start">
              <span className="text-sm font-medium">{t('leave.apply.summary.duration')}:</span>
              <span className="text-sm text-right break-words">
                {formData.durationType === "HOURLY"
                  ? t('leave.apply.summary.hours', { count: Number(formData.hours) || 0 })
                  : t('leave.apply.summary.days', { count: calculateDays() })}
                {formData.durationType === "PARTIAL" && formData.dayPortion === "0.5" &&
                  ` (${formData.halfDayType === 'first_half' ? t('leave.apply.timing.first_half') : t('leave.apply.timing.second_half')})`}
              </span>
            </div>
            {formData.startDate && formData.endDate && (
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium">{t('leave.apply.summary.period')}:</span>
                <span className="text-sm text-right break-words">
                  {formData.startDate && formData.endDate ? `${format(formData.startDate, "MMM dd")} - ${format(formData.endDate, "MMM dd, yyyy")}` : ''}
                </span>
              </div>
            )}
            {formData.type && (
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium">{t('leave.apply.summary.type')}:</span>
                <span className="text-sm text-right break-words">
                  {availableLeaveTypes.find((t) => t.value === formData.type)?.label ?? formData.type ?? "—"}
                </span>
              </div>
            )}
          </div>

          {/* Approval Flow Info */}
          <div className="bg-blue-50 border border-blue-200 p-3 sm:p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <h4 className="font-medium text-blue-900 text-sm sm:text-base">{t('leave.apply.approval.title')}</h4>
                <p className="text-xs sm:text-sm text-blue-700 mt-1 break-words">
                  {t('leave.apply.approval.description')}
                </p>
                <ul className="text-xs sm:text-sm text-blue-700 mt-2 space-y-1">
                  {(() => {
                    const steps: string[] = []
                    if (approvalPolicy?.requireManagerLeaveApproval ?? true) steps.push(t('leave.apply.approval.manager'))
                    if (approvalPolicy?.requireHrLeaveApproval ?? true) steps.push(t('leave.apply.approval.hr'))
                    if (approvalPolicy?.requireAdminLeaveApproval ?? false) steps.push(t('leave.apply.approval.admin'))
                    if (steps.length === 0) steps.push(t('leave.apply.approval.automatic'))
                    return steps.map((s, i) => <li key={s}>{i + 1}. {s}</li>)
                  })()}
                </ul>
              </div>
            </div>
          </div>

          </div>
          <div className="flex shrink-0 flex-col gap-3 border-t bg-background px-6 py-4 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={resetForm}
              className="w-full sm:flex-1 order-2 sm:order-1"
            >
              {t('leave.apply.reset_button')}
            </Button>
            <Button
              type="submit"
              disabled={createLeaveRequestMutation.isPending}
              className="w-full sm:flex-1 order-1 sm:order-2"
            >
              {createLeaveRequestMutation.isPending ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  {t('common.loading')}
                </>
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  {t('leave.apply.submit_button')}
                </>
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
