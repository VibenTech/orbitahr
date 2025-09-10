"use client"

import { useState, useEffect } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Calendar,
  Clock,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  CalendarDays,
  Users,
  TrendingUp,
  FileText,
  Settings,
} from "lucide-react"
import { apiClient, LeaveRequest, PublicHoliday } from "@/lib/api"
import { toast } from "sonner"
import { LeaveApplicationModal } from "@/components/leave/leave-application-modal"

interface LeaveStats {
  totalRequests: number
  pendingRequests: number
  approvedRequests: number
  rejectedRequests: number
  leaveTypeStats: Array<{
    type: string
    totalDays: number
  }>
}

export default function LeavePage() {
  const user = useUser()
  const [activeTab, setActiveTab] = useState("requests")
  const [loading, setLoading] = useState(false)
  const [showLeaveModal, setShowLeaveModal] = useState(false)
  
  // Leave requests state
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([])
  const [leaveStats, setLeaveStats] = useState<LeaveStats | null>(null)
  const [upcomingHolidays, setUpcomingHolidays] = useState<PublicHoliday[]>([])
  
  // Filters
  const [filters, setFilters] = useState({
    search: "",
    type: "all",
    status: "all",
    dateFrom: "",
    dateTo: ""
  })
  
  // Pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })

  // Load data on component mount
  useEffect(() => {
    loadLeaveRequests()
    loadLeaveStats()
    loadUpcomingHolidays()
  }, [user])

  const loadLeaveRequests = async () => {
    try {
      setLoading(true)
      // Filter out "all" values before sending to API
      const apiFilters = {
        ...filters,
        type: filters.type === "all" ? undefined : filters.type,
        status: filters.status === "all" ? undefined : filters.status
      }
      
      const response = await apiClient.getLeaveRequests({
        page: pagination.page,
        limit: pagination.limit,
        ...apiFilters
      })
      
      if (response.success) {
        setLeaveRequests(response.data || [])
        if (response.pagination) {
          setPagination(response.pagination)
        }
      }
    } catch (error) {
      console.error('Error loading leave requests:', error)
      toast.error('Failed to load leave requests')
    } finally {
      setLoading(false)
    }
  }

  const loadLeaveStats = async () => {
    try {
      const response = await apiClient.getLeaveStats()
      if (response.success) {
        setLeaveStats(response.data)
      }
    } catch (error) {
      console.error('Error loading leave stats:', error)
    }
  }

  const loadUpcomingHolidays = async () => {
    try {
      const response = await apiClient.getUpcomingHolidays(5)
      if (response.success) {
        setUpcomingHolidays(response.data || [])
      }
    } catch (error) {
      console.error('Error loading upcoming holidays:', error)
    }
  }

  const handleApproveLeave = async (leaveId: string, comments?: string) => {
    try {
      const response = await apiClient.approveLeaveRequest(leaveId, comments)
      if (response.success) {
        toast.success('Leave request approved successfully!')
        await loadLeaveRequests()
        await loadLeaveStats()
      } else {
        toast.error(response.message || 'Failed to approve leave request')
      }
    } catch (error) {
      console.error('Error approving leave request:', error)
      toast.error('Failed to approve leave request')
    }
  }

  const handleRejectLeave = async (leaveId: string, rejectionReason: string) => {
    try {
      const response = await apiClient.rejectLeaveRequest(leaveId, rejectionReason)
      if (response.success) {
        toast.success('Leave request rejected successfully!')
        await loadLeaveRequests()
        await loadLeaveStats()
      } else {
        toast.error(response.message || 'Failed to reject leave request')
      }
    } catch (error) {
      console.error('Error rejecting leave request:', error)
      toast.error('Failed to reject leave request')
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: { variant: "secondary" as const, icon: Clock, label: "Pending" },
      MANAGER_APPROVED: { variant: "default" as const, icon: CheckCircle, label: "Manager Approved" },
      HR_APPROVED: { variant: "default" as const, icon: CheckCircle, label: "HR Approved" },
      ADMIN_APPROVED: { variant: "default" as const, icon: CheckCircle, label: "Approved" },
      REJECTED: { variant: "destructive" as const, icon: XCircle, label: "Rejected" },
      CANCELLED: { variant: "outline" as const, icon: AlertCircle, label: "Cancelled" }
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING
    const Icon = config.icon
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    )
  }

  const getLeaveTypeLabel = (type: string) => {
    const typeLabels = {
      SICK_LEAVE: "Sick Leave",
      CASUAL_LEAVE: "Casual Leave",
      ANNUAL_LEAVE: "Annual Leave",
      EMERGENCY_LEAVE: "Emergency Leave",
      MATERNITY_LEAVE: "Maternity Leave",
      PATERNITY_LEAVE: "Paternity Leave",
      COMPENSATORY_LEAVE: "Compensatory Leave"
    }
    return typeLabels[type as keyof typeof typeLabels] || type
  }

  const canApprove = (status: string, userRole: string) => {
    switch (status) {
      case 'PENDING':
        return ['MANAGER', 'HR', 'ADMIN'].includes(userRole)
      case 'MANAGER_APPROVED':
        return ['HR', 'ADMIN'].includes(userRole)
      case 'HR_APPROVED':
        return userRole === 'ADMIN'
      default:
        return false
    }
  }

  const canReject = (status: string, userRole: string) => {
    switch (status) {
      case 'PENDING':
        return ['MANAGER', 'HR', 'ADMIN'].includes(userRole)
      case 'MANAGER_APPROVED':
        return ['HR', 'ADMIN'].includes(userRole)
      case 'HR_APPROVED':
        return userRole === 'ADMIN'
      default:
        return false
    }
  }

  if (!user) return null

  return (
    <div className="space-y-4 md:space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leave Management</h1>
          <p className="text-muted-foreground">Manage and track all leave requests</p>
        </div>
        <Badge variant="outline" className="capitalize">
          {user.role}
        </Badge>
      </div>

      {/* Stats Cards */}
      {leaveStats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{leaveStats.totalRequests}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{leaveStats.pendingRequests}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{leaveStats.approvedRequests}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{leaveStats.rejectedRequests}</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="requests" className="flex items-center gap-2 text-xs sm:text-sm">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Leave Requests</span>
            <span className="sm:hidden">Requests</span>
          </TabsTrigger>
          <TabsTrigger value="apply" className="flex items-center gap-2 text-xs sm:text-sm">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Apply for Leave</span>
            <span className="sm:hidden">Apply</span>
          </TabsTrigger>
        </TabsList>

        {/* Leave Requests Tab */}
        <TabsContent value="requests" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Leave Requests</CardTitle>
                  <CardDescription>Manage and track all leave requests</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={loadLeaveRequests} className="w-full sm:w-auto">
                    <Search className="h-4 w-4 mr-2" />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Filters */}
              <div className="space-y-4 mb-6">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <Input
                      placeholder="Search by name or reason..."
                      value={filters.search}
                      onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
                    <Select value={filters.type} onValueChange={(value) => setFilters(prev => ({ ...prev, type: value }))}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <SelectValue placeholder="Leave Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                        <SelectItem value="CASUAL_LEAVE">Casual Leave</SelectItem>
                        <SelectItem value="ANNUAL_LEAVE">Annual Leave</SelectItem>
                        <SelectItem value="EMERGENCY_LEAVE">Emergency Leave</SelectItem>
                        <SelectItem value="MATERNITY_LEAVE">Maternity Leave</SelectItem>
                        <SelectItem value="PATERNITY_LEAVE">Paternity Leave</SelectItem>
                        <SelectItem value="COMPENSATORY_LEAVE">Compensatory Leave</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={filters.status} onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="PENDING">Pending</SelectItem>
                        <SelectItem value="MANAGER_APPROVED">Manager Approved</SelectItem>
                        <SelectItem value="HR_APPROVED">HR Approved</SelectItem>
                        <SelectItem value="ADMIN_APPROVED">Approved</SelectItem>
                        <SelectItem value="REJECTED">Rejected</SelectItem>
                        <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button onClick={loadLeaveRequests} disabled={loading} className="w-full sm:w-auto">
                    <Filter className="h-4 w-4 mr-2" />
                    Apply Filters
                  </Button>
                </div>
              </div>

              {/* Desktop Table View */}
              <div className="hidden lg:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[200px]">Employee</TableHead>
                      <TableHead className="min-w-[120px]">Leave Type</TableHead>
                      <TableHead className="min-w-[150px]">Duration</TableHead>
                      <TableHead className="min-w-[120px]">Status</TableHead>
                      <TableHead className="min-w-[120px]">Applied Date</TableHead>
                      <TableHead className="min-w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                <TableBody>
                  {leaveRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{request.user.firstName} {request.user.lastName}</p>
                          <p className="text-sm text-muted-foreground">{request.user.email}</p>
                          {request.user.department && (
                            <p className="text-sm text-muted-foreground">{request.user.department.name}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{getLeaveTypeLabel(request.type)}</p>
                          {request.isHalfDay && (
                            <Badge variant="outline" className="text-xs">
                              {request.halfDayType === 'first_half' ? 'First Half' : 'Second Half'}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{request.daysRequested} day{request.daysRequested !== 1 ? 's' : ''}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(request.startDate).toLocaleDateString()} - {new Date(request.endDate).toLocaleDateString()}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(request.status)}
                      </TableCell>
                      <TableCell>
                        {new Date(request.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                View Details
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl">
                              <DialogHeader>
                                <DialogTitle>Leave Request Details</DialogTitle>
                                <DialogDescription>
                                  Leave request from {request.user.firstName} {request.user.lastName}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <label className="text-sm font-medium">Leave Type</label>
                                    <p className="text-sm text-muted-foreground">{getLeaveTypeLabel(request.type)}</p>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Duration</label>
                                    <p className="text-sm text-muted-foreground">{request.daysRequested} day{request.daysRequested !== 1 ? 's' : ''}</p>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Start Date</label>
                                    <p className="text-sm text-muted-foreground">{new Date(request.startDate).toLocaleDateString()}</p>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">End Date</label>
                                    <p className="text-sm text-muted-foreground">{new Date(request.endDate).toLocaleDateString()}</p>
                                  </div>
                                </div>
                                <div>
                                  <label className="text-sm font-medium">Reason</label>
                                  <p className="text-sm text-muted-foreground">{request.reason}</p>
                                </div>
                                <div>
                                  <label className="text-sm font-medium">Status</label>
                                  <div className="mt-1">{getStatusBadge(request.status)}</div>
                                </div>
                                
                                {/* Approval History */}
                                {request.managerApprovedAt && (
                                  <div className="border-t pt-4">
                                    <h4 className="font-medium mb-2">Approval History</h4>
                                    <div className="space-y-2">
                                      {request.managerApprovedAt && (
                                        <div className="flex items-center gap-2">
                                          <CheckCircle className="h-4 w-4 text-green-500" />
                                          <span className="text-sm">Manager Approved by {request.managerApprover?.firstName} {request.managerApprover?.lastName}</span>
                                          <span className="text-xs text-muted-foreground">
                                            {new Date(request.managerApprovedAt).toLocaleDateString()}
                                          </span>
                                        </div>
                                      )}
                                      {request.hrApprovedAt && (
                                        <div className="flex items-center gap-2">
                                          <CheckCircle className="h-4 w-4 text-green-500" />
                                          <span className="text-sm">HR Approved by {request.hrApprover?.firstName} {request.hrApprover?.lastName}</span>
                                          <span className="text-xs text-muted-foreground">
                                            {new Date(request.hrApprovedAt).toLocaleDateString()}
                                          </span>
                                        </div>
                                      )}
                                      {request.adminApprovedAt && (
                                        <div className="flex items-center gap-2">
                                          <CheckCircle className="h-4 w-4 text-green-500" />
                                          <span className="text-sm">Admin Approved by {request.adminApprover?.firstName} {request.adminApprover?.lastName}</span>
                                          <span className="text-xs text-muted-foreground">
                                            {new Date(request.adminApprovedAt).toLocaleDateString()}
                                          </span>
                                        </div>
                                      )}
                                      {request.rejectedAt && (
                                        <div className="flex items-center gap-2">
                                          <XCircle className="h-4 w-4 text-red-500" />
                                          <span className="text-sm">Rejected by {request.rejector?.firstName} {request.rejector?.lastName}</span>
                                          <span className="text-xs text-muted-foreground">
                                            {new Date(request.rejectedAt).toLocaleDateString()}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Action Buttons */}
                                {canApprove(request.status, user.role) && (
                                  <div className="flex gap-2 pt-4 border-t">
                                    <Button 
                                      onClick={() => handleApproveLeave(request.id)}
                                      className="flex-1"
                                    >
                                      <CheckCircle className="h-4 w-4 mr-2" />
                                      Approve
                                    </Button>
                                    <Button 
                                      variant="destructive" 
                                      onClick={() => {
                                        const reason = prompt('Enter rejection reason:')
                                        if (reason) {
                                          handleRejectLeave(request.id, reason)
                                        }
                                      }}
                                      className="flex-1"
                                    >
                                      <XCircle className="h-4 w-4 mr-2" />
                                      Reject
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4">
                {leaveRequests.map((request) => (
                  <Card key={request.id} className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold text-base">
                          {request.user.firstName} {request.user.lastName}
                        </p>
                        <p className="text-sm text-muted-foreground">{request.user.email}</p>
                        {request.user.department && (
                          <p className="text-sm text-muted-foreground">{request.user.department.name}</p>
                        )}
                      </div>
                      {getStatusBadge(request.status)}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                      <div>
                        <span className="text-muted-foreground">Leave Type:</span>
                        <div className="mt-1">
                          <p className="font-medium">{getLeaveTypeLabel(request.type)}</p>
                          {request.isHalfDay && (
                            <Badge variant="outline" className="text-xs">
                              {request.halfDayType === 'first_half' ? 'First Half' : 'Second Half'}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Duration:</span>
                        <p className="font-medium">{request.daysRequested} day{request.daysRequested !== 1 ? 's' : ''}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Start Date:</span>
                        <p className="font-medium">{new Date(request.startDate).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">End Date:</span>
                        <p className="font-medium">{new Date(request.endDate).toLocaleDateString()}</p>
                      </div>
                    </div>

                    <div className="mb-3">
                      <span className="text-muted-foreground text-sm">Applied Date:</span>
                      <p className="text-sm font-medium">{new Date(request.createdAt).toLocaleDateString()}</p>
                    </div>

                    <div className="flex items-center justify-end pt-3 border-t">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            View Details
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Leave Request Details</DialogTitle>
                            <DialogDescription>
                              Leave request from {request.user.firstName} {request.user.lastName}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="text-sm font-medium">Leave Type</label>
                                <p className="text-sm text-muted-foreground">{getLeaveTypeLabel(request.type)}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium">Duration</label>
                                <p className="text-sm text-muted-foreground">{request.daysRequested} day{request.daysRequested !== 1 ? 's' : ''}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium">Start Date</label>
                                <p className="text-sm text-muted-foreground">{new Date(request.startDate).toLocaleDateString()}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium">End Date</label>
                                <p className="text-sm text-muted-foreground">{new Date(request.endDate).toLocaleDateString()}</p>
                              </div>
                            </div>
                            <div>
                              <label className="text-sm font-medium">Reason</label>
                              <p className="text-sm text-muted-foreground">{request.reason}</p>
                            </div>
                            <div>
                              <label className="text-sm font-medium">Status</label>
                              <div className="mt-1">{getStatusBadge(request.status)}</div>
                            </div>
                            
                            {/* Approval History */}
                            {request.managerApprovedAt && (
                              <div className="border-t pt-4">
                                <h4 className="font-medium mb-2">Approval History</h4>
                                <div className="space-y-2">
                                  {request.managerApprovedAt && (
                                    <div className="flex items-center gap-2">
                                      <CheckCircle className="h-4 w-4 text-green-500" />
                                      <span className="text-sm">Manager Approved by {request.managerApprover?.firstName} {request.managerApprover?.lastName}</span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(request.managerApprovedAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                  )}
                                  {request.hrApprovedAt && (
                                    <div className="flex items-center gap-2">
                                      <CheckCircle className="h-4 w-4 text-green-500" />
                                      <span className="text-sm">HR Approved by {request.hrApprover?.firstName} {request.hrApprover?.lastName}</span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(request.hrApprovedAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                  )}
                                  {request.adminApprovedAt && (
                                    <div className="flex items-center gap-2">
                                      <CheckCircle className="h-4 w-4 text-green-500" />
                                      <span className="text-sm">Admin Approved by {request.adminApprover?.firstName} {request.adminApprover?.lastName}</span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(request.adminApprovedAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                  )}
                                  {request.rejectedAt && (
                                    <div className="flex items-center gap-2">
                                      <XCircle className="h-4 w-4 text-red-500" />
                                      <span className="text-sm">Rejected by {request.rejector?.firstName} {request.rejector?.lastName}</span>
                                      <span className="text-xs text-muted-foreground">
                                        {new Date(request.rejectedAt).toLocaleDateString()}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Action Buttons */}
                            {canApprove(request.status, user.role) && (
                              <div className="flex gap-2 pt-4 border-t">
                                <Button 
                                  onClick={() => handleApproveLeave(request.id)}
                                  className="flex-1"
                                >
                                  <CheckCircle className="h-4 w-4 mr-2" />
                                  Approve
                                </Button>
                                <Button 
                                  variant="destructive" 
                                  onClick={() => {
                                    const reason = prompt('Enter rejection reason:')
                                    if (reason) {
                                      handleRejectLeave(request.id, reason)
                                    }
                                  }}
                                  className="flex-1"
                                >
                                  <XCircle className="h-4 w-4 mr-2" />
                                  Reject
                                </Button>
                              </div>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Statistics Tab */}
        <TabsContent value="statistics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Holidays</CardTitle>
                <CardDescription>Next 5 public holidays</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {upcomingHolidays.map((holiday) => (
                    <div key={holiday.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{holiday.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(holiday.date).toLocaleDateString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </p>
                      </div>
                      {holiday.isRecurring && (
                        <Badge variant="outline">Recurring</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Leave Type Statistics</CardTitle>
                <CardDescription>Breakdown by leave type</CardDescription>
              </CardHeader>
              <CardContent>
                {leaveStats?.leaveTypeStats && leaveStats.leaveTypeStats.length > 0 ? (
                  <div className="space-y-3">
                    {leaveStats.leaveTypeStats.map((stat) => (
                      <div key={stat.type} className="flex items-center justify-between">
                        <span className="text-sm font-medium">{getLeaveTypeLabel(stat.type)}</span>
                        <Badge variant="outline">{stat.totalDays} days</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No leave statistics available</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Apply for Leave Tab */}
        <TabsContent value="apply" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Apply for Leave</CardTitle>
              <CardDescription>Submit a new leave request</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">Ready to Apply for Leave?</h3>
                <p className="text-muted-foreground mb-6">
                  Use our comprehensive leave application form to submit your request.
                  <br />
                  The form includes date selection, leave type, reason, and half-day options.
                </p>
                <Button onClick={() => setShowLeaveModal(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Apply for Leave
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Leave Application Modal */}
      <LeaveApplicationModal
        open={showLeaveModal}
        onOpenChange={setShowLeaveModal}
        onSuccess={() => {
          // Refresh leave requests when a new one is submitted
          loadLeaveRequests()
          loadLeaveStats()
        }}
      />
    </div>
  )
}
