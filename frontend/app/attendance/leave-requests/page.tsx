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
import { Plus, ArrowLeft, Check, X, Clock } from "lucide-react"
import Link from "next/link"
import { mockLeaveRequests, getPendingLeaveRequests, formatDate } from "@/lib/attendance"
import { getEmployeeById } from "@/lib/employees"
import { useUser } from "@/lib/stores/auth-store"

export default function LeaveRequestsPage() {
  const user = useUser()
  const [showNewRequest, setShowNewRequest] = useState(false)
  const [newRequest, setNewRequest] = useState({
    type: "",
    startDate: "",
    endDate: "",
    reason: "",
  })

  const pendingRequests = getPendingLeaveRequests()
  const userRequests = mockLeaveRequests.filter((req) => req.employeeId === user?.id)

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault()
    // In a real app, this would make an API call
    console.log("Submitting leave request:", newRequest)
    setShowNewRequest(false)
    setNewRequest({ type: "", startDate: "", endDate: "", reason: "" })
  }

  const handleApproveRequest = (requestId: string) => {
    // In a real app, this would make an API call
    console.log("Approving request:", requestId)
  }

  const handleRejectRequest = (requestId: string) => {
    // In a real app, this would make an API call
    console.log("Rejecting request:", requestId)
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: "bg-yellow-100 text-yellow-800",
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
    }
    return variants[status as keyof typeof variants] || variants.pending
  }

  const getLeaveTypeBadge = (type: string) => {
    const variants = {
      vacation: "bg-blue-100 text-blue-800",
      sick: "bg-red-100 text-red-800",
      personal: "bg-purple-100 text-purple-800",
      maternity: "bg-pink-100 text-pink-800",
      paternity: "bg-indigo-100 text-indigo-800",
      other: "bg-gray-100 text-gray-800",
    }
    return variants[type as keyof typeof variants] || variants.other
  }

  const calculateDays = (startDate: string, endDate: string): number => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diffTime = Math.abs(end.getTime() - start.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
    return diffDays
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="outline" size="sm" asChild>
            <Link href="/attendance">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
          <div>
            <h1 className="font-serif font-bold text-3xl">Leave Requests</h1>
            <p className="text-muted-foreground">Manage leave requests and approvals</p>
          </div>
        </div>
        <Button onClick={() => setShowNewRequest(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Request
        </Button>
      </div>

      {/* New Request Form */}
      {showNewRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Submit Leave Request</CardTitle>
            <CardDescription>Fill out the form to request time off</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Leave Type</Label>
                  <Select
                    value={newRequest.type}
                    onValueChange={(value) => setNewRequest((prev) => ({ ...prev, type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select leave type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="vacation">Vacation</SelectItem>
                      <SelectItem value="sick">Sick Leave</SelectItem>
                      <SelectItem value="personal">Personal</SelectItem>
                      <SelectItem value="maternity">Maternity</SelectItem>
                      <SelectItem value="paternity">Paternity</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Duration</Label>
                  <div className="text-sm text-muted-foreground">
                    {newRequest.startDate && newRequest.endDate
                      ? `${calculateDays(newRequest.startDate, newRequest.endDate)} day(s)`
                      : "Select dates"}
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={newRequest.startDate}
                    onChange={(e) => setNewRequest((prev) => ({ ...prev, startDate: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={newRequest.endDate}
                    onChange={(e) => setNewRequest((prev) => ({ ...prev, endDate: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason</Label>
                <Textarea
                  id="reason"
                  value={newRequest.reason}
                  onChange={(e) => setNewRequest((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder="Please provide a reason for your leave request..."
                  required
                />
              </div>

              <div className="flex items-center space-x-2">
                <Button type="submit">Submit Request</Button>
                <Button type="button" variant="outline" onClick={() => setShowNewRequest(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Leave Requests Tabs */}
      <Tabs defaultValue={user?.role === "employee" ? "my-requests" : "pending"} className="space-y-6">
        <TabsList>
          {user?.role === "employee" && <TabsTrigger value="my-requests">My Requests</TabsTrigger>}
          {(user?.role === "admin" || user?.role === "hr" || user?.role === "manager") && (
            <>
              <TabsTrigger value="pending">Pending Approval</TabsTrigger>
              <TabsTrigger value="all">All Requests</TabsTrigger>
            </>
          )}
        </TabsList>

        {user?.role === "employee" && (
          <TabsContent value="my-requests">
            <Card>
              <CardHeader>
                <CardTitle>My Leave Requests</CardTitle>
                <CardDescription>Your submitted leave requests and their status</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <Badge className={getLeaveTypeBadge(request.type)}>
                            {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatDate(request.startDate)} - {formatDate(request.endDate)}
                        </TableCell>
                        <TableCell>{request.days}</TableCell>
                        <TableCell>{request.reason}</TableCell>
                        <TableCell>
                          <Badge className={getStatusBadge(request.status)}>
                            {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDate(request.requestDate)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {(user?.role === "admin" || user?.role === "hr" || user?.role === "manager") && (
          <>
            <TabsContent value="pending">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    Pending Approval
                  </CardTitle>
                  <CardDescription>Leave requests waiting for your approval</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Days</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingRequests.map((request) => {
                        const employee = getEmployeeById(request.employeeId)
                        return (
                          <TableRow key={request.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">
                                  {employee?.firstName} {employee?.lastName}
                                </p>
                                <p className="text-sm text-muted-foreground">{employee?.position}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getLeaveTypeBadge(request.type)}>
                                {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </TableCell>
                            <TableCell>{request.days}</TableCell>
                            <TableCell>{request.reason}</TableCell>
                            <TableCell>{formatDate(request.requestDate)}</TableCell>
                            <TableCell>
                              <div className="flex items-center space-x-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleApproveRequest(request.id)}
                                  className="bg-green-600 hover:bg-green-700"
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => handleRejectRequest(request.id)}>
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="all">
              <Card>
                <CardHeader>
                  <CardTitle>All Leave Requests</CardTitle>
                  <CardDescription>Complete history of leave requests</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Dates</TableHead>
                        <TableHead>Days</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Approved By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mockLeaveRequests.map((request) => {
                        const employee = getEmployeeById(request.employeeId)
                        const approver = request.approvedBy ? getEmployeeById(request.approvedBy) : null
                        return (
                          <TableRow key={request.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">
                                  {employee?.firstName} {employee?.lastName}
                                </p>
                                <p className="text-sm text-muted-foreground">{employee?.position}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge className={getLeaveTypeBadge(request.type)}>
                                {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {formatDate(request.startDate)} - {formatDate(request.endDate)}
                            </TableCell>
                            <TableCell>{request.days}</TableCell>
                            <TableCell>
                              <Badge className={getStatusBadge(request.status)}>
                                {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                              </Badge>
                            </TableCell>
                            <TableCell>{formatDate(request.requestDate)}</TableCell>
                            <TableCell>{approver ? `${approver.firstName} ${approver.lastName}` : "-"}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}
