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
  CalendarDays,
  TrendingUp,
  UserPlus,
  Download,
} from "lucide-react"
import { toast } from "sonner"
import { useLeaveRequests, useLeaveStats, useBulkApproveLeaveRequests, useBulkRejectLeaveRequests, useApproveLeaveRequest, useRejectLeaveRequest } from "@/lib/hooks/use-leave"
import { useUser } from "@/lib/stores/auth-store"
import { LeaveRequestModal } from "./leave-request-modal"
import { TableSkeleton } from "@/components/ui/skeletons"
import Link from "next/link"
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

interface HRLeavePanelProps {}

export function HRLeavePanel({}: HRLeavePanelProps) {
  const hasPermission = useHasPermission()
  const canApprove = hasPermission(["leave:approve_team", "leave:approve_all"])
  const canBulkApprove = hasPermission("leave:approve_all")
  const { t } = useTranslation()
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
    await approveMutation.mutateAsync({ id, comments: t('leave.panel.hr.approved_by_hr', 'Approved by HR') })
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
        notes: t('leave.panel.hr.bulk_approved_by_hr', 'Bulk approved by HR')
      })
      setSelectedRequests([])
      setShowBulkApproveConfirm(false)
      toast.success(t('leave.panel.shared.toast_bulk_approved', { count: ids.length }))
    } catch (error) {
      toast.error(t('leave.panel.shared.toast_approve_failed'))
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
      toast.success(t('leave.panel.shared.toast_bulk_rejected', { count: n }))
    } catch (error) {
      toast.error(t('leave.panel.shared.toast_approve_failed'))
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

  // Export the currently-filtered leave requests as a CSV download.
  const handleExportCsv = () => {
    if (filteredRequests.length === 0) {
      toast.error(t("leave.panel.shared.no_export"))
      return
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
    const header = [
      t('leave.panel.shared.employee', 'Employee'),
      t('leave.panel.shared.departments', 'Department'),
      t('leave.panel.shared.leave_type', 'Leave Type'),
      t('leave.panel.shared.start_date', 'Start Date'),
      t('leave.panel.shared.end_date', 'End Date'),
      t('leave.panel.shared.days', 'Days'),
      t('leave.panel.shared.status', 'Status'),
      t('leave.panel.shared.table.reason', 'Reason')
    ]
    const rows = filteredRequests.map((r: LeaveRequest) => [
      `${r.employee?.firstName ?? t('common.unknown', "Unknown")} ${r.employee?.lastName ?? t('common.user', "User")}`.trim(),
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
    toast.success(t('leave.panel.shared.toast_exported', { count: filteredRequests.length, defaultValue: `Exported ${filteredRequests.length} leave requests` }))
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
            {t('leave.panel.hr.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('leave.panel.hr.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {hasPermission("leave:view_all") && (
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="mr-2 h-4 w-4" />
              {t('leave.panel.shared.export')}
            </Button>
          )}
          <Button size="sm" asChild>
            <Link href="/leave/types">
              <UserPlus className="mr-2 h-4 w-4" />
              {t('leave.panel.hr.manage_types')}
            </Link>
          </Button>
        </div>
      </div>

      {/* HR Stats */}
      {leaveStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.total_requests')}</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveStats.totalRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.this_month')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.pending')}</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{leaveStats.pendingRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.awaiting')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.approved')}</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{leaveStats.approvedRequests || 0}</div>
              <p className="text-xs text-muted-foreground">{t('leave.panel.shared.this_month')}</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('leave.panel.shared.departments')}</CardTitle>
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
            {t('leave.panel.shared.filters')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('leave.panel.shared.departments')}</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder={t('leave.panel.shared.all_departments')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('leave.panel.shared.all_departments')}</SelectItem>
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
                <AlertDialog open={showBulkApproveConfirm} onOpenChange={setShowBulkApproveConfirm}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("leave.panel.shared.bulk_approve_title")}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t("leave.panel.shared.bulk_approve_desc", { count: selectedRequests.length })}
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
                            {t("leave.panel.shared.bulk_approving")}
                          </>
                        ) : (
                          t("leave.panel.shared.bulk_approve_btn")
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
                      <AlertDialogTitle>{t("leave.panel.shared.bulk_reject_title")}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t("leave.panel.shared.bulk_reject_desc", { count: selectedRequests.length })}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-2 py-2">
                      <label htmlFor="bulk-rejection-reason" className="text-sm font-medium">
                        {t("leave.panel.shared.bulk_reject_reason")}
                      </label>
                      <Input
                        id="bulk-rejection-reason"
                        placeholder={t('leave.panel.shared.rejection_placeholder')}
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
                            {t("leave.panel.shared.bulk_rejecting")}
                          </>
                        ) : (
                          t("leave.panel.shared.bulk_reject_confirm")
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
                  <h3 className="text-lg font-semibold mb-2">
                    {noRowsDueToFilters ? t("leave.panel.shared.no_matching") : t("leave.panel.shared.no_requests")}
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    {noRowsDueToFilters
                      ? t("leave.panel.shared.no_matching_hint")
                      : t("leave.panel.shared.no_requests")}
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
                        <TableHead>{t('leave.panel.shared.departments')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.status')}</TableHead>
                        <TableHead>{t('leave.panel.shared.table.reason', 'Reason')}</TableHead>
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
                              {request.employee?.firstName || t('common.unknown', 'Unknown')} {request.employee?.lastName || t('common.user', 'User')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.employee?.position?.title || t('leave.panel.shared.no_position', 'No position')} • {request.employee?.department?.name || t('leave.panel.shared.no_department', 'No department')}
                          </TableCell>
                          <TableCell>
                            {getLeaveTypeBadge(request.leaveType)}
                          </TableCell>
                          <TableCell>
                            {t('leave.panel.days_count', { count: (request.daysRequested ?? calculateDays(request.startDate, request.endDate)), defaultValue: `${(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days` })}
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
              <CardTitle>{t('leave.panel.shared.pending_requests')}</CardTitle>
              <CardDescription>
                {t('leave.panel.shared.pending_requests_help', { count: pendingRequests.length, defaultValue: `${pendingRequests.length} requests — items marked "Waiting for Manager" need manager approval first` })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("leave.panel.shared.no_pending_title")}</h3>
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? t("leave.panel.shared.no_matching_hint")
                      : t("leave.panel.shared.all_processed")}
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
                              {request.employee?.firstName || t('common.unknown', 'Unknown')} {request.employee?.lastName || t('common.user', 'User')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.position?.title || t('leave.panel.shared.no_position', 'No position')} • {request.employee?.department?.name || t('leave.panel.shared.no_department', 'No department')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {getLeaveTypeBadge(request.leaveType)} • {t('leave.panel.days_count', { count: (request.daysRequested ?? calculateDays(request.startDate, request.endDate)), defaultValue: `${(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days` })}
                            </div>
                            <div className="text-sm">
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </div>
                            <div className="text-sm text-muted-foreground">{request.reason}</div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {waitingForManager ? (
                              <Badge className="bg-yellow-100 text-yellow-800">{t('leave.panel.shared.waiting_for_manager', 'Waiting for Manager')}</Badge>
                            ) : canApprove ? (
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApproveRequest(request.id)}
                                  disabled={approveMutation.isPending || rejectMutation.isPending}
                                >
                                  <CheckCircle className="mr-2 h-3 w-3" />
                                  {t('leave.panel.shared.approve')}
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setPendingRejectionId(isRejectingThis ? null : request.id)}
                                  disabled={approveMutation.isPending || rejectMutation.isPending}
                                >
                                  <XCircle className="mr-2 h-3 w-3" />
                                  {t('leave.panel.shared.reject')}
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                        {isRejectingThis && (
                          <div className="flex gap-2 pt-1">
                            <input
                              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                              placeholder={t('leave.panel.shared.rejection_placeholder')}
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
              <CardTitle>{t('leave.panel.shared.approved_requests')}</CardTitle>
              <CardDescription>
                {approvedRequests.length} approved requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {approvedRequests.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">{t("leave.panel.shared.no_approved_title")}</h3>
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? t("leave.panel.shared.no_matching_hint")
                      : t("leave.panel.shared.no_approved_yet")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.departments')}</TableHead>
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
                              return <span className="text-muted-foreground">{t('common.na', 'N/A')}</span>
                            })()}
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const approvalDate = getApprovalDate(request)
                              return approvalDate ? formatDate(approvalDate) : t('common.na', 'N/A')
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
                  <h3 className="text-lg font-semibold mb-2">{t("leave.panel.shared.no_rejected_title")}</h3>
                  <p className="text-muted-foreground">
                    {noRowsDueToFilters
                      ? t("leave.panel.shared.no_matching_hint")
                      : t("leave.panel.shared.no_rejected_yet")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('leave.panel.shared.employee')}</TableHead>
                        <TableHead>{t('leave.panel.shared.departments')}</TableHead>
                        <TableHead>{t('leave.panel.shared.leave_type')}</TableHead>
                        <TableHead>{t('leave.panel.shared.days')}</TableHead>
                        <TableHead>{t('leave.panel.shared.dates')}</TableHead>
                        <TableHead>{t('leave.panel.shared.table.reason', 'Reason')}</TableHead>
                        <TableHead>{t('leave.panel.shared.approved_at')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rejectedRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="font-medium">
                              {request.employee?.firstName || t('common.unknown', 'Unknown')} {request.employee?.lastName || t('common.user', 'User')}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {request.employee?.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.employee?.position?.title || t('leave.panel.shared.no_position', 'No position')} • {request.employee?.department?.name || t('leave.panel.shared.no_department', 'No department')}
                          </TableCell>
                          <TableCell>{getLeaveTypeBadge(request.leaveType)}</TableCell>
                          <TableCell>{t('leave.panel.days_count', { count: (request.daysRequested ?? calculateDays(request.startDate, request.endDate)), defaultValue: `${(request.daysRequested ?? calculateDays(request.startDate, request.endDate))} days` })}</TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div>{formatDate(request.startDate)}</div>
                              <div className="text-muted-foreground">{t('common.to', 'to')} {formatDate(request.endDate)}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate">
                              {request.rejectionReason || t('leave.panel.shared.no_rejection_reason', 'No reason provided')}
                            </div>
                          </TableCell>
                          <TableCell>
                            {request.approvedAt ? formatDate(request.approvedAt) : t('common.na', 'N/A')}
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
