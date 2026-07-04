"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { 
  Calendar, 
  User, 
  Building, 
  Briefcase, 
  FileText, 
  CheckCircle, 
  XCircle,
  AlertTriangle,
  MessageSquare,
  TrendingUp
} from "lucide-react"
import { useApproveLeaveRequest, useRejectLeaveRequest, leaveKeys } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { apiClient } from "@/lib/api"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

interface LeaveRequest {
  id: string
  employeeId: string
  leaveType: {
    id: string
    name: string
    description?: string
  }
  startDate: string
  endDate: string
  reason: string
  status: 'PENDING' | 'MANAGER_APPROVED' | 'HR_APPROVED' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  createdAt: string
  approvedAt?: string
  approvedBy?: string
  notes?: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string
    managerId?: string | null
    department?: {
      name: string
    }
    position?: {
      id: string
      title: string
      description?: string
    }
  }
  managerApprover?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  hrApprover?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  adminApprover?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  rejector?: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  rejectionReason?: string
  managerComments?: string
  hrComments?: string
  adminComments?: string
  attachmentUrl?: string
  attachmentName?: string
}

interface LeaveRequestModalProps {
  isOpen: boolean
  onClose: () => void
  leaveRequest: LeaveRequest | null
}

export function LeaveRequestModal({ isOpen, onClose, leaveRequest }: LeaveRequestModalProps) {
  const { t } = useTranslation()
  const [comments, setComments] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)

  const user = useUser()
  const hasPermission = useHasPermission()
  const queryClient = useQueryClient()
  const approveMutation = useApproveLeaveRequest()
  const rejectMutation = useRejectLeaveRequest()

  const hasAssignedManager = Boolean(leaveRequest?.employee?.managerId)
  const { data: approvalPolicy } = useQuery({
    queryKey: ["leave-approval-policy"],
    queryFn: async () => {
      const res = await apiClient.getLeaveApprovalPolicy()
      return res.success && res.data
        ? res.data
        : {
            requireManagerLeaveApproval: true,
            requireHrLeaveApproval: true,
            requireAdminLeaveApproval: false,
          }
    },
  })
  const requiresAdminApproval = approvalPolicy?.requireAdminLeaveApproval ?? false

  if (!leaveRequest) return null

  const formatDate = (dateString: string) => {
    if (!dateString) return t('leave.request_modal.invalid_date')
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    } catch (error) {
      return t('leave.request_modal.invalid_date')
    }
  }

  const calculateDays = (startDate: string, endDate: string) => {
    try {
      const start = new Date(startDate)
      const end = new Date(endDate)
      const diffTime = Math.abs(end.getTime() - start.getTime())
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
      return diffDays
    } catch (error) {
      return 1
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
            {hasAssignedManager ? t('leave.request_modal.status_pending_manager') : t('leave.request_modal.status_pending_hr')}
          </Badge>
        )
      case 'MANAGER_APPROVED':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">{t('leave.request_modal.status_pending_hr')}</Badge>
      case 'HR_APPROVED':
        return requiresAdminApproval
          ? <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">{t('leave.request_modal.status_pending_admin')}</Badge>
          : <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">{t('leave.panel.shared.approved')}</Badge>
      case 'APPROVED':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">{t('leave.panel.shared.approved')}</Badge>
      case 'REJECTED':
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">{t('leave.panel.shared.rejected')}</Badge>
      case 'CANCELLED':
        return <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">{t('leave.panel.cancelled')}</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getLeaveTypeBadge = (leaveType: { name: string }) => {
    const typeName = leaveType.name.toLowerCase()
    if (typeName.includes('sick')) {
      return <Badge variant="outline" className="text-red-600">{leaveType.name}</Badge>
    } else if (typeName.includes('annual') || typeName.includes('vacation')) {
      return <Badge variant="outline" className="text-blue-600">{leaveType.name}</Badge>
    } else if (typeName.includes('casual') || typeName.includes('personal')) {
      return <Badge variant="outline" className="text-purple-600">{leaveType.name}</Badge>
    } else if (typeName.includes('maternity')) {
      return <Badge variant="outline" className="text-pink-600">{leaveType.name}</Badge>
    } else if (typeName.includes('paternity')) {
      return <Badge variant="outline" className="text-indigo-600">{leaveType.name}</Badge>
    } else if (typeName.includes('emergency')) {
      return <Badge variant="outline" className="text-orange-600">{leaveType.name}</Badge>
    } else if (typeName.includes('compensatory')) {
      return <Badge variant="outline" className="text-green-600">{leaveType.name}</Badge>
    } else {
      return <Badge variant="outline">{leaveType.name}</Badge>
    }
  }

  const canApprove = () => {
    if (!user) return false
    
    // Sequential approval flow
    switch (leaveRequest.status) {
      case 'PENDING':
        return hasAssignedManager ? hasPermission('leave:approve_team') : hasPermission('leave:approve_all')
      case 'MANAGER_APPROVED':
        return hasPermission('leave:approve_all') // Only HR/Admin can approve after manager
      case 'HR_APPROVED':
        return requiresAdminApproval ? (user.role === 'ADMIN' || user.isSuperAdmin) : false
      default:
        return false
    }
  }

  const canReject = () => {
    if (!user) return false

    // Strict sequential rejection — each role can only reject at their own stage
    switch (leaveRequest.status) {
      case 'PENDING':
        return hasAssignedManager ? hasPermission('leave:approve_team') : hasPermission('leave:approve_all')
      case 'MANAGER_APPROVED':
        return hasPermission('leave:approve_all')
      case 'HR_APPROVED':
        return requiresAdminApproval ? (user.role === 'ADMIN' || user.isSuperAdmin) : false
      default:
        return false
    }
  }

  const handleApprove = async () => {
    if (!canApprove()) return

    setIsApproving(true)
    try {
      await approveMutation.mutateAsync({
        id: leaveRequest.id,
        comments: comments.trim() || undefined,
      })
      setComments("")
      // Refetch the leave list so it reflects the new status before closing the modal
      await queryClient.refetchQueries({ queryKey: leaveKeys.requests() })
      onClose()
    } catch {
      /* Mutation onError also toasts — keep swallow so dialog stays open */
    } finally {
      setIsApproving(false)
    }
  }

  const handleReject = async () => {
    if (!canReject() || !rejectionReason.trim()) {
      if (!rejectionReason.trim()) {
        toast.error(t('leave.request_modal.toast_rejection_required'))
      }
      return
    }

    setIsRejecting(true)
    try {
      await rejectMutation.mutateAsync({
        id: leaveRequest.id,
        rejectionReason: rejectionReason.trim(),
      })
      setRejectionReason("")
      // Refetch the leave list so it reflects the new status before closing the modal
      await queryClient.refetchQueries({ queryKey: leaveKeys.requests() })
      onClose()
    } catch {
      /* Mutation onError also toasts */
    } finally {
      setIsRejecting(false)
    }
  }

  const handleClose = () => {
    setComments("")
    setRejectionReason("")
    setIsApproving(false)
    setIsRejecting(false)
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {t('leave.request_modal.title')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Employee Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="h-4 w-4" />
                {t('leave.request_modal.employee_info')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.employee_name')}</Label>
                  <p className="text-lg font-semibold">
                    {leaveRequest.employee?.firstName || t('leave.request_modal.unknown_user')} {leaveRequest.employee?.lastName || ''}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.email')}</Label>
                  <p className="text-sm">{leaveRequest.employee?.email || t('leave.request_modal.no_email')}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.position')}</Label>
                  <p className="text-sm">{leaveRequest.employee?.position?.title || t('leave.request_modal.no_position')}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.department')}</Label>
                  <p className="text-sm">{leaveRequest.employee?.department?.name || t('leave.request_modal.no_department')}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Leave Request Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-4 w-4" />
                {t('leave.request_modal.leave_details')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.leave_type')}</Label>
                  <div className="mt-1">
                    {getLeaveTypeBadge(leaveRequest.leaveType)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.status')}</Label>
                  <div className="mt-1">
                    {getStatusBadge(leaveRequest.status)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.duration')}</Label>
                  <p className="text-sm font-medium">
                    {t('leave.request_modal.days', { count: calculateDays(leaveRequest.startDate, leaveRequest.endDate) })}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.submitted_on')}</Label>
                  <p className="text-sm">{formatDate(leaveRequest.createdAt)}</p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.leave_period')}</Label>
                  <p className="text-sm font-medium">
                    {t('leave.request_modal.period_to', { start: formatDate(leaveRequest.startDate), end: formatDate(leaveRequest.endDate) })}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.reason')}</Label>
                  <p className="text-sm bg-gray-50 p-3 rounded-md">{leaveRequest.reason}</p>
                </div>
                {leaveRequest.attachmentUrl && (
                  <div className="md:col-span-2">
                    <Label className="text-sm font-medium text-gray-600">{t('leave.request_modal.attachment')}</Label>
                    <p className="text-sm">
                      <a
                        href={leaveRequest.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        {leaveRequest.attachmentName || t('leave.request_modal.view_attachment')}
                      </a>
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Approval Progress */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="h-4 w-4" />
                {t('leave.request_modal.approval_progress')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Progress Steps - Each in separate row for better spacing */}
              <div className="space-y-4">
                {/* Manager Approval Step */}
                <div className="flex items-center gap-4 p-4 rounded-lg border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    leaveRequest.status === 'PENDING' ? 'bg-blue-100 text-blue-600' : 
                    leaveRequest.status === 'MANAGER_APPROVED' || leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 'bg-green-100 text-green-600' : 
                    'bg-gray-100 text-gray-400'
                  }`}>
                    {leaveRequest.status === 'MANAGER_APPROVED' || leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="text-sm font-semibold">1</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{t('leave.request_modal.manager_approval')}</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'MANAGER_APPROVED' || leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 
                        t('leave.request_modal.approved_by', { name: `${leaveRequest.managerApprover?.firstName || 'Manager'} ${leaveRequest.managerApprover?.lastName || ''}`.trim() }) :
                        leaveRequest.status === 'PENDING' ? (hasAssignedManager ? t('leave.request_modal.pending_approval') : t('leave.request_modal.skipped_no_manager')) : t('leave.request_modal.not_started')
                      }
                    </p>
                    {leaveRequest.managerComments && (
                      <p className="text-xs text-gray-500 mt-1 italic">"{leaveRequest.managerComments}"</p>
                    )}
                  </div>
                </div>

                {/* HR Approval Step */}
                <div className="flex items-center gap-4 p-4 rounded-lg border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    leaveRequest.status === 'MANAGER_APPROVED' || (!hasAssignedManager && leaveRequest.status === 'PENDING') ? 'bg-blue-100 text-blue-600' : 
                    leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 'bg-green-100 text-green-600' : 
                    'bg-gray-100 text-gray-400'
                  }`}>
                    {leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="text-sm font-semibold">2</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{t('leave.request_modal.hr_approval')}</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 
                        t('leave.request_modal.approved_by', { name: `${leaveRequest.hrApprover?.firstName || 'HR'} ${leaveRequest.hrApprover?.lastName || ''}`.trim() }) :
                        leaveRequest.status === 'MANAGER_APPROVED' || (!hasAssignedManager && leaveRequest.status === 'PENDING') ? t('leave.request_modal.pending_approval') : t('leave.request_modal.waiting_manager')
                      }
                    </p>
                    {leaveRequest.hrComments && (
                      <p className="text-xs text-gray-500 mt-1 italic">"{leaveRequest.hrComments}"</p>
                    )}
                  </div>
                </div>

                {/* Admin Approval Step */}
                <div className="flex items-center gap-4 p-4 rounded-lg border">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    leaveRequest.status === 'HR_APPROVED' ? 'bg-blue-100 text-blue-600' : 
                    leaveRequest.status === 'APPROVED' ? 'bg-green-100 text-green-600' : 
                    'bg-gray-100 text-gray-400'
                  }`}>
                    {leaveRequest.status === 'APPROVED' ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="text-sm font-semibold">3</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{t('leave.request_modal.admin_approval')}</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'APPROVED' ? 
                        t('leave.request_modal.approved_by', { name: `${leaveRequest.adminApprover?.firstName || leaveRequest.hrApprover?.firstName || 'Approver'} ${leaveRequest.adminApprover?.lastName || leaveRequest.hrApprover?.lastName || ''}`.trim() }) :
                        leaveRequest.status === 'HR_APPROVED'
                          ? (requiresAdminApproval ? t('leave.request_modal.pending_approval') : t('leave.request_modal.optional_admin'))
                          : t('leave.request_modal.waiting_previous')
                      }
                    </p>
                    {leaveRequest.adminComments && (
                      <p className="text-xs text-gray-500 mt-1 italic">"{leaveRequest.adminComments}"</p>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Current Status */}
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <p className="text-sm font-medium text-blue-800">
                    <strong>{t('leave.request_modal.current_status')}</strong> {
                      leaveRequest.status === 'PENDING' ? (hasAssignedManager ? t('leave.request_modal.waiting_manager_approval') : t('leave.request_modal.waiting_hr_approval')) :
                      leaveRequest.status === 'MANAGER_APPROVED' ? t('leave.request_modal.waiting_hr_approval') :
                      leaveRequest.status === 'HR_APPROVED' ? (requiresAdminApproval ? t('leave.request_modal.waiting_admin_approval') : t('leave.request_modal.approved_hr_final')) :
                      leaveRequest.status === 'APPROVED' ? t('leave.request_modal.fully_approved') :
                      leaveRequest.status === 'REJECTED' ? t('leave.panel.shared.rejected') :
                      t('leave.panel.cancelled')
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>


          {/* Action Buttons */}
          {(leaveRequest.status === 'PENDING' || leaveRequest.status === 'MANAGER_APPROVED' || leaveRequest.status === 'HR_APPROVED') && (canApprove() || canReject()) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquare className="h-4 w-4" />
                  {t('leave.request_modal.actions')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {canApprove() && (
                  <div className="space-y-2">
                    <Label htmlFor="approval-comments">{t('leave.request_modal.approval_comments')}</Label>
                    <Textarea
                      id="approval-comments"
                      placeholder={t('leave.request_modal.approval_comments_placeholder')}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      rows={3}
                    />
                    <Button
                      onClick={handleApprove}
                      disabled={isApproving || isRejecting}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      {isApproving ? t('leave.request_modal.approving') : t('leave.request_modal.approve')}
                    </Button>
                  </div>
                )}

                {canReject() && (
                  <div className="space-y-2">
                    <Separator />
                    <Label htmlFor="rejection-reason">{t('leave.request_modal.rejection_reason')}</Label>
                    <Textarea
                      id="rejection-reason"
                      placeholder={t('leave.request_modal.rejection_placeholder')}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      rows={3}
                      required
                    />
                    <Button
                      onClick={handleReject}
                      disabled={isApproving || isRejecting || !rejectionReason.trim()}
                      variant="destructive"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      {isRejecting ? t('leave.request_modal.rejecting') : t('leave.request_modal.reject')}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
