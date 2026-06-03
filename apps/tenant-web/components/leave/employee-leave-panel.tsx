"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Calendar,
  Clock,
  Plus,
  CheckCircle,
  XCircle,
  FileText,
  CalendarDays,
  RefreshCw,
  User,
  AlertCircle,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { useUserLeaveRequests, useLeaveBalances, useCancelLeaveRequest } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { LeaveApplicationModal } from "./leave-application-modal"
import { TableSkeleton, StatCardsSkeleton } from "@/components/ui/skeletons"
import { apiClient } from "@/lib/api"
import { useQuery } from "@tanstack/react-query"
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
  daysRequested?: number
  unit?: string
  hours?: number
  attachmentUrl?: string
  attachmentName?: string
  cancelledAt?: string
  rejectionReason?: string
  managerApprover?: { firstName: string; lastName: string }
  hrApprover?: { firstName: string; lastName: string }
  adminApprover?: { firstName: string; lastName: string }
  managerApprovedAt?: string
  hrApprovedAt?: string
  adminApprovedAt?: string
  approvedAt?: string
  approvedBy?: string
  notes?: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string
    department?: {
      name: string
    }
  }
}

interface EmployeeLeavePanelProps {
  onRefresh?: () => void
}

export function EmployeeLeavePanel({ onRefresh }: EmployeeLeavePanelProps) {
  const { t } = useTranslation()
  const user = useUser()
  const [showNewRequest, setShowNewRequest] = useState(false)

  // React Query hooks
  const { 
    data: userLeaveRequests = [], 
    isLoading, 
    error, 
    refetch,
    isFetching 
  } = useUserLeaveRequests(user?.id || "")
  
  const { 
    data: leaveBalances, 
    isLoading: balancesLoading,
    error: balancesError,
    refetch: refetchBalances 
  } = useLeaveBalances(user?.id || "")
  
  const cancelLeaveRequestMutation = useCancelLeaveRequest()
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)
  const [cancelRequestId, setCancelRequestId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState("")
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

  const pendingRequests = userLeaveRequests.filter((req: LeaveRequest) =>
    req.status === 'PENDING' ||
    req.status === 'MANAGER_APPROVED' ||
    (requiresAdminApproval && req.status === 'HR_APPROVED')
  )
  const approvedRequests = userLeaveRequests.filter((req: LeaveRequest) =>
    req.status === 'APPROVED' || (!requiresAdminApproval && req.status === 'HR_APPROVED')
  )
  const rejectedRequests = userLeaveRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')
  const cancelledRequests = userLeaveRequests.filter((req: LeaveRequest) => req.status === 'CANCELLED')

  const handleCancelRequest = (requestId: string) => {
    setCancelRequestId(requestId)
    setCancelReason("")
    setCancelDialogOpen(true)
  }

  const handleConfirmCancel = async () => {
    if (!cancelRequestId) return
    try {
      await cancelLeaveRequestMutation.mutateAsync({
        id: cancelRequestId,
        reason: cancelReason.trim() || undefined,
      })
      toast.success(t('leave.panel.toast_cancel_success'))
      setCancelDialogOpen(false)
      setCancelRequestId(null)
      setCancelReason("")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('leave.panel.toast_cancel_failed'))
    }
  }

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.pending')}</Badge>
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">{t('leave.panel.approved')}</Badge>
      case 'HR_APPROVED':
        return <Badge className={requiresAdminApproval ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
          {requiresAdminApproval ? t('leave.panel.pending') : t('leave.panel.approved')}
        </Badge>
      case 'MANAGER_APPROVED':
        return <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.pending')}</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">{t('leave.panel.rejected')}</Badge>
      case 'CANCELLED':
        return <Badge className="bg-gray-100 text-gray-800">{t('leave.panel.cancelled')}</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  // Get leave type badge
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

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString) return 'Invalid Date'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    } catch (error) {
      return 'Invalid Date'
    }
  }

  // Calculate days
  const calculateDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diffTime = Math.abs(end.getTime() - start.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
    return diffDays
  }

  // Prefer the server-computed chargeable days (handles half-days & holiday exclusion)
  const displayDays = (request: LeaveRequest) =>
    request.daysRequested != null ? request.daysRequested : calculateDays(request.startDate, request.endDate)

  // Human-readable duration: hourly shows hours, otherwise chargeable days.
  const formatDuration = (request: LeaveRequest) => {
    if (request.unit === 'HOUR' && request.hours != null) {
      return t('leave.panel.hours_count', { count: Number(request.hours), defaultValue: `${request.hours} hour${Number(request.hours) === 1 ? '' : 's'}` })
    }
    const d = displayDays(request)
    return t('leave.panel.days_count', { count: d, defaultValue: `${d} day${d !== 1 ? 's' : ''}` })
  }

  // Employee can self-cancel any request that isn't terminal; approved leave only before it starts.
  const canCancel = (request: LeaveRequest) => {
    if (request.status === 'REJECTED' || request.status === 'CANCELLED') return false
    if (request.status === 'APPROVED') return new Date(request.startDate).getTime() > Date.now()
    return true
  }

  // The most senior approver who has signed off so far
  const finalApprover = (request: LeaveRequest) => {
    const a = request.adminApprover ?? request.hrApprover ?? request.managerApprover
    return a ? `${a.firstName} ${a.lastName}`.trim() : t('common.na', 'N/A')
  }
  const finalApprovedAt = (request: LeaveRequest) =>
    request.adminApprovedAt ?? request.hrApprovedAt ?? request.managerApprovedAt ?? request.approvedAt

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t('leave.panel.error_loading', 'Failed to load your leave requests')}</div>
          <p className="text-muted-foreground">{error.message}</p>
          <Button onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? t('common.retrying', 'Retrying...') : t('common.try_again', 'Try Again')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            {t('leave.panel.my_leave_management')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('leave.panel.description', 'Manage your personal leave requests and balances')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowNewRequest(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('leave.panel.new_request', 'New Request')}
          </Button>
        </div>
      </div>

      {/* Leave Balances */}
      {Array.isArray(leaveBalances) && leaveBalances.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              {t('leave.panel.your_balances')}
            </CardTitle>
            <CardDescription>
              {t('leave.panel.balances_description', 'Current leave balances and usage for this year')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {balancesLoading ? (
              <StatCardsSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {leaveBalances.map((balance: any) => (
                  <div key={balance.leaveTypeId ?? balance.type} className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-emerald-600">{balance.remaining}</div>
                    <div className="text-sm text-muted-foreground">{String(balance.type).replace(/_/g, ' ')}</div>
                    <div className="text-xs text-muted-foreground">
                      {t('leave.panel.used_of_allowance', { used: balance.used, allowance: balance.allowance, defaultValue: `${balance.used} of ${balance.allowance} used` })}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                      <div
                        className="bg-emerald-600 h-2 rounded-full"
                        style={{ width: `${balance.allowance > 0 ? (balance.used / balance.allowance) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.total_requests', 'Total Requests')}</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userLeaveRequests.length}</div>
            <p className="text-xs text-muted-foreground">{t('leave.panel.all_time', 'All time')}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.pending_stat', 'Pending')}</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{pendingRequests.length}</div>
            <p className="text-xs text-muted-foreground">{t('leave.panel.awaiting_approval', 'Awaiting approval')}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.approved_stat', 'Approved')}</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{approvedRequests.length}</div>
            <p className="text-xs text-muted-foreground">{t('leave.panel.approved_requests_stat', 'Approved requests')}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.rejected_stat', 'Rejected')}</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{rejectedRequests.length}</div>
            <p className="text-xs text-muted-foreground">{t('leave.panel.rejected_requests_stat', 'Rejected requests')}</p>
          </CardContent>
        </Card>
      </div>

      {/* Leave Requests Tabs */}
      <Tabs defaultValue="all" className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-5 min-w-[480px] w-full">
            <TabsTrigger value="all">{t('leave.panel.tabs.all', 'All')} ({userLeaveRequests.length})</TabsTrigger>
            <TabsTrigger value="pending">{t('leave.panel.tabs.pending', 'Pending')} ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="approved">{t('leave.panel.tabs.approved', 'Approved')} ({approvedRequests.length})</TabsTrigger>
            <TabsTrigger value="rejected">{t('leave.panel.tabs.rejected', 'Rejected')} ({rejectedRequests.length})</TabsTrigger>
            <TabsTrigger value="cancelled">{t('leave.panel.tabs.cancelled', 'Cancelled')} ({cancelledRequests.length})</TabsTrigger>
          </TabsList>
        </div>

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.all_requests')}</CardTitle>
              <CardDescription>
                {isLoading ? t('leave.panel.loading_requests', 'Loading your leave requests...') : t('leave.panel.requests_found_count', { count: userLeaveRequests.length, defaultValue: `${userLeaveRequests.length} requests found` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton rows={5} cols={5} />
              ) : userLeaveRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.no_requests_found', 'No leave requests found')}</h3>
                  <p className="text-muted-foreground mb-4">
                    {t('leave.panel.no_requests_desc', "You haven't submitted any leave requests yet.")}
                  </p>
                  <Button onClick={() => setShowNewRequest(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    {t('leave.panel.submit_first_request', 'Submit Your First Request')}
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.table.type', 'Leave Type')}</TableHead>
                        <TableHead>{t('leave.panel.table.duration', 'Duration')}</TableHead>
                        <TableHead>{t('leave.panel.table.dates', 'Dates')}</TableHead>
                        <TableHead>{t('leave.panel.table.status', 'Status')}</TableHead>
                        <TableHead>{t('leave.panel.table.reason', 'Reason')}</TableHead>
                        <TableHead>{t('leave.panel.table.submitted', 'Submitted')}</TableHead>
                        <TableHead className="text-right">{t('leave.panel.table.actions', 'Actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {userLeaveRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            {getLeaveTypeBadge(request.leaveType)}
                          </TableCell>
                          <TableCell>
                            {formatDuration(request)}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {getStatusBadge(request.status)}
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.reason}
                              {request.attachmentUrl && (
                                <a
                                  href={request.attachmentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 text-xs text-primary underline"
                                >
                                  {request.attachmentName || t('leave.panel.attachment', 'Attachment')}
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {formatDate(request.createdAt)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end space-x-2">
                              {canCancel(request) && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleCancelRequest(request.id)}
                                  disabled={cancelLeaveRequestMutation.isPending}
                                >
                                  {cancelLeaveRequestMutation.isPending ? (
                                    <RefreshCw className="h-3 w-3 animate-spin" />
                                  ) : (
                                    t('common.cancel', 'Cancel')
                                  )}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pending Requests Tab */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.pending_requests', 'Pending Requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.pending_requests_desc', { count: pendingRequests.length, defaultValue: `${pendingRequests.length} requests awaiting approval` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.no_pending_requests', 'No pending requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.no_pending_desc', "You don't have any pending leave requests.")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingRequests.map((request: LeaveRequest) => (
                    <Card key={request.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="font-medium">
                              {getLeaveTypeBadge(request.leaveType)} • {formatDuration(request)}
                            </div>
                            <div className="text-sm">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.reason}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {t('leave.panel.submitted_on', { date: formatDate(request.createdAt), defaultValue: `Submitted on ${formatDate(request.createdAt)}` })}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCancelRequest(request.id)}
                              disabled={cancelLeaveRequestMutation.isPending}
                            >
                              {cancelLeaveRequestMutation.isPending ? (
                                <RefreshCw className="mr-2 h-3 w-3 animate-spin" />
                              ) : (
                                t('leave.panel.cancel_request')
                              )}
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

        {/* Approved Requests Tab */}
        <TabsContent value="approved">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.approved_requests', 'Approved Requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.approved_requests_desc', { count: approvedRequests.length, defaultValue: `${approvedRequests.length} approved requests` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.no_approved_requests', 'No approved requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.no_approved_desc', "You don't have any approved leave requests yet.")}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.table.type', 'Leave Type')}</TableHead>
                        <TableHead>{t('leave.panel.table.duration', 'Duration')}</TableHead>
                        <TableHead>{t('leave.panel.table.dates', 'Dates')}</TableHead>
                        <TableHead>{t('leave.panel.table.approved_by', 'Approved By')}</TableHead>
                        <TableHead>{t('leave.panel.table.approved_at', 'Approved At')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {approvedRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{formatDuration(request)}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>{finalApprover(request)}</TableCell>
                          <TableCell>
                            {finalApprovedAt(request) ? formatDate(finalApprovedAt(request)!) : t('common.na', 'N/A')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rejected Requests Tab */}
        <TabsContent value="rejected">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.rejected_requests', 'Rejected Requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.rejected_requests_desc', { count: rejectedRequests.length, defaultValue: `${rejectedRequests.length} rejected requests` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {rejectedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.no_rejected_requests', 'No rejected requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.no_rejected_desc', "You don't have any rejected leave requests.")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {rejectedRequests.map((request: LeaveRequest) => (
                    <Card key={request.id}>
                      <CardContent className="pt-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="font-medium">
                              {getLeaveTypeBadge(request.leaveType)} • {formatDuration(request)}
                            </div>
                            <Badge variant="destructive">{t('leave.panel.rejected', 'Rejected')}</Badge>
                          </div>
                          <div className="text-sm">
                            {formatDate(request.startDate)} - {formatDate(request.endDate)}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {request.reason}
                          </div>
                          {request.rejectionReason && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                              <div className="flex items-start gap-2">
                                <AlertCircle className="h-4 w-4 text-red-600 mt-0.5" />
                                <div>
                                  <div className="text-sm font-medium text-red-800">{t('leave.panel.rejection_reason_label', 'Rejection Reason:')}</div>
                                  <div className="text-sm text-red-700">{request.rejectionReason}</div>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cancelled Requests Tab */}
        <TabsContent value="cancelled">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.cancelled_requests', 'Cancelled Requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.cancelled_requests_desc', { count: cancelledRequests.length, defaultValue: `${cancelledRequests.length} cancelled requests` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cancelledRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.no_cancelled_requests', 'No cancelled requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.no_cancelled_desc', "You don't have any cancelled leave requests.")}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.table.type', 'Leave Type')}</TableHead>
                        <TableHead>{t('leave.panel.table.duration', 'Duration')}</TableHead>
                        <TableHead>{t('leave.panel.table.dates', 'Dates')}</TableHead>
                        <TableHead>{t('leave.panel.table.reason', 'Reason')}</TableHead>
                        <TableHead>{t('leave.panel.table.cancelled_at', 'Cancelled At')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cancelledRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{formatDuration(request)}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.reason}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.cancelledAt ? formatDate(request.cancelledAt) : t('common.na', 'N/A')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* New Request Modal */}
      {showNewRequest && (
        <LeaveApplicationModal
          open={showNewRequest}
          onOpenChange={setShowNewRequest}
          onSuccess={() => {
            setShowNewRequest(false)
          }}
        />
      )}

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={(open) => { if (!cancelLeaveRequestMutation.isPending) setCancelDialogOpen(open) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('leave.panel.cancel_dialog_title', 'Cancel Leave Request')}</DialogTitle>
            <DialogDescription>
              {t('leave.panel.cancel_dialog_desc', 'Are you sure you want to cancel this leave request? You can optionally provide a reason.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t('leave.panel.cancel_reason_label', 'Reason (optional)')}</label>
            <Textarea
              placeholder={t('leave.panel.cancel_reason_placeholder')}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
              disabled={cancelLeaveRequestMutation.isPending}
            >
              {t('leave.panel.keep_request', 'Keep Request')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={cancelLeaveRequestMutation.isPending}
            >
              {cancelLeaveRequestMutation.isPending ? (
                <><RefreshCw className="mr-2 h-3 w-3 animate-spin" />{t('leave.panel.cancelling', 'Cancelling...')}</>
              ) : (
                t('leave.panel.cancel_request')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
