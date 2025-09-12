"use client"

import { useState } from "react"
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
  RefreshCw,
  Download,
  Eye,
  Edit,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { LeaveApplicationModal } from "@/components/leave/leave-application-modal"
import { 
  useLeaveRequests, 
  useUserLeaveRequests, 
  useTeamLeaveRequests,
  useLeaveStats, 
  usePublicHolidays, 
  useLeaveTypes, 
  useLeaveBalances,
  useApproveLeaveRequest, 
  useRejectLeaveRequest, 
  useDeleteLeaveRequest,
  useBulkApproveLeaveRequests,
  useBulkRejectLeaveRequests,
  useCancelLeaveRequest
} from "@/lib/hooks/use-leave"

interface LeaveRequest {
  id: string
  employeeId: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  submittedAt: string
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
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [selectedLeaveType, setSelectedLeaveType] = useState("all")
  const [selectedDateRange, setSelectedDateRange] = useState("all")
  const [showNewRequest, setShowNewRequest] = useState(false)
  const [selectedRequests, setSelectedRequests] = useState<string[]>([])
  const [showBulkActions, setShowBulkActions] = useState(false)

  // React Query hooks
  const { data: allLeaveRequests = [], isLoading: allLoading, error: allError, refetch: refetchAll } = useLeaveRequests({
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { data: userLeaveRequests = [], isLoading: userLoading, error: userError, refetch: refetchUser } = useUserLeaveRequests(user?.id || "", {
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { data: teamLeaveRequests = [], isLoading: teamLoading, error: teamError, refetch: refetchTeam } = useTeamLeaveRequests(user?.id || "", {
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { data: leaveStats, isLoading: statsLoading } = useLeaveStats({ period: 'month' })
  const { data: publicHolidays = [], isLoading: holidaysLoading } = usePublicHolidays({ year: new Date().getFullYear() })
  const { data: leaveTypes = [], isLoading: typesLoading } = useLeaveTypes()
  const { data: leaveBalances, isLoading: balancesLoading } = useLeaveBalances(user?.id || "")

  // Mutations
  const approveLeaveRequestMutation = useApproveLeaveRequest()
  const rejectLeaveRequestMutation = useRejectLeaveRequest()
  const deleteLeaveRequestMutation = useDeleteLeaveRequest()
  const bulkApproveMutation = useBulkApproveLeaveRequests()
  const bulkRejectMutation = useBulkRejectLeaveRequests()
  const cancelLeaveRequestMutation = useCancelLeaveRequest()

  // Filter requests based on search term
  const filteredRequests = allLeaveRequests.filter((request: LeaveRequest) => {
    const matchesSearch = searchTerm === "" || 
      request.employee.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.leaveType.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  // Get requests based on user role
  const getRequestsForRole = () => {
    if (user?.role === 'ADMIN' || user?.role === 'HR') {
      return filteredRequests
    } else if (user?.role === 'MANAGER') {
      return teamLeaveRequests.filter((request: LeaveRequest) => 
        searchTerm === "" || 
        request.employee.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.employee.lastName.toLowerCase().includes(searchTerm.toLowerCase())
      )
    } else {
      return userLeaveRequests.filter((request: LeaveRequest) => 
        searchTerm === "" || 
        request.leaveType.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }
  }

  const currentRequests = getRequestsForRole()
  const pendingRequests = currentRequests.filter((req: LeaveRequest) => req.status === 'PENDING')
  const approvedRequests = currentRequests.filter((req: LeaveRequest) => req.status === 'APPROVED')
  const rejectedRequests = currentRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')

  // Handle bulk actions
  const handleBulkApprove = async () => {
    if (selectedRequests.length === 0) return
    
    try {
      await bulkApproveMutation.mutateAsync({
        ids: selectedRequests,
        approvedBy: user?.id || '',
        notes: 'Bulk approved'
      })
      setSelectedRequests([])
      setShowBulkActions(false)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleBulkReject = async () => {
    if (selectedRequests.length === 0) return
    
    const reason = prompt('Reason for rejection:')
    if (!reason) return
    
    try {
      await bulkRejectMutation.mutateAsync({
        ids: selectedRequests,
        reason,
        rejectedBy: user?.id || ''
      })
      setSelectedRequests([])
      setShowBulkActions(false)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Handle individual actions
  const handleApproveRequest = async (requestId: string) => {
    try {
      await approveLeaveRequestMutation.mutateAsync({
        id: requestId,
        approvedBy: user?.id || '',
        notes: 'Approved'
      })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleRejectRequest = async (requestId: string) => {
    const reason = prompt('Reason for rejection:')
    if (!reason) return
    
    try {
      await rejectLeaveRequestMutation.mutateAsync({
        id: requestId,
        reason,
        rejectedBy: user?.id || ''
      })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleDeleteRequest = async (requestId: string, employeeName: string) => {
    if (window.confirm(`Are you sure you want to delete the leave request for ${employeeName}?`)) {
      deleteLeaveRequestMutation.mutate(requestId)
    }
  }

  const handleCancelRequest = async (requestId: string) => {
    const reason = prompt('Reason for cancellation (optional):')
    
    try {
      await cancelLeaveRequestMutation.mutateAsync({
        id: requestId,
        reason: reason || undefined
      })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Get status badge
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>
      case 'CANCELLED':
        return <Badge className="bg-gray-100 text-gray-800">Cancelled</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  // Get leave type badge
  const getLeaveTypeBadge = (type: string) => {
    switch (type) {
      case 'SICK_LEAVE':
        return <Badge variant="outline" className="text-red-600">Sick Leave</Badge>
      case 'VACATION':
        return <Badge variant="outline" className="text-blue-600">Vacation</Badge>
      case 'PERSONAL':
        return <Badge variant="outline" className="text-purple-600">Personal</Badge>
      case 'MATERNITY':
        return <Badge variant="outline" className="text-pink-600">Maternity</Badge>
      case 'PATERNITY':
        return <Badge variant="outline" className="text-indigo-600">Paternity</Badge>
      default:
        return <Badge variant="outline">{type}</Badge>
    }
  }

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  // Calculate days
  const calculateDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diffTime = Math.abs(end.getTime() - start.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
    return diffDays
  }

  // Check if user can manage requests
  const canManageRequests = user?.role === 'ADMIN' || user?.role === 'HR' || user?.role === 'MANAGER'

  if (allError || userError || teamError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load leave requests</div>
          <p className="text-muted-foreground">{allError?.message || userError?.message || teamError?.message}</p>
          <Button onClick={() => { refetchAll(); refetchUser(); refetchTeam(); }}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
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
          <h1 className="text-3xl font-bold">Leave Management</h1>
          <p className="text-muted-foreground">Manage employee leave requests and balances</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => { refetchAll(); refetchUser(); refetchTeam(); }} variant="outline" size="sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={() => setShowNewRequest(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {leaveStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveStats.totalRequests || 0}</div>
              <p className="text-xs text-muted-foreground">
                This month
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{leaveStats.pendingRequests || 0}</div>
              <p className="text-xs text-muted-foreground">
                Awaiting approval
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{leaveStats.approvedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">
                This month
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{leaveStats.rejectedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">
                This month
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Leave Balances */}
      {leaveBalances && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              Leave Balances
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {leaveBalances.balances?.map((balance: any) => (
                <div key={balance.type} className="text-center">
                  <div className="text-2xl font-bold text-emerald-600">{balance.remaining}</div>
                  <div className="text-sm text-muted-foreground">{balance.type}</div>
                  <div className="text-xs text-muted-foreground">
                    {balance.used} of {balance.total} used
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search requests..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Leave Type</label>
              <Select value={selectedLeaveType} onValueChange={setSelectedLeaveType}>
                <SelectTrigger>
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {leaveTypes.map((type: any) => (
                    <SelectItem key={type.id} value={type.name}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Date Range</label>
              <Select value={selectedDateRange} onValueChange={setSelectedDateRange}>
                <SelectTrigger>
                  <SelectValue placeholder="All Time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="thisWeek">This Week</SelectItem>
                  <SelectItem value="thisMonth">This Month</SelectItem>
                  <SelectItem value="thisYear">This Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedRequests.length > 0 && canManageRequests && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {selectedRequests.length} request{selectedRequests.length > 1 ? 's' : ''} selected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRequests([])}
                >
                  Clear
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleBulkApprove}
                  disabled={bulkApproveMutation.isPending}
                >
                  {bulkApproveMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Approve All
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleBulkReject}
                  disabled={bulkRejectMutation.isPending}
                >
                  {bulkRejectMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject All
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Leave Requests Tabs */}
      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="all">All Requests ({currentRequests.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending ({pendingRequests.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({approvedRequests.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejectedRequests.length})</TabsTrigger>
        </TabsList>

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All Leave Requests</CardTitle>
              <CardDescription>
                {allLoading || userLoading || teamLoading ? 'Loading leave requests...' : `${currentRequests.length} requests found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {allLoading || userLoading || teamLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center space-y-2">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto" />
                    <p className="text-sm text-muted-foreground">Loading leave requests...</p>
                  </div>
                </div>
              ) : currentRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No leave requests found</h3>
                  <p className="text-muted-foreground mb-4">
                    No leave requests match your current filters.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {canManageRequests && (
                          <TableHead className="w-12">
                            <input
                              type="checkbox"
                              checked={selectedRequests.length === currentRequests.length}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedRequests(currentRequests.map((req: LeaveRequest) => req.id))
                                } else {
                                  setSelectedRequests([])
                                }
                              }}
                            />
                          </TableHead>
                        )}
                        <TableHead>Employee</TableHead>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currentRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          {canManageRequests && (
                            <TableCell>
                              <input
                                type="checkbox"
                                checked={selectedRequests.includes(request.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedRequests(prev => [...prev, request.id])
                                  } else {
                                    setSelectedRequests(prev => prev.filter(id => id !== request.id))
                                  }
                                }}
                              />
                            </TableCell>
                          )}
                          <TableCell>
                            <div className="font-medium">
                              {request.employee.firstName} {request.employee.lastName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee.department?.name || 'No department'}
                            </div>
                          </TableCell>
                          <TableCell>
                            {getLeaveTypeBadge(request.leaveType)}
                          </TableCell>
                          <TableCell>
                            {calculateDays(request.startDate, request.endDate)} days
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
                              {canManageRequests && request.status === 'PENDING' && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleApproveRequest(request.id)}
                                    disabled={approveLeaveRequestMutation.isPending}
                                  >
                                    <CheckCircle className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleRejectRequest(request.id)}
                                    disabled={rejectLeaveRequestMutation.isPending}
                                  >
                                    <XCircle className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                              {request.status === 'PENDING' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleCancelRequest(request.id)}
                                  disabled={cancelLeaveRequestMutation.isPending}
                                >
                                  Cancel
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteRequest(request.id, `${request.employee.firstName} ${request.employee.lastName}`)}
                                disabled={deleteLeaveRequestMutation.isPending}
                              >
                                {deleteLeaveRequestMutation.isPending ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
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
                              {request.employee.firstName} {request.employee.lastName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {getLeaveTypeBadge(request.leaveType)} • {calculateDays(request.startDate, request.endDate)} days
                            </div>
                            <div className="text-sm">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.reason}
                            </div>
                          </div>
                          {canManageRequests && (
                            <div className="flex items-center space-x-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleApproveRequest(request.id)}
                                disabled={approveLeaveRequestMutation.isPending}
                              >
                                <CheckCircle className="mr-2 h-3 w-3" />
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleRejectRequest(request.id)}
                                disabled={rejectLeaveRequestMutation.isPending}
                              >
                                <XCircle className="mr-2 h-3 w-3" />
                                Reject
                              </Button>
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
                  <p className="text-muted-foreground">No leave requests have been approved yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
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
                          <TableCell>
                            <div className="font-medium">
                              {request.employee.firstName} {request.employee.lastName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee.department?.name || 'No department'}
                            </div>
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{calculateDays(request.startDate, request.endDate)} days</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>{request.approvedBy || 'N/A'}</TableCell>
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
                  <p className="text-muted-foreground">No leave requests have been rejected yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Rejected At</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rejectedRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee.firstName} {request.employee.lastName}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee.department?.name || 'No department'}
                            </div>
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{calculateDays(request.startDate, request.endDate)} days</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">to {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.notes || 'No reason provided'}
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

      {/* New Request Modal */}
      {showNewRequest && (
        <LeaveApplicationModal
          open={showNewRequest}
          onOpenChange={setShowNewRequest}
          onSuccess={() => {
            setShowNewRequest(false)
            // Data will automatically refresh due to React Query
          }}
        />
      )}
    </div>
  )
}