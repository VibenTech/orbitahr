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
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { apiClient } from "@/lib/api"
import { useQuery } from "@tanstack/react-query"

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
      toast.success('Leave request cancelled successfully')
      setCancelDialogOpen(false)
      setCancelRequestId(null)
      setCancelReason("")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to cancel leave request')
    }
  }

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>
      case 'HR_APPROVED':
        return <Badge className={requiresAdminApproval ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
          {requiresAdminApproval ? "Pending" : "Approved"}
        </Badge>
      case 'MANAGER_APPROVED':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>
      case 'CANCELLED':
        return <Badge className="bg-gray-100 text-gray-800">Cancelled</Badge>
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
      return `${request.hours} hour${Number(request.hours) === 1 ? '' : 's'}`
    }
    const d = displayDays(request)
    return `${d} day${d !== 1 ? 's' : ''}`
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
    return a ? `${a.firstName} ${a.lastName}`.trim() : 'N/A'
  }
  const finalApprovedAt = (request: LeaveRequest) =>
    request.adminApprovedAt ?? request.hrApprovedAt ?? request.managerApprovedAt ?? request.approvedAt

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load your leave requests</div>
          <p className="text-muted-foreground">{error.message}</p>
          <Button onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? 'Retrying...' : 'Try Again'}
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
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <User className="h-6 w-6" />
            My Leave Management
          </h2>
          <p className="text-muted-foreground">Manage your personal leave requests and balances</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowNewRequest(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </div>
      </div>

      {/* Leave Balances */}
      {Array.isArray(leaveBalances) && leaveBalances.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              Your Leave Balances
            </CardTitle>
            <CardDescription>
              Current leave balances and usage for this year
            </CardDescription>
          </CardHeader>
          <CardContent>
            {balancesLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-center space-y-2">
                  <BrandSpinner />
                  <p className="text-sm text-muted-foreground">Loading leave balances...</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {leaveBalances.map((balance: any) => (
                  <div key={balance.leaveTypeId ?? balance.type} className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold text-emerald-600">{balance.remaining}</div>
                    <div className="text-sm text-muted-foreground">{String(balance.type).replace(/_/g, ' ')}</div>
                    <div className="text-xs text-muted-foreground">
                      {balance.used} of {balance.allowance} used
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
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userLeaveRequests.length}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{pendingRequests.length}</div>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{approvedRequests.length}</div>
            <p className="text-xs text-muted-foreground">Approved requests</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{rejectedRequests.length}</div>
            <p className="text-xs text-muted-foreground">Rejected requests</p>
          </CardContent>
        </Card>
      </div>

      {/* Leave Requests Tabs */}
      <Tabs defaultValue="all" className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-5 min-w-[480px] w-full">
            <TabsTrigger value="all">All ({userLeaveRequests.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({approvedRequests.length})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({rejectedRequests.length})</TabsTrigger>
            <TabsTrigger value="cancelled">Cancelled ({cancelledRequests.length})</TabsTrigger>
          </TabsList>
        </div>

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All My Leave Requests</CardTitle>
              <CardDescription>
                {isLoading ? 'Loading your leave requests...' : `${userLeaveRequests.length} requests found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center space-y-2">
                    <BrandSpinner />
                    <p className="text-sm text-muted-foreground">Loading your leave requests...</p>
                  </div>
                </div>
              ) : userLeaveRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No leave requests found</h3>
                  <p className="text-muted-foreground mb-4">
                    You haven't submitted any leave requests yet.
                  </p>
                  <Button onClick={() => setShowNewRequest(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Submit Your First Request
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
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
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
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
                                  {request.attachmentName || 'Attachment'}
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
                                    'Cancel'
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
              <CardTitle>Pending Requests</CardTitle>
              <CardDescription>
                {pendingRequests.length} requests awaiting approval
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No pending requests</h3>
                  <p className="text-muted-foreground">You don't have any pending leave requests.</p>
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
                              Submitted on {formatDate(request.createdAt)}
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
                                'Cancel Request'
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
              <CardTitle>Approved Requests</CardTitle>
              <CardDescription>
                {approvedRequests.length} approved requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No approved requests</h3>
                  <p className="text-muted-foreground">You don't have any approved leave requests yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Approved By</TableHead>
                        <TableHead>Approved At</TableHead>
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
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>{finalApprover(request)}</TableCell>
                          <TableCell>
                            {finalApprovedAt(request) ? formatDate(finalApprovedAt(request)!) : 'N/A'}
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
              <CardTitle>Rejected Requests</CardTitle>
              <CardDescription>
                {rejectedRequests.length} rejected requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {rejectedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No rejected requests</h3>
                  <p className="text-muted-foreground">You don't have any rejected leave requests.</p>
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
                            <Badge variant="destructive">Rejected</Badge>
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
                                  <div className="text-sm font-medium text-red-800">Rejection Reason:</div>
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
              <CardTitle>Cancelled Requests</CardTitle>
              <CardDescription>
                {cancelledRequests.length} cancelled requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cancelledRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No cancelled requests</h3>
                  <p className="text-muted-foreground">You don't have any cancelled leave requests.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Cancelled At</TableHead>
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
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.reason}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.cancelledAt ? formatDate(request.cancelledAt) : 'N/A'}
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
            <DialogTitle>Cancel Leave Request</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this leave request? You can optionally provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium">Reason (optional)</label>
            <Textarea
              placeholder="Enter reason for cancellation..."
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
              Keep Request
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={cancelLeaveRequestMutation.isPending}
            >
              {cancelLeaveRequestMutation.isPending ? (
                <><RefreshCw className="mr-2 h-3 w-3 animate-spin" />Cancelling...</>
              ) : (
                'Cancel Request'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
