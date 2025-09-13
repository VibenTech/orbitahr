"use client"

import type React from "react"
import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, ArrowLeft, Check, X, Clock, RefreshCw, Calendar, User, FileText } from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { 
  useLeaveRequests, 
  useUserLeaveRequests, 
  useCreateLeaveRequest, 
  useApproveLeaveRequest, 
  useRejectLeaveRequest,
  useDeleteLeaveRequest 
} from "@/lib/hooks/use-attendance"

interface LeaveRequest {
  id: string
  employeeId: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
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

export default function LeaveRequestsPage() {
  const user = useUser()
  const [showNewRequest, setShowNewRequest] = useState(false)
  const [newRequest, setNewRequest] = useState({
    leaveType: "",
    startDate: "",
    endDate: "",
    reason: "",
    isHalfDay: false
  })
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [selectedLeaveType, setSelectedLeaveType] = useState("all")

  // React Query hooks
  const { data: allLeaveRequests = [], isLoading: allLoading, error: allError, refetch: refetchAll } = useLeaveRequests({
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const { data: userLeaveRequests = [], isLoading: userLoading, error: userError, refetch: refetchUser } = useUserLeaveRequests(user?.id || "", {
    status: selectedStatus !== "all" ? selectedStatus : undefined,
    leaveType: selectedLeaveType !== "all" ? selectedLeaveType : undefined,
  })

  const createLeaveRequestMutation = useCreateLeaveRequest()
  const approveLeaveRequestMutation = useApproveLeaveRequest()
  const rejectLeaveRequestMutation = useRejectLeaveRequest()
  const deleteLeaveRequestMutation = useDeleteLeaveRequest()

  // Filter requests based on user role
  const pendingRequests = allLeaveRequests.filter((req: LeaveRequest) => req.status === 'PENDING')
  const approvedRequests = allLeaveRequests.filter((req: LeaveRequest) => req.status === 'APPROVED')
  const rejectedRequests = allLeaveRequests.filter((req: LeaveRequest) => req.status === 'REJECTED')

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      await createLeaveRequestMutation.mutateAsync({
        leaveType: newRequest.leaveType,
        startDate: newRequest.startDate,
        endDate: newRequest.endDate,
        reason: newRequest.reason,
        isHalfDay: newRequest.isHalfDay
      })
      
      setShowNewRequest(false)
      setNewRequest({ leaveType: "", startDate: "", endDate: "", reason: "", isHalfDay: false })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleApproveRequest = async (requestId: string) => {
    try {
      await approveLeaveRequestMutation.mutateAsync({ id: requestId })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleRejectRequest = async (requestId: string, reason: string) => {
    try {
      await rejectLeaveRequestMutation.mutateAsync({ id: requestId, reason })
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleDeleteRequest = async (requestId: string, employeeName: string) => {
    if (window.confirm(`Are you sure you want to delete the leave request for ${employeeName}?`)) {
      deleteLeaveRequestMutation.mutate(requestId)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const calculateDays = (startDate: string, endDate: string) => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diffTime = Math.abs(end.getTime() - start.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
    return diffDays
  }

  if (allError || userError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load leave requests</div>
          <p className="text-muted-foreground">{allError?.message || userError?.message}</p>
          <Button onClick={() => { refetchAll(); refetchUser(); }}>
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
        <div className="flex items-center space-x-4">
          <Link href="/attendance">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Leave Requests</h1>
            <p className="text-muted-foreground">Manage employee leave requests</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => { refetchAll(); refetchUser(); }} variant="outline" size="sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={() => setShowNewRequest(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="leaveType">Leave Type</Label>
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
          </div>
        </CardContent>
      </Card>

      {/* Leave Requests Tabs */}
      <Tabs defaultValue="all" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="all">All Requests</TabsTrigger>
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
                {allLoading ? 'Loading leave requests...' : `${allLeaveRequests.length} requests found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {allLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center space-y-2">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto" />
                    <p className="text-sm text-muted-foreground">Loading leave requests...</p>
                  </div>
                </div>
              ) : allLeaveRequests.length === 0 ? (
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
                      {allLeaveRequests.map((request: LeaveRequest) => (
                        <TableRow key={request.id}>
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              <div>
                                <div className="font-medium">
                                  {request.employee.firstName} {request.employee.lastName}
                                </div>
                                <div className="text-sm text-muted-foreground">
                                  {request.employee.department?.name || 'No department'}
                                </div>
                              </div>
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
                              {request.status === 'PENDING' && (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleApproveRequest(request.id)}
                                    disabled={approveLeaveRequestMutation.isPending}
                                  >
                                    <Check className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const reason = prompt('Reason for rejection:')
                                      if (reason) handleRejectRequest(request.id, reason)
                                    }}
                                    disabled={rejectLeaveRequestMutation.isPending}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </>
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
                                  'Delete'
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
                          <div className="flex items-center space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleApproveRequest(request.id)}
                              disabled={approveLeaveRequestMutation.isPending}
                            >
                              <Check className="mr-2 h-3 w-3" />
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const reason = prompt('Reason for rejection:')
                                if (reason) handleRejectRequest(request.id, reason)
                              }}
                              disabled={rejectLeaveRequestMutation.isPending}
                            >
                              <X className="mr-2 h-3 w-3" />
                              Reject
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
                  <Check className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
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
                  <X className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>New Leave Request</CardTitle>
              <CardDescription>Submit a new leave request</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitRequest} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="leaveType">Leave Type</Label>
                  <Select value={newRequest.leaveType} onValueChange={(value) => setNewRequest(prev => ({ ...prev, leaveType: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select leave type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                      <SelectItem value="VACATION">Vacation</SelectItem>
                      <SelectItem value="PERSONAL">Personal</SelectItem>
                      <SelectItem value="MATERNITY">Maternity</SelectItem>
                      <SelectItem value="PATERNITY">Paternity</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">Start Date</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={newRequest.startDate}
                      onChange={(e) => setNewRequest(prev => ({ ...prev, startDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">End Date</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={newRequest.endDate}
                      onChange={(e) => setNewRequest(prev => ({ ...prev, endDate: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Textarea
                    id="reason"
                    value={newRequest.reason}
                    onChange={(e) => setNewRequest(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="Please provide a reason for your leave request..."
                    required
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="isHalfDay"
                    checked={newRequest.isHalfDay}
                    onChange={(e) => setNewRequest(prev => ({ ...prev, isHalfDay: e.target.checked }))}
                  />
                  <Label htmlFor="isHalfDay">Half Day Leave</Label>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowNewRequest(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createLeaveRequestMutation.isPending}>
                    {createLeaveRequestMutation.isPending ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      'Submit Request'
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}