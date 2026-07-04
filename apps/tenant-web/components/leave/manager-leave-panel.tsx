"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Users,
  Search,
  Filter,
  RefreshCw,
  Eye,
  UserCheck,
  Calendar,
  CalendarDays,
} from "lucide-react"
import { toast } from "sonner"
import { useTeamLeaveRequests, useApproveLeaveRequest, useRejectLeaveRequest } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { LeaveRequestModal } from "./leave-request-modal"
import { LeaveDelegationCard } from "./leave-delegation-card"
import { TableSkeleton } from "@/components/ui/skeletons"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"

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
  daysRequested?: number
  managerComments?: string
  hrComments?: string
  adminComments?: string
}

interface ManagerLeavePanelProps {}

export function ManagerLeavePanel({}: ManagerLeavePanelProps) {
  const hasPermission = useHasPermission()
  const canApprove = hasPermission(["leave:approve_team", "leave:approve_all"])
  const { t } = useTranslation()
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [selectedLeaveType, setSelectedLeaveType] = useState("all")
  const [rejectionReason, setRejectionReason] = useState("")
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("pending")

  // React Query hooks
  const { 
    data: teamLeaveRequests = [], 
    isLoading, 
    error, 
    refetch,
    isFetching 
  } = useTeamLeaveRequests(user?.id || "", {
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const approveLeaveRequestMutation = useApproveLeaveRequest()
  const rejectLeaveRequestMutation = useRejectLeaveRequest()

  // Filter requests based on search term
  const filteredRequests = teamLeaveRequests.filter((request: LeaveRequest) => {
    const matchesSearch = searchTerm === "" || 
      (request.employee?.firstName || 'Unknown').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (request.employee?.lastName || 'User').toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.leaveType?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  const pendingRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'PENDING')
  const approvedRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'MANAGER_APPROVED' || req.status === 'HR_APPROVED' || req.status === 'APPROVED')
  const rejectedRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')

  // Handle modal
  const handleViewRequest = (request: LeaveRequest) => {
    setSelectedRequest(request)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedRequest(null)
  }

  // Handle individual actions
  const handleApproveRequest = async (requestId: string) => {
    try {
      await approveLeaveRequestMutation.mutateAsync({
        id: requestId,
        comments: 'Approved by manager'
      })
      toast.success(t('leave.panel.shared.toast_approved'))
    } catch (error) {
      toast.error(t('leave.panel.shared.toast_approve_failed'))
    }
  }

  const handleRejectRequest = async (requestId: string, reason: string) => {
    try {
      await rejectLeaveRequestMutation.mutateAsync({
        id: requestId,
        rejectionReason: reason
      })
      toast.success('Leave request rejected successfully')
      setRejectionReason("")
      setSelectedRequest(null)
    } catch (error) {
      toast.error('Failed to reject leave request')
    }
  }

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.shared.pending')}</Badge>
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">{t('leave.panel.shared.approved')}</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">{t('leave.panel.shared.rejected')}</Badge>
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
  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) return 'N/A'
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    } catch {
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

  // Get approver information
  const getApproverInfo = (request: LeaveRequest) => {
    // For approved requests, determine who approved based on status
    if (request.status === 'MANAGER_APPROVED' && request.managerApprover) {
      return {
        name: `${request.managerApprover.firstName} ${request.managerApprover.lastName}`,
        role: 'Manager'
      }
    }
    if (request.status === 'HR_APPROVED' && request.hrApprover) {
      return {
        name: `${request.hrApprover.firstName} ${request.hrApprover.lastName}`,
        role: 'HR'
      }
    }
    if (request.status === 'APPROVED' && request.adminApprover) {
      return {
        name: `${request.adminApprover.firstName} ${request.adminApprover.lastName}`,
        role: 'Admin'
      }
    }
    // Fallback to approvedBy field if available
    if (request.approvedBy) {
      return {
        name: request.approvedBy,
        role: 'Approver'
      }
    }
    return null
  }

  // Get approval date
  const getApprovalDate = (request: LeaveRequest) => {
    // For approved requests, try to get the most recent approval date
    if (request.status === 'APPROVED' && request.adminApprover) {
      return request.approvedAt // This should be the final approval date
    }
    if (request.status === 'HR_APPROVED' && request.hrApprover) {
      return request.approvedAt // This should be the HR approval date
    }
    if (request.status === 'MANAGER_APPROVED' && request.managerApprover) {
      return request.approvedAt // This should be the manager approval date
    }
    return request.approvedAt
  }

  // Get tab label for dropdown
  const getTabLabel = (tabValue: string) => {
    switch (tabValue) {
      case 'pending':
        return t('leave.panel.shared.tab_pending', { count: pendingRequests.length })
      case 'all':
        return t('leave.panel.shared.tab_all', { count: filteredRequests.length })
      case 'approved':
        return t('leave.panel.shared.tab_approved', { count: approvedRequests.length })
      case 'rejected':
        return t('leave.panel.shared.tab_rejected', { count: rejectedRequests.length })
      default:
        return t('leave.panel.shared.select_tab')
    }
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t('leave.panel.shared.load_failed')}</div>
          <p className="text-muted-foreground">{error.message}</p>
          <Button onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? t('leave.panel.shared.retrying') : t('leave.panel.shared.try_again')}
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
            {t('leave.panel.manager.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('leave.panel.manager.subtitle')}</p>
        </div>
      </div>

      {/* Approval delegation */}
      <LeaveDelegationCard />

      {/* Team Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredRequests.length > 0 ? new Set(filteredRequests.map(r => r.employee?.id).filter(Boolean)).size : 0}</div>
            <p className="text-xs text-muted-foreground">Total team size</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.shared.pending')}</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{pendingRequests.length}</div>
            <p className="text-xs text-muted-foreground">{t('leave.panel.shared.awaiting')}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('leave.panel.shared.total_requests')}</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredRequests.length}</div>
            <p className="text-xs text-muted-foreground">This period</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {t('leave.panel.shared.filters')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('leave.panel.shared.search')}</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t('leave.panel.shared.search_placeholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('leave.panel.shared.status')}</label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder={t('leave.panel.shared.all_status')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('leave.panel.shared.all_status')}</SelectItem>
                  <SelectItem value="PENDING">{t('leave.panel.shared.pending')}</SelectItem>
                  <SelectItem value="APPROVED">{t('leave.panel.shared.approved')}</SelectItem>
                  <SelectItem value="REJECTED">{t('leave.panel.shared.rejected')}</SelectItem>
                  <SelectItem value="CANCELLED">{t('leave.panel.cancelled')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('leave.panel.shared.leave_type')}</label>
              <Select value={selectedLeaveType} onValueChange={setSelectedLeaveType}>
                <SelectTrigger>
                  <SelectValue placeholder={t('leave.panel.shared.all_types')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('leave.panel.shared.all_types')}</SelectItem>
                  <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                  <SelectItem value="VACATION">Vacation</SelectItem>
                  <SelectItem value="PERSONAL">Personal</SelectItem>
                  <SelectItem value="MATERNITY">Maternity</SelectItem>
                  <SelectItem value="PATERNITY">Paternity</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leave Requests Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* Desktop Tabs */}
        <div className="hidden md:block">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">{t('leave.panel.shared.tab_pending', { count: pendingRequests.length })}</TabsTrigger>
            <TabsTrigger value="all">{t('leave.panel.shared.tab_all', { count: filteredRequests.length })}</TabsTrigger>
            <TabsTrigger value="approved">{t('leave.panel.shared.tab_approved', { count: approvedRequests.length })}</TabsTrigger>
            <TabsTrigger value="rejected">{t('leave.panel.shared.tab_rejected', { count: rejectedRequests.length })}</TabsTrigger>
          </TabsList>
        </div>

        {/* Mobile Dropdown */}
        <div className="md:hidden">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full h-10">
              <SelectValue placeholder={t('leave.panel.shared.select_tab')}>
                {getTabLabel(activeTab)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">{t('leave.panel.shared.tab_pending', { count: pendingRequests.length })}</SelectItem>
              <SelectItem value="all">{t('leave.panel.shared.tab_all', { count: filteredRequests.length })}</SelectItem>
              <SelectItem value="approved">{t('leave.panel.shared.tab_approved', { count: approvedRequests.length })}</SelectItem>
              <SelectItem value="rejected">{t('leave.panel.shared.tab_rejected', { count: rejectedRequests.length })}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Pending Requests Tab */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.shared.pending_requests')}</CardTitle>
              <CardDescription>
                {pendingRequests.length} requests awaiting your approval
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No pending requests</h3>
                  <p className="text-muted-foreground">All team leave requests have been processed.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingRequests.map((request: LeaveRequest) => (
                    <Card key={request.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || t('common.no_position', 'No position')} • {request.employee?.department?.name || t('common.no_department', 'No department')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {getLeaveTypeBadge(request.leaveType)} • {(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} {t('common.days', 'days')}
                            </div>
                            <div className="text-sm">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.reason}
                            </div>
                          </div>
                          {canApprove && (
                          <div className="flex items-center space-x-2">
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleApproveRequest(request.id)}
                              disabled={approveLeaveRequestMutation.isPending}
                            >
                              {approveLeaveRequestMutation.isPending ? (
                                <RefreshCw className="mr-2 h-3 w-3 animate-spin" />
                              ) : (
                                <CheckCircle className="mr-2 h-3 w-3" />
                              )}
                              {t('leave.panel.shared.approve')}
                            </Button>
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => setSelectedRequest(request)}
                                >
                                  <XCircle className="mr-2 h-3 w-3" />
                                  {t('leave.panel.shared.reject')}
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>{t('leave.dialog.reject_title', 'Reject Leave Request')}</DialogTitle>
                                  <DialogDescription>
                                    {t('leave.dialog.reject_desc', { name: `${selectedRequest?.employee.firstName} ${selectedRequest?.employee.lastName}`, defaultValue: "Provide a reason for rejecting the leave request." })}
                                  </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <label className="text-sm font-medium">{t('leave.panel.shared.reject')}</label>
                                    <Input
                                      placeholder={t('leave.panel.shared.rejection_placeholder')}
                                      value={rejectionReason}
                                      onChange={(e) => setRejectionReason(e.target.value)}
                                    />
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <Button variant="outline" onClick={() => setRejectionReason("")}>
                                      {t('common.cancel')}
                                    </Button>
                                    <Button
                                      variant="destructive"
                                      onClick={() => selectedRequest && handleRejectRequest(selectedRequest.id, rejectionReason)}
                                      disabled={!rejectionReason || rejectLeaveRequestMutation.isPending}
                                    >
                                      {rejectLeaveRequestMutation.isPending ? (
                                        <>
                                          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                          {t('common.rejecting', 'Rejecting...')}
                                        </>
                                      ) : (
                                        t('leave.panel.shared.reject_request', 'Reject Request')
                                      )}
                                    </Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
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

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.shared.all_requests')}</CardTitle>
              <CardDescription>
                {isLoading ? t('common.loading') : t('leave.panel.shared.requests_found', { count: filteredRequests.length, defaultValue: `${filteredRequests.length} requests found` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton rows={6} cols={5} />
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.shared.no_requests', 'No team requests found')}</h3>
                  <p className="text-muted-foreground mb-4">
                    {t("leave.panel.shared.no_matching_hint")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.status')}</TableHead>
                        <TableHead>{t('leave.panel.shared.reason', 'Reason')}</TableHead>
                        <TableHead className="text-right">{t('leave.panel.shared.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || t('common.no_position', 'No position')} • {request.employee?.department?.name || t('common.no_department', 'No department')}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getLeaveTypeBadge(request.leaveType)}
                          </TableCell>
                          <TableCell>
                            {(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} {t('common.days', 'days')}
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
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end space-x-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleViewRequest(request)}
                                aria-label={t('common.view', 'View')}
                              >
                                <Eye className="h-3 w-3" />
                              </Button>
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

        {/* Approved Requests Tab */}
        <TabsContent value="approved">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.shared.approved_requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.shared.requests_count', { count: approvedRequests.length, defaultValue: `${approvedRequests.length} approved requests` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.shared.no_approved', 'No approved requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.shared.no_approved_yet')}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.approved_by')}</TableHead>
                        <TableHead>{t('leave.panel.shared.approved_at')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {approvedRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || t('common.no_position', 'No position')} • {request.employee?.department?.name || t('common.no_department', 'No department')}
                            </div>
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} {t('common.days', 'days')}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const approverInfo = getApproverInfo(request)
                              if (approverInfo) {
                                return (
                                  <div>
                                    <div className="font-medium">{approverInfo.name}</div>
                                    <div className="text-sm text-muted-foreground">{approverInfo.role}</div>
                                  </div>
                                )
                              }
                              return <span className="text-muted-foreground">N/A</span>
                            })()}
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const approvalDate = getApprovalDate(request)
                              return approvalDate ? formatDate(approvalDate) : 'N/A'
                            })()}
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
              <CardTitle>{t('leave.panel.shared.rejected_requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.shared.requests_count', { count: rejectedRequests.length, defaultValue: `${rejectedRequests.length} rejected requests` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {rejectedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t('leave.panel.shared.no_rejected', 'No rejected requests')}</h3>
                  <p className="text-muted-foreground">{t('leave.panel.shared.no_rejected_yet')}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.reason', 'Reason')}</TableHead>
                        <TableHead>{t('leave.panel.shared.approved_at')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rejectedRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || t('common.no_position', 'No position')} • {request.employee?.department?.name || t('common.no_department', 'No department')}
                            </div>
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} {t('common.days', 'days')}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.rejectionReason || t('leave.panel.shared.no_reason', 'No reason provided')}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.approvedAt ? formatDate(request.approvedAt) : 'N/A'}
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

      {/* Leave Request Modal */}
      <LeaveRequestModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        leaveRequest={selectedRequest}
      />
    </div>
  )
}
