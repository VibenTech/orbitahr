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
import { apiClient } from "@/lib/api"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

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
  const [comments, setComments] = useState("")
  const [rejectionReason, setRejectionReason] = useState("")
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)

  const user = useUser()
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
    if (!dateString) return 'Invalid Date'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    } catch (error) {
      return 'Invalid Date'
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
            {hasAssignedManager ? 'Pending Manager Approval' : 'Pending HR Approval'}
          </Badge>
        )
      case 'MANAGER_APPROVED':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Pending HR Approval</Badge>
      case 'HR_APPROVED':
        return requiresAdminApproval
          ? <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Pending Admin Approval</Badge>
          : <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Approved</Badge>
      case 'APPROVED':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Approved</Badge>
      case 'REJECTED':
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Rejected</Badge>
      case 'CANCELLED':
        return <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">Cancelled</Badge>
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
        return hasAssignedManager ? user.role === 'MANAGER' : user.role === 'HR'
      case 'MANAGER_APPROVED':
        return user.role === 'HR' // Only HR can approve after manager
      case 'HR_APPROVED':
        return requiresAdminApproval ? user.role === 'ADMIN' : false
      default:
        return false
    }
  }

  const canReject = () => {
    if (!user) return false

    // Strict sequential rejection — each role can only reject at their own stage
    switch (leaveRequest.status) {
      case 'PENDING':
        return hasAssignedManager ? user.role === 'MANAGER' : user.role === 'HR'
      case 'MANAGER_APPROVED':
        return user.role === 'HR'
      case 'HR_APPROVED':
        return requiresAdminApproval ? user.role === 'ADMIN' : false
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
        toast.error("Please provide a reason for rejection")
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
            Leave Request Details
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Employee Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="h-4 w-4" />
                Employee Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Employee Name</Label>
                  <p className="text-lg font-semibold">
                    {leaveRequest.employee?.firstName || 'Unknown'} {leaveRequest.employee?.lastName || 'User'}
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Email</Label>
                  <p className="text-sm">{leaveRequest.employee?.email || 'No email'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Position</Label>
                  <p className="text-sm">{leaveRequest.employee?.position?.title || 'No position'}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Department</Label>
                  <p className="text-sm">{leaveRequest.employee?.department?.name || 'No department'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Leave Request Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-4 w-4" />
                Leave Request Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-600">Leave Type</Label>
                  <div className="mt-1">
                    {getLeaveTypeBadge(leaveRequest.leaveType)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Status</Label>
                  <div className="mt-1">
                    {getStatusBadge(leaveRequest.status)}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Duration</Label>
                  <p className="text-sm font-medium">
                    {calculateDays(leaveRequest.startDate, leaveRequest.endDate)} days
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-600">Submitted On</Label>
                  <p className="text-sm">{formatDate(leaveRequest.createdAt)}</p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium text-gray-600">Leave Period</Label>
                  <p className="text-sm font-medium">
                    {formatDate(leaveRequest.startDate)} to {formatDate(leaveRequest.endDate)}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium text-gray-600">Reason</Label>
                  <p className="text-sm bg-gray-50 p-3 rounded-md">{leaveRequest.reason}</p>
                </div>
                {leaveRequest.attachmentUrl && (
                  <div className="md:col-span-2">
                    <Label className="text-sm font-medium text-gray-600">Attachment</Label>
                    <p className="text-sm">
                      <a
                        href={leaveRequest.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        {leaveRequest.attachmentName || 'View attachment'}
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
                Approval Progress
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
                    <h4 className="font-medium text-gray-900">Manager Approval</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'MANAGER_APPROVED' || leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 
                        `Approved by ${leaveRequest.managerApprover?.firstName || 'Manager'} ${leaveRequest.managerApprover?.lastName || ''}` :
                        leaveRequest.status === 'PENDING' ? (hasAssignedManager ? 'Pending approval' : 'Skipped because no manager is assigned') : 'Not started'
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
                    <h4 className="font-medium text-gray-900">HR Approval</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'HR_APPROVED' || leaveRequest.status === 'APPROVED' ? 
                        `Approved by ${leaveRequest.hrApprover?.firstName || 'HR'} ${leaveRequest.hrApprover?.lastName || ''}` :
                        leaveRequest.status === 'MANAGER_APPROVED' || (!hasAssignedManager && leaveRequest.status === 'PENDING') ? 'Pending approval' : 'Waiting for manager approval'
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
                    <h4 className="font-medium text-gray-900">Admin Approval</h4>
                    <p className="text-sm text-gray-600">
                      {leaveRequest.status === 'APPROVED' ? 
                        `Approved by ${leaveRequest.adminApprover?.firstName || leaveRequest.hrApprover?.firstName || 'Approver'} ${leaveRequest.adminApprover?.lastName || leaveRequest.hrApprover?.lastName || ''}` :
                        leaveRequest.status === 'HR_APPROVED'
                          ? (requiresAdminApproval ? 'Pending approval' : 'Optional post-approval step')
                          : 'Waiting for previous approvals'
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
                    <strong>Current Status:</strong> {
                      leaveRequest.status === 'PENDING' ? (hasAssignedManager ? 'Waiting for Manager approval' : 'Waiting for HR approval') :
                      leaveRequest.status === 'MANAGER_APPROVED' ? 'Waiting for HR approval' :
                      leaveRequest.status === 'HR_APPROVED' ? (requiresAdminApproval ? 'Waiting for Admin approval' : 'Approved (HR final)') :
                      leaveRequest.status === 'APPROVED' ? 'Fully approved' :
                      leaveRequest.status === 'REJECTED' ? 'Rejected' :
                      'Cancelled'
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
                  Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {canApprove() && (
                  <div className="space-y-2">
                    <Label htmlFor="approval-comments">Approval Comments (Optional)</Label>
                    <Textarea
                      id="approval-comments"
                      placeholder="Add any comments for the approval..."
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
                      {isApproving ? 'Approving...' : 'Approve Leave Request'}
                    </Button>
                  </div>
                )}

                {canReject() && (
                  <div className="space-y-2">
                    <Separator />
                    <Label htmlFor="rejection-reason">Rejection Reason *</Label>
                    <Textarea
                      id="rejection-reason"
                      placeholder="Please provide a reason for rejection..."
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
                      {isRejecting ? 'Rejecting...' : 'Reject Leave Request'}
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
