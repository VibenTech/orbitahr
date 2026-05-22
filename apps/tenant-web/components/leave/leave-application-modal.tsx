"use client"

import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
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

interface LeaveFormData {
  startDate: Date | undefined
  endDate: Date | undefined
  type: string
  reason: string
  isHalfDay: boolean
  halfDayType: string
}

interface LeaveApplicationModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function LeaveApplicationModal({ open, onOpenChange, onSuccess }: LeaveApplicationModalProps) {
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
    isHalfDay: false,
    halfDayType: "first_half"
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  // Use leave types from API or fallback to default
  const availableLeaveTypes = leaveTypes.length > 0 ? leaveTypes.map(type => ({
    value: type.id || type.name,
    label: type.name
  })) : [
    { value: "SICK_LEAVE", label: "Sick Leave" },
    { value: "CASUAL_LEAVE", label: "Casual Leave" },
    { value: "ANNUAL_LEAVE", label: "Annual Leave" },
    { value: "EMERGENCY_LEAVE", label: "Emergency Leave" },
    { value: "MATERNITY_LEAVE", label: "Maternity Leave" },
    { value: "PATERNITY_LEAVE", label: "Paternity Leave" },
    { value: "COMPENSATORY_LEAVE", label: "Compensatory Leave" }
  ]

  const halfDayTypes = [
    { value: "first_half", label: "First Half (Morning)" },
    { value: "second_half", label: "Second Half (Afternoon)" }
  ]

  const calculateDays = () => {
    if (!formData.startDate || !formData.endDate) return 0
    if (formData.isHalfDay) return 0.5
    
    const timeDiff = formData.endDate.getTime() - formData.startDate.getTime()
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1
    return daysDiff
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.startDate) {
      newErrors.startDate = "Start date is required"
    }

    if (!formData.endDate) {
      newErrors.endDate = "End date is required"
    }

    if (formData.startDate && formData.endDate && formData.startDate > formData.endDate) {
      newErrors.endDate = "End date must be after start date"
    }

    if (!formData.type) {
      newErrors.type = "Leave type is required"
    }

    if (!formData.reason.trim()) {
      newErrors.reason = "Reason is required"
    }

    if (formData.reason.length > 500) {
      newErrors.reason = "Reason must be less than 500 characters"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const resetForm = () => {
    setFormData({ startDate: undefined, endDate: undefined, type: "", reason: "", isHalfDay: false, halfDayType: "first_half" })
    setErrors({})
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast.error("Please fix the errors in the form")
      return
    }

    const startDateStr = formData.startDate?.toISOString().split('T')[0] || ''
    const payload = {
      startDate: startDateStr,
      // Half-day leave must start and end on the same calendar day (backend rule).
      endDate: formData.isHalfDay
        ? startDateStr
        : formData.endDate?.toISOString().split('T')[0] || '',
      leaveType: formData.type,
      reason: formData.reason,
      isHalfDay: formData.isHalfDay,
      halfDayType: formData.isHalfDay
        ? (formData.halfDayType as 'first_half' | 'second_half')
        : undefined,
    }

    // Queue for later if offline — BFF cookies will handle auth on sync
    if (!isOnline) {
      await queueLeave(payload)
      toast.success("You're offline — leave request saved and will sync automatically when reconnected.")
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
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <div className="space-y-3 pr-8">
            <SheetTitle className="text-xl sm:text-2xl">Apply for Leave</SheetTitle>
            <Badge variant="outline" className="capitalize w-fit">
              {user.role}
            </Badge>
            <SheetDescription className="text-sm sm:text-base leading-relaxed keep-words-intact">
              Submit a new leave request. You can select today&apos;s date or any future date.
            </SheetDescription>
          </div>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 sm:space-y-6">
          {/* Date Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date *</Label>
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

            <div className="space-y-2">
              <Label htmlFor="endDate">End Date *</Label>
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
          </div>

          {/* Half Day Toggle */}
          <div className="flex items-center space-x-3 p-3 bg-muted/30 rounded-lg">
            <Switch
              id="isHalfDay"
              checked={formData.isHalfDay}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isHalfDay: checked }))}
            />
            <Label htmlFor="isHalfDay" className="text-sm font-medium">Half Day Leave</Label>
          </div>

          {/* Half Day Type Selection */}
          {formData.isHalfDay && (
            <div className="space-y-2">
              <Label htmlFor="halfDayType">Half Day Type</Label>
              <Select
                value={formData.halfDayType}
                onValueChange={(value) => setFormData(prev => ({ ...prev, halfDayType: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select half day type" />
                </SelectTrigger>
                <SelectContent>
                  {halfDayTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Leave Type */}
          <div className="space-y-2">
            <Label htmlFor="type">Leave Type *</Label>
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
                <SelectValue placeholder="Select leave type" />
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
                  Balance: <span className="font-medium">{bal.remaining}</span> of {bal.allowance} days remaining
                  {insufficient && " — not enough for this request"}
                </p>
              )
            })()}
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <Label htmlFor="reason">Reason *</Label>
            <Textarea
              id="reason"
              placeholder="Please provide a detailed reason for your leave request..."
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
                {formData.reason.length}/500 characters
              </p>
            </div>
          </div>

          {/* Summary */}
          <div className="bg-muted/50 p-3 sm:p-4 rounded-lg space-y-2">
            <h4 className="font-medium text-sm sm:text-base">Leave Summary</h4>
            <div className="flex justify-between items-start">
              <span className="text-sm font-medium">Duration:</span>
              <span className="text-sm text-right break-words">
                {calculateDays()} day{calculateDays() !== 1 ? 's' : ''}
                {formData.isHalfDay && ` (${formData.halfDayType === 'first_half' ? 'First Half' : 'Second Half'})`}
              </span>
            </div>
            {formData.startDate && formData.endDate && (
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium">Period:</span>
                <span className="text-sm text-right break-words">
                  {formData.startDate && formData.endDate ? `${format(formData.startDate, "MMM dd")} - ${format(formData.endDate, "MMM dd, yyyy")}` : ''}
                </span>
              </div>
            )}
            {formData.type && (
              <div className="flex justify-between items-start">
                <span className="text-sm font-medium">Type:</span>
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
                <h4 className="font-medium text-blue-900 text-sm sm:text-base">Approval Process</h4>
                <p className="text-xs sm:text-sm text-blue-700 mt-1 break-words">
                  Your leave request will go through the following approval hierarchy:
                </p>
                <ul className="text-xs sm:text-sm text-blue-700 mt-2 space-y-1">
                  {(() => {
                    const steps: string[] = []
                    if (approvalPolicy?.requireManagerLeaveApproval ?? true) steps.push("Manager Approval")
                    if (approvalPolicy?.requireHrLeaveApproval ?? true) steps.push("HR Approval")
                    if (approvalPolicy?.requireAdminLeaveApproval ?? false) steps.push("Admin Final Approval")
                    if (steps.length === 0) steps.push("Automatic approval (no approval steps configured)")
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
              Reset form
            </Button>
            <Button
              type="submit"
              disabled={createLeaveRequestMutation.isPending}
              className="w-full sm:flex-1 order-1 sm:order-2"
            >
              {createLeaveRequestMutation.isPending ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Submitting…
                </>
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Submit leave request
                </>
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
