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
  AlertDialog,
  AlertDialogAction,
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
  Users,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Settings,
  Calendar,
  TrendingUp,
  UserPlus,
  Download,
} from "lucide-react"
import { toast } from "sonner"
import { useLeaveRequests, useLeaveStats, useBulkApproveLeaveRequests, useBulkRejectLeaveRequests, useApproveLeaveRequest, useRejectLeaveRequest } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { LeaveRequestModal } from "./leave-request-modal"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import Link from "next/link"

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

interface HRLeavePanelProps {}

export function HRLeavePanel({}: HRLeavePanelProps) {
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [selectedLeaveType, setSelectedLeaveType] = useState("all")
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedRequests, setSelectedRequests] = useState<string[]>([])
  const [rejectionReason, setRejectionReason] = useState("")
  const [selectedLeaveRequest, setSelectedLeaveRequest] = useState<LeaveRequest | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("all")
  const [showBulkApproveConfirm, setShowBulkApproveConfirm] = useState(false)
  const [bulkRejectConfirmOpen, setBulkRejectConfirmOpen] = useState(false)
  const { 
    data: allLeaveRequests = [], 
    isLoading, 
    error, 
    refetch,
    isFetching 
  } = useLeaveRequests({
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { 
    data: leaveStats, 
    isLoading: statsLoading,
    error: statsError 
  } = useLeaveStats({ period: 'month' })
  
  const bulkApproveMutation = useBulkApproveLeaveRequests()
  const bulkRejectMutation = useBulkRejectLeaveRequests()
  const approveMutation = useApproveLeaveRequest()
  const rejectMutation = useRejectLeaveRequest()
  const [pendingRejectionId, setPendingRejectionId] = useState<string | null>(null)
  const [pendingRejectionReason, setPendingRejectionReason] = useState("")

  const handleApproveRequest = async (id: string) => {
    await approveMutation.mutateAsync({ id, comments: 'Approved by HR' })
  }

  const handleRejectRequest = async (id: string, reason: string) => {
    await rejectMutation.mutateAsync({ id, rejectionReason: reason })
    setPendingRejectionId(null)
    setPendingRejectionReason("")
  }

  // Filter requests based on search term and department
  const filteredRequests = allLeaveRequests.filter((request: LeaveRequest) => {
    const matchesSearch = searchTerm === "" || 
      (request.employee?.firstName || 'Unknown').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (request.employee?.lastName || 'User').toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.employee?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.leaveType?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesDepartment = selectedDepartment === "all" || 
      request.employee?.department?.name === selectedDepartment
    
    return matchesSearch && matchesDepartment
  })

  const pendingRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'PENDING' || req.status === 'MANAGER_APPROVED')
  const approvedRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'HR_APPROVED' || req.status === 'APPROVED')
  const rejectedRequests = filteredRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')

  const noRowsDueToFilters = filteredRequests.length === 0 && allLeaveRequests.length > 0

  // Get unique departments
  const departments = Array.from(new Set(
    allLeaveRequests.map((req: LeaveRequest) => req.employee?.department?.name).filter(Boolean)
  ))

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
    const ids = [...selectedRequests]

    try {
      await bulkApproveMutation.mutateAsync({
        ids,
        approvedBy: user?.id || '',
        notes: 'Bulk approved by HR'
      })
      setSelectedRequests([])
      setShowBulkApproveConfirm(false)
      toast.success(`${ids.length} requests approved successfully`)
    } catch (error) {
      toast.error('Failed to approve requests')
    }
  }

  const handleBulkReject = async () => {
    if (selectedRequests.length === 0 || !rejectionReason.trim()) return
    const ids = [...selectedRequests]

    try {
      await bulkRejectMutation.mutateAsync({
        ids,
        reason: rejectionReason.trim(),
        rejectedBy: user?.id || ''
      })
      const n = ids.length
      setSelectedRequests([])
      setBulkRejectConfirmOpen(false)
      setRejectionReason("")
      toast.success(`${n} requests rejected successfully`)
    } catch (error) {
      toast.error('Failed to reject requests')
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

  // Export the currently-filtered leave requests as a CSV download.
  const handleExportCsv = () => {
    if (filteredRequests.length === 0) {
      toast.error("No leave requests to export")
      return
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const header = ["Employee", "Department", "Leave Type", "Start Date", "End Date", "Days", "Status", "Reason"]
    const rows = filteredRequests.map((r: LeaveRequest) => [
      `${r.employee?.firstName ?? "Unknown"} ${r.employee?.lastName ?? "User"}`.trim(),
      r.employee?.department?.name ?? "",
      r.leaveType?.name ?? "",
      formatDate(r.startDate),
      formatDate(r.endDate),
      (r.daysRequested ?? calculateDays(r.startDate, r.endDate)),
      r.status,
      r.reason ?? "",
    ])
    const csv = [header, ...rows].map((row) => row.map(esc).join(",")).join("\r\n")
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `leave-requests-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filteredRequests.length} leave request${filteredRequests.length === 1 ? "" : "s"}`)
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
      case 'all':
        return `All Requests (${filteredRequests.length})`
      case 'pending':
        return `Pending (${pendingRequests.length})`
      case 'approved':
        return `Approved (${approvedRequests.length})`
      case 'rejected':
        return `Rejected (${rejectedRequests.length})`
      default:
        return 'Select Tab'
    }
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load leave requests</div>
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
            <Settings className="h-6 w-6" />
            HR Leave Management
          </h2>
          <p className="text-muted-foreground">Manage all company leave requests and HR analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button size="sm" asChild>
            <Link href="/leave/types">
              <UserPlus className="mr-2 h-4 w-4" />
              Manage Leave Types
            </Link>
          </Button>
        </div>
      </div>

      {/* HR Stats */}
      {leaveStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveStats.totalRequests || 0}</div>
              <p className="text-xs text-muted-foreground">This month</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{leaveStats.pendingRequests || 0}</div>
              <p className="text-xs text-muted-foreground">Awaiting approval</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{leaveStats.approvedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">This month</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Departments</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{departments.length}</div>
              <p className="text-xs text-muted-foreground">Active departments</p>
            </CardContent>
          </Card>
        </div>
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
                  <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                  <SelectItem value="VACATION">Vacation</SelectItem>
                  <SelectItem value="PERSONAL">Personal</SelectItem>
                  <SelectItem value="MATERNITY">Maternity</SelectItem>
                  <SelectItem value="PATERNITY">Paternity</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Department</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept} value={dept || ''}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedRequests.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {/* Selection Info and Clear Button */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {selectedRequests.length} request{selectedRequests.length > 1 ? 's' : ''} selected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRequests([])}
                  className="h-8 px-3 text-xs"
                >
                  Clear
                </Button>
              </div>
              
              {/* Action Buttons - Stack on mobile, side by side on desktop */}
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <AlertDialog open={showBulkApproveConfirm} onOpenChange={setShowBulkApproveConfirm}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Confirm bulk approval</AlertDialogTitle>
                      <AlertDialogDescription>
                        Approve {selectedRequests.length} leave request{selectedRequests.length !== 1 ? 's' : ''}? This moves them forward in your workflow.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={bulkApproveMutation.isPending}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={bulkApproveMutation.isPending}
                        onClick={(e) => {
                          e.preventDefault()
                          void handleBulkApprove()
                        }}
                      >
                        {bulkApproveMutation.isPending ? (
                          <>
                            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            Approving…
                          </>
                        ) : (
                          'Approve All'
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button
                  size="sm"
                  onClick={() => setShowBulkApproveConfirm(true)}
                  disabled={bulkApproveMutation.isPending || bulkRejectMutation.isPending}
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
                <AlertDialog open={bulkRejectConfirmOpen} onOpenChange={setBulkRejectConfirmOpen}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reject {selectedRequests.length} leave request{selectedRequests.length !== 1 ? 's' : ''}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will reject every selected request. Add a clear reason—the employees will rely on this message.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-2 py-2">
                      <label htmlFor="bulk-rejection-reason" className="text-sm font-medium">
                        Rejection reason
                      </label>
                      <Input
                        id="bulk-rejection-reason"
                        placeholder="Enter reason for rejection..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                      />
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={bulkRejectMutation.isPending}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={!rejectionReason.trim() || bulkRejectMutation.isPending}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={(e) => {
                          e.preventDefault()
                          void handleBulkReject()
                        }}
                      >
                        {bulkRejectMutation.isPending ? (
                          <>
                            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            Rejecting…
                          </>
                        ) : (
                          'Reject All'
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setBulkRejectConfirmOpen(true)}
                  disabled={bulkRejectMutation.isPending || bulkApproveMutation.isPending}
                  className="h-8 px-3 text-xs sm:h-9 sm:px-4 sm:text-sm"
                >
                  {bulkRejectMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-1 h-3 w-3 animate-spin sm:mr-2 sm:h-4 sm:w-4" />
                      Rejecting...
                    </>
                  ) : (
                    <>
                      <XCircle className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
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
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* Desktop Tabs */}
        <div className="hidden md:block">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All Requests ({filteredRequests.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({approvedRequests.length})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({rejectedRequests.length})</TabsTrigger>
          </TabsList>
        </div>

        {/* Mobile Dropdown */}
        <div className="md:hidden">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full h-10">
              <SelectValue placeholder="Select tab">
                {getTabLabel(activeTab)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Requests ({filteredRequests.length})</SelectItem>
              <SelectItem value="pending">Pending ({pendingRequests.length})</SelectItem>
              <SelectItem value="approved">Approved ({approvedRequests.length})</SelectItem>
              <SelectItem value="rejected">Rejected ({rejectedRequests.length})</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* All Requests Tab */}
        <TabsContent value="all">
          <Card>
            <CardHeader>
              <CardTitle>All Leave Requests</CardTitle>
              <CardDescription>
                {isLoading ? 'Loading leave requests...' : `${filteredRequests.length} requests found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center space-y-2">
                    <BrandSpinner />
                    <p className="text-sm text-muted-foreground">Loading leave requests...</p>
                  </div>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">
                    {noRowsDueToFilters ? "No matching requests" : "No leave requests found"}
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    {noRowsDueToFilters
                      ? "No leave requests match your filters."
                      : "There are no leave requests to display yet."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          <input
                            type="checkbox"
                            checked={selectedRequests.length === filteredRequests.length}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRequests(filteredRequests.map((req: LeaveRequest) => req.id))
                              } else {
                                setSelectedRequests([])
                              }
                            }}
                          />
                        </TableHead>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Leave Type</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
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
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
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
                {pendingRequests.length} requests — items marked "Waiting for Manager" need manager approval first
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No pending requests</h3>
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? "No leave requests match your filters."
                      : "All leave requests have been processed."}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingRequests.map((request: LeaveRequest) => {
                    const waitingForManager = request.status === 'PENDING' && Boolean(request.employee?.managerId)
                    const isRejectingThis = pendingRejectionId === request.id
                    return (
                    <Card key={request.id}>
                      <CardContent className="pt-4 space-y-3">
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
                            <div className="text-sm text-muted-foreground">{request.reason}</div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {waitingForManager ? (
                              <Badge className="bg-yellow-100 text-yellow-800">Waiting for Manager</Badge>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApproveRequest(request.id)}
                                  disabled={approveMutation.isPending || rejectMutation.isPending}
                                >
                                  <CheckCircle className="mr-2 h-3 w-3" />
                                  Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setPendingRejectionId(isRejectingThis ? null : request.id)}
                                  disabled={approveMutation.isPending || rejectMutation.isPending}
                                >
                                  <XCircle className="mr-2 h-3 w-3" />
                                  Reject
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                        {isRejectingThis && (
                          <div className="flex gap-2 pt-1">
                            <input
                              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              placeholder="Reason for rejection..."
                              value={pendingRejectionReason}
                              onChange={(e) => setPendingRejectionReason(e.target.value)}
                            />
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={!pendingRejectionReason.trim() || rejectMutation.isPending}
                              onClick={() => handleRejectRequest(request.id, pendingRejectionReason)}
                            >
                              Confirm
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    )
                  })}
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
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? "No leave requests match your filters."
                      : "No leave requests have been approved yet."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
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
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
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
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? "No leave requests match your filters."
                      : "No leave requests have been rejected yet."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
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
                              {request.employee?.firstName || 'Unknown'} {request.employee?.lastName || 'User'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.employee?.position?.title || 'No position'} • {request.employee?.department?.name || 'No department'}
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
                            <div className="max-w-xs truncate">
                              {request.rejectionReason || 'No reason provided'}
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
    </div>
  )
}
