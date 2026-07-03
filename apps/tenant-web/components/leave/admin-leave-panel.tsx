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
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  TrendingUp,
  Users,
  Calendar,
  CalendarDays,
  Search,
  Filter,
  Download,
  RefreshCw,
  Eye,
  Trash2,
  AlertTriangle,
  BarChart3,
} from "lucide-react"
import { toast } from "sonner"
import { useLeaveRequests, useLeaveStats, useBulkApproveLeaveRequests, useBulkRejectLeaveRequests, useApproveLeaveRequest, useDeleteLeaveRequest } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { LeaveRequestModal } from "./leave-request-modal"
import { TableSkeleton } from "@/components/ui/skeletons"
import { apiClient } from "@/lib/api"
import { useQuery } from "@tanstack/react-query"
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
  daysRequested?: number
  managerComments?: string
  hrComments?: string
  adminComments?: string
}

interface AdminLeavePanelProps {}

export function AdminLeavePanel({}: AdminLeavePanelProps) {
  const hasPermission = useHasPermission()
  const canBulkApprove = hasPermission("leave:approve_all")
  const { t } = useTranslation()
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedLeaveType, setSelectedLeaveType] = useState("all")
  const [selectedRequests, setSelectedRequests] = useState<string[]>([])
  const [showBulkActions, setShowBulkActions] = useState(false)
  const [rejectionReason, setRejectionReason] = useState("")
  const [selectedLeaveRequest, setSelectedLeaveRequest] = useState<LeaveRequest | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("all")
  const [deleteRequestId, setDeleteRequestId] = useState<string | null>(null)

  // React Query hooks
  const { 
    data: allLeaveRequests = [], 
    isLoading, 
    error, 
    refetch,
    isFetching 
  } = useLeaveRequests({
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { 
    data: leaveStats, 
    isLoading: statsLoading,
    error: statsError 
  } = useLeaveStats({ period: 'month' })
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
  
  const bulkApproveMutation = useBulkApproveLeaveRequests()
  const bulkRejectMutation = useBulkRejectLeaveRequests()
  const approveLeaveRequestMutation = useApproveLeaveRequest()
  const deleteLeaveRequestMutation = useDeleteLeaveRequest()

  const handleApproveRequest = async (requestId: string) => {
    try {
      await approveLeaveRequestMutation.mutateAsync({ id: requestId, comments: 'Approved by Admin' })
      toast.success(t('leave.panel.shared.toast_approved'))
    } catch {
      toast.error(t('leave.panel.shared.toast_approve_failed'))
    }
  }

  const handleDeleteRequest = (requestId: string) => {
    setDeleteRequestId(requestId)
  }

  const confirmDeleteRequest = async () => {
    if (!deleteRequestId) return
    try {
      await deleteLeaveRequestMutation.mutateAsync(deleteRequestId)
    } catch {
      // mutation handles toast errors
    } finally {
      setDeleteRequestId(null)
    }
  }

  // Filter requests based on search term
  const filteredRequests = allLeaveRequests.filter((request: LeaveRequest) => {
    const matchesSearch = searchTerm === "" || 
      request.employee?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.leaveType?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  const requiresAdminApproval = approvalPolicy?.requireAdminLeaveApproval ?? false
  const pendingRequests = filteredRequests.filter((req: LeaveRequest) =>
    req.status === 'PENDING' ||
    req.status === 'MANAGER_APPROVED' ||
    (requiresAdminApproval && req.status === 'HR_APPROVED')
  )
  const approvedRequests = filteredRequests.filter((req: LeaveRequest) =>
    req.status === 'APPROVED' || (!requiresAdminApproval && req.status === 'HR_APPROVED')
  )
  const rejectedRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')

  // Handle modal
  const handleViewRequest = (request: LeaveRequest) => {
    setSelectedLeaveRequest(request)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedLeaveRequest(null)
  }

  // Handle bulk actions
  const handleBulkApprove = async () => {
    if (selectedRequests.length === 0) return
    
    try {
      await bulkApproveMutation.mutateAsync({
        ids: selectedRequests,
        approvedBy: user?.id || '',
        notes: 'Bulk approved by admin'
      })
      setSelectedRequests([])
      setShowBulkActions(false)
      toast.success(t('leave.panel.shared.toast_bulk_approved', { count: selectedRequests.length }))
    } catch {
      // Hook-level onError already shows a toast.
    }
  }

  const handleBulkReject = async () => {
    if (selectedRequests.length === 0 || !rejectionReason) return
    
    try {
      await bulkRejectMutation.mutateAsync({
        ids: selectedRequests,
        reason: rejectionReason,
        rejectedBy: user?.id || ''
      })
      setSelectedRequests([])
      setShowBulkActions(false)
      setRejectionReason("")
      toast.success(t('leave.panel.shared.toast_bulk_rejected', { count: selectedRequests.length }))
    } catch {
      // Hook-level onError already shows a toast.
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

  const handleExport = () => {
    const headers = ['Employee', 'Email', 'Department', 'Leave Type', 'Status', 'Start Date', 'End Date', 'Days', 'Reason']
    const rows = filteredRequests.map((r: LeaveRequest) => [
      `${r.employee?.firstName ?? ''} ${r.employee?.lastName ?? ''}`.trim(),
      r.employee?.email ?? '',
      r.employee?.department?.name ?? '',
      r.leaveType?.name ?? '',
      r.status,
      formatDate(r.startDate),
      formatDate(r.endDate),
      (r.daysRequested ?? calculateDays(r.startDate, r.endDate)),
      `"${(r.reason ?? '').replace(/"/g, '""')}"`,
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `leave-requests-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Get tab label for dropdown
  const getTabLabel = (tabValue: string) => {
    switch (tabValue) {
      case 'all':
        return t('leave.panel.shared.tab_all', { count: filteredRequests.length })
      case 'pending':
        return t('leave.panel.shared.tab_pending', { count: pendingRequests.length })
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
            {t('leave.panel.admin.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('leave.panel.admin.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {hasPermission("leave:view_all") && (
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              {t('leave.panel.shared.export')}
            </Button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      {leaveStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.total_requests')}</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0 pb-3">
              <div className="text-xl font-bold">{leaveStats.totalRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.this_month')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.pending')}</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent className="pt-0 pb-3">
              <div className="text-xl font-bold text-yellow-600">{leaveStats.pendingRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.awaiting')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.approved')}</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent className="pt-0 pb-3">
              <div className="text-xl font-bold text-green-600">{leaveStats.approvedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.this_month')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.rejected')}</CardTitle>
              <XCircle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent className="pt-0 pb-3">
              <div className="text-xl font-bold text-red-600">{leaveStats.rejectedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.this_month')}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {t('leave.panel.shared.filters')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

      {/* Bulk Actions */}
      {hasPermission("leave:approve_all") && selectedRequests.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {/* Selection Info and Clear Button */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {t("leave.panel.shared.selected_count", { count: selectedRequests.length })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRequests([])}
                  className="h-8 px-3 text-xs"
                >
                  {t("leave.panel.shared.clear")}
                </Button>
              </div>
              
              {/* Action Buttons - Stack on mobile, side by side on desktop */}
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <Button
                  size="sm"
                  onClick={handleBulkApprove}
                  disabled={bulkApproveMutation.isPending}
                  className="h-8 px-3 text-xs sm:h-9 sm:px-4 sm:text-sm"
                >
                  {bulkApproveMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-1 h-3 w-3 animate-spin sm:mr-2 sm:h-4 sm:w-4" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      Approve All
                    </>
                  )}
                </Button>
                <Dialog open={showBulkActions} onOpenChange={setShowBulkActions}>
                  <DialogTrigger asChild>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={bulkRejectMutation.isPending}
                      className="h-8 px-3 text-xs sm:h-9 sm:px-4 sm:text-sm"
                    >
                      <XCircle className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                      Reject All
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Reject Leave Requests</DialogTitle>
                      <DialogDescription>
                        Provide a reason for rejecting {selectedRequests.length} leave request{selectedRequests.length > 1 ? 's' : ''}.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium">Rejection Reason</label>
                        <Input
                          placeholder={t('leave.panel.shared.rejection_placeholder')}
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setShowBulkActions(false)}>
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={handleBulkReject}
                          disabled={!rejectionReason || bulkRejectMutation.isPending}
                        >
                          {bulkRejectMutation.isPending ? (
                            <>
                              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                              Rejecting...
                            </>
                          ) : (
                            'Reject All'
                          )}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Leave Requests Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* Desktop Tabs */}
        <div className="hidden md:block">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">{t('leave.panel.shared.tab_all', { count: filteredRequests.length })}</TabsTrigger>
            <TabsTrigger value="pending">{t('leave.panel.shared.tab_pending', { count: pendingRequests.length })}</TabsTrigger>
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
              <SelectItem value="all">{t('leave.panel.shared.tab_all', { count: filteredRequests.length })}</SelectItem>
              <SelectItem value="pending">{t('leave.panel.shared.tab_pending', { count: pendingRequests.length })}</SelectItem>
              <SelectItem value="approved">{t('leave.panel.shared.tab_approved', { count: approvedRequests.length })}</SelectItem>
              <SelectItem value="rejected">{t('leave.panel.shared.tab_rejected', { count: rejectedRequests.length })}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>{t('leave.panel.shared.all_requests')}</CardTitle>
              <CardDescription>
                {isLoading ? 'Loading leave requests...' : `${filteredRequests.length} requests found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <TableSkeleton rows={6} cols={5} />
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("leave.panel.shared.no_requests")}</h3>
                  <p className="text-muted-foreground mb-4">
                    {t("leave.panel.shared.no_matching_hint")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          {canBulkApprove && (
                            <input
                              type="checkbox"
                              className="cursor-pointer"
                              checked={selectedRequests.length === filteredRequests.length}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedRequests(filteredRequests.map((req: LeaveRequest) => req.id))
                                } else {
                                  setSelectedRequests([])
                                }
                              }}
                            />
                          )}
                        </TableHead>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.status')}</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">{t('leave.panel.shared.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            {canBulkApprove && (
                            <input
                              type="checkbox"
                              className="cursor-pointer"
                              checked={selectedRequests.includes(request.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedRequests(prev => [...prev, request.id])
                                } else {
                                  setSelectedRequests(prev => prev.filter(id => id !== request.id))
                                }
                              }}
                            />
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getLeaveTypeBadge(request.leaveType)}
                          </TableCell>
                          <TableCell>
                            {(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days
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
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end space-x-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleViewRequest(request)}
                              >
                                <Eye className="h-3 w-3" />
                              </Button>
                              {hasPermission("leave:delete") && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeleteRequest(request.id)}
                                  disabled={deleteLeaveRequestMutation.isPending}
                                >
                                  <Trash2 className="h-3 w-3" />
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
              <CardTitle>{t('leave.panel.shared.pending_requests')}</CardTitle>
              <CardDescription>
                {pendingRequests.length} requests awaiting approval
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No pending requests</h3>
                  <p className="text-muted-foreground">All leave requests have been processed.</p>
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
                              {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {getLeaveTypeBadge(request.leaveType)} • {(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days
                            </div>
                            <div className="text-sm">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.reason}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {request.status === 'PENDING' && Boolean(request.employee?.managerId) && (
                              <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.shared.waiting_for_manager', 'Waiting for Manager')}</Badge>
                            )}
                            {request.status === 'PENDING' && !request.employee?.managerId && (
                              <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.shared.waiting_for_hr', 'Waiting for HR')}</Badge>
                            )}
                            {request.status === 'MANAGER_APPROVED' && (
                              <Badge className="bg-blue-100 text-blue-800">{t('leave.panel.shared.waiting_for_hr', 'Waiting for HR')}</Badge>
                            )}
                            {request.status === 'HR_APPROVED' && hasPermission(["leave:approve_team", "leave:approve_all"]) && (
                              <div className="flex items-center gap-2">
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
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleViewRequest(request)}
                                >
                                  <XCircle className="mr-2 h-3 w-3" />
                                  {t('leave.panel.shared.reject')}
                                </Button>
                              </div>
                            )}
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
              <CardTitle>{t('leave.panel.shared.approved_requests')}</CardTitle>
              <CardDescription>
                {approvedRequests.length} approved requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No approved requests</h3>
                  <p className="text-muted-foreground">{t("leave.panel.shared.no_approved_yet")}</p>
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
                              {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
                            </div>
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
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
                {rejectedRequests.length} rejected requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {rejectedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No rejected requests</h3>
                  <p className="text-muted-foreground">{t("leave.panel.shared.no_rejected_yet")}</p>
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
        leaveRequest={selectedLeaveRequest}
      />

      <AlertDialog open={deleteRequestId !== null} onOpenChange={(open) => !open && setDeleteRequestId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('leave.dialog.delete_title', 'Delete leave request?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('leave.dialog.delete_desc', 'This permanently removes the leave request. This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void confirmDeleteRequest()}>
              {t('common.delete')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
