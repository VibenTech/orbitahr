"use client"

import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { useLeaveTypes, useCreateLeaveType, useUpdateLeaveType, useDeleteLeaveType, useLeaveTypeUsageStats } from "@/lib/hooks/use-leave-types"
import { CreateLeaveTypeData, UpdateLeaveTypeData, LeaveType } from "@/lib/leave-types"
import { apiClient, LeaveApprovalPolicy } from "@/lib/api"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  Filter, 
  Settings, 
  Calendar, 
  Users, 
  TrendingUp,
  CheckCircle,
  XCircle,
  Clock
} from "lucide-react"
import { toast } from "@/hooks/use-toast"

export function LeaveSettings() {
  const user = useUser()
  const queryClient = useQueryClient()
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [showCreateSheet, setShowCreateSheet] = useState(false)
  const [editingLeaveType, setEditingLeaveType] = useState<LeaveType | null>(null)
  const [deletingLeaveType, setDeletingLeaveType] = useState<LeaveType | null>(null)

  // Check if user has permission to manage leave types
  const canManageLeaveTypes = user?.role === 'ADMIN' || user?.role === 'HR'

  if (!canManageLeaveTypes) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Leave Settings
          </CardTitle>
          <CardDescription>Manage leave types and policies</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Access Denied</h3>
              <p className="text-muted-foreground">
                Only Admin and HR can manage leave settings.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Filters for leave types
  const filters = {
    search: searchTerm || undefined,
    isActive: statusFilter === "all" ? undefined : statusFilter === "active"
  }

  const { data: leaveTypes = [], isLoading, error } = useLeaveTypes(filters)
  const { data: usageStats = [], isLoading: statsLoading } = useLeaveTypeUsageStats()
  const createLeaveTypeMutation = useCreateLeaveType()
  const updateLeaveTypeMutation = useUpdateLeaveType()
  const deleteLeaveTypeMutation = useDeleteLeaveType()
  const { data: approvalPolicy, isLoading: policyLoading } = useQuery({
    queryKey: ["leave-approval-policy"],
    queryFn: async () => {
      const res = await apiClient.getLeaveApprovalPolicy()
      if (!res.success || !res.data) throw new Error(res.message || "Failed to fetch leave approval policy")
      return res.data
    },
  })
  const updatePolicyMutation = useMutation({
    mutationFn: async (policy: LeaveApprovalPolicy) => {
      const res = await apiClient.updateLeaveApprovalPolicy(policy)
      if (!res.success || !res.data) throw new Error(res.message || "Failed to update leave approval policy")
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-approval-policy"] })
      toast({ title: "Success", description: "Leave approval policy updated successfully" })
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update leave approval policy", variant: "destructive" })
    },
  })

  const handlePolicyToggle = (field: keyof LeaveApprovalPolicy, checked: boolean) => {
    if (!approvalPolicy) return
    const nextPolicy: LeaveApprovalPolicy = { ...approvalPolicy, [field]: checked }
    if (!nextPolicy.requireManagerLeaveApproval && !nextPolicy.requireHrLeaveApproval && !nextPolicy.requireAdminLeaveApproval) {
      toast({
        title: "Invalid policy",
        description: "At least one approval stage must remain enabled.",
        variant: "destructive",
      })
      return
    }
    updatePolicyMutation.mutate(nextPolicy)
  }

  const handleCreateLeaveType = async (data: CreateLeaveTypeData) => {
    try {
      await createLeaveTypeMutation.mutateAsync(data)
      setShowCreateSheet(false)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleUpdateLeaveType = async (id: string, data: UpdateLeaveTypeData) => {
    try {
      await updateLeaveTypeMutation.mutateAsync({ id, data })
      setEditingLeaveType(null)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleDeleteLeaveType = async (id: string) => {
    try {
      await deleteLeaveTypeMutation.mutateAsync(id)
      setDeletingLeaveType(null)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Leave Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <XCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Error Loading Leave Settings</h3>
              <p className="text-muted-foreground mb-4">
                {error instanceof Error ? error.message : 'Failed to load leave settings'}
              </p>
              <Button onClick={() => window.location.reload()}>
                Try Again
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Settings className="h-6 w-6" />
            Leave Settings
          </h2>
          <p className="text-muted-foreground">Manage leave types and policies for your organization</p>
        </div>
        <Button onClick={() => setShowCreateSheet(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Leave Type
        </Button>
      </div>

      {/* Stats Cards */}
      {usageStats.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Leave Types</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaveTypes.length}</div>
              <p className="text-xs text-muted-foreground">
                {leaveTypes.filter(lt => lt.isActive).length} active
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {usageStats.reduce((sum, stat) => sum + stat.totalRequests, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                Across all leave types
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Days Used This Year</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {usageStats.reduce((sum, stat) => sum + stat.thisYearDaysUsed, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                Out of {usageStats.reduce((sum, stat) => sum + stat.maxDaysPerYear, 0)} total
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content */}
      <Tabs defaultValue="types" className="space-y-4">
        <TabsList>
          <TabsTrigger value="types">Leave Types</TabsTrigger>
          <TabsTrigger value="usage">Usage Statistics</TabsTrigger>
          <TabsTrigger value="approval-policy">Approval Policy</TabsTrigger>
        </TabsList>

        <TabsContent value="types" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Leave Types</CardTitle>
              <CardDescription>Manage the types of leave available to employees</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                    <Input
                      placeholder="Search leave types..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <Select value={statusFilter} onValueChange={(value: "all" | "active" | "inactive") => setStatusFilter(value)}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active Only</SelectItem>
                    <SelectItem value="inactive">Inactive Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Leave Types Table */}
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Clock className="h-6 w-6 animate-spin mr-2" />
                  Loading leave types...
                </div>
              ) : leaveTypes.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Leave Types Found</h3>
                    <p className="text-muted-foreground mb-4">
                      {searchTerm || statusFilter !== "all" 
                        ? "No leave types match your current filters." 
                        : "Get started by creating your first leave type."}
                    </p>
                    {!searchTerm && statusFilter === "all" && (
                      <Button onClick={() => setShowCreateSheet(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Leave Type
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Max Days/Year</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Approval</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaveTypes.map((leaveType) => (
                      <TableRow key={leaveType.id}>
                        <TableCell className="font-medium">{leaveType.name}</TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {leaveType.description || "—"}
                        </TableCell>
                        <TableCell>{leaveType.maxDaysPerYear}</TableCell>
                        <TableCell>
                          <Badge variant={leaveType.isPaid ? "default" : "secondary"}>
                            {leaveType.isPaid ? "Paid" : "Unpaid"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={leaveType.requiresApproval ? "destructive" : "outline"}>
                            {leaveType.requiresApproval ? "Required" : "Not Required"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={leaveType.isActive ? "default" : "secondary"}>
                            {leaveType.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingLeaveType(leaveType)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Leave Type</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete "{leaveType.name}"? This action cannot be undone.
                                    If there are existing leave requests using this type, you should deactivate it instead.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDeleteLeaveType(leaveType.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usage" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Usage Statistics</CardTitle>
              <CardDescription>View how leave types are being used across the organization</CardDescription>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Clock className="h-6 w-6 animate-spin mr-2" />
                  Loading usage statistics...
                </div>
              ) : usageStats.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Usage Data</h3>
                    <p className="text-muted-foreground">
                      Usage statistics will appear here once employees start using leave types.
                    </p>
                  </div>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>Max Days</TableHead>
                      <TableHead>Used This Year</TableHead>
                      <TableHead>Remaining</TableHead>
                      <TableHead>Total Requests</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usageStats.map((stat) => (
                      <TableRow key={stat.id}>
                        <TableCell className="font-medium">{stat.name}</TableCell>
                        <TableCell>{stat.maxDaysPerYear}</TableCell>
                        <TableCell>{stat.thisYearDaysUsed}</TableCell>
                        <TableCell>
                          <span className={stat.remainingDays < 0 ? "text-destructive" : ""}>
                            {stat.remainingDays}
                          </span>
                        </TableCell>
                        <TableCell>{stat.totalRequests}</TableCell>
                        <TableCell>
                          <Badge variant={stat.isActive ? "default" : "secondary"}>
                            {stat.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approval-policy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Approval Policy</CardTitle>
              <CardDescription>
                Configure which approval levels are mandatory for leave requests.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {policyLoading || !approvalPolicy ? (
                <div className="flex items-center justify-center py-8">
                  <Clock className="h-6 w-6 animate-spin mr-2" />
                  Loading approval policy...
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label htmlFor="manager-required" className="text-base font-medium">Manager Approval Required</Label>
                      <p className="text-sm text-muted-foreground">
                        If enabled, manager approval is required before HR/Admin stages (when manager is assigned).
                      </p>
                    </div>
                    <Switch
                      id="manager-required"
                      checked={approvalPolicy.requireManagerLeaveApproval}
                      onCheckedChange={(checked) => handlePolicyToggle("requireManagerLeaveApproval", checked)}
                      disabled={updatePolicyMutation.isPending}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label htmlFor="hr-required" className="text-base font-medium">HR Approval Required</Label>
                      <p className="text-sm text-muted-foreground">
                        If enabled, HR must approve leave requests.
                      </p>
                    </div>
                    <Switch
                      id="hr-required"
                      checked={approvalPolicy.requireHrLeaveApproval}
                      onCheckedChange={(checked) => handlePolicyToggle("requireHrLeaveApproval", checked)}
                      disabled={updatePolicyMutation.isPending}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label htmlFor="admin-required" className="text-base font-medium">Admin Approval Required</Label>
                      <p className="text-sm text-muted-foreground">
                        If enabled, Admin becomes a mandatory final approval stage after required prior stages.
                      </p>
                    </div>
                    <Switch
                      id="admin-required"
                      checked={approvalPolicy.requireAdminLeaveApproval}
                      onCheckedChange={(checked) => handlePolicyToggle("requireAdminLeaveApproval", checked)}
                      disabled={updatePolicyMutation.isPending}
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create leave type sheet */}
      <Sheet open={showCreateSheet} onOpenChange={setShowCreateSheet}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          {showCreateSheet && (
            <LeaveTypeForm
              key="create-leave-type"
              onSubmit={handleCreateLeaveType}
              onCancel={() => setShowCreateSheet(false)}
              isLoading={createLeaveTypeMutation.isPending}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Edit leave type sheet */}
      <Sheet open={!!editingLeaveType} onOpenChange={(open) => { if (!open) setEditingLeaveType(null) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          {editingLeaveType && (
            <LeaveTypeForm
              leaveType={editingLeaveType}
              onSubmit={(data) => handleUpdateLeaveType(editingLeaveType.id, data)}
              onCancel={() => setEditingLeaveType(null)}
              isLoading={updateLeaveTypeMutation.isPending}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

// Leave Type Form Component
interface LeaveTypeFormProps {
  leaveType?: LeaveType
  onSubmit: (data: CreateLeaveTypeData) => void
  onCancel: () => void
  isLoading: boolean
}

function LeaveTypeForm({ leaveType, onSubmit, onCancel, isLoading }: LeaveTypeFormProps) {
  const [formData, setFormData] = useState({
    name: leaveType?.name || "",
    description: leaveType?.description || "",
    maxDaysPerYear: leaveType?.maxDaysPerYear || 0,
    isPaid: leaveType?.isPaid ?? true,
    requiresApproval: leaveType?.requiresApproval ?? true,
    isActive: leaveType?.isActive ?? true,
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    const normalizedName = formData.name.trim()
    const normalizedDescription = formData.description.trim()

    if (!normalizedName) {
      newErrors.name = "Name is required"
    } else if (normalizedName.length < 2 || normalizedName.length > 100) {
      newErrors.name = "Name must be between 2 and 100 characters"
    }

    if (!Number.isInteger(formData.maxDaysPerYear) || formData.maxDaysPerYear < 1 || formData.maxDaysPerYear > 365) {
      newErrors.maxDaysPerYear = "Max days per year must be a whole number between 1 and 365"
    }

    if (normalizedDescription.length > 500) {
      newErrors.description = "Description cannot exceed 500 characters"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      toast({ title: "Validation error", description: "Please fix the errors in the form", variant: "destructive" })
      return
    }

    const trimmedName = formData.name.trim()
    const trimmedDescription = formData.description.trim()
    onSubmit({
      ...formData,
      name: trimmedName,
      description: trimmedDescription || undefined,
    })
  }

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }
  }

  return (
    <>
      <SheetHeader className="shrink-0 border-b px-6 py-5">
        <SheetTitle>{leaveType ? "Edit Leave Type" : "Create Leave Type"}</SheetTitle>
        <SheetDescription>
          {leaveType
            ? "Update the leave type details below."
            : "Add a new leave type that employees can use for their leave requests."}
        </SheetDescription>
      </SheetHeader>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div className="space-y-2">
          <Label htmlFor="name">Name *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => handleInputChange("name", e.target.value)}
            placeholder="e.g., Annual Leave, Sick Leave"
            className={errors.name ? "border-destructive" : ""}
          />
          {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => handleInputChange("description", e.target.value)}
            placeholder="Optional description of this leave type"
            rows={3}
          />
          {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="maxDaysPerYear">Maximum Days Per Year *</Label>
          <Input
            id="maxDaysPerYear"
            type="number"
            min="0"
            value={formData.maxDaysPerYear}
            onChange={(e) => handleInputChange("maxDaysPerYear", parseInt(e.target.value) || 0)}
            placeholder="e.g., 20"
            className={errors.maxDaysPerYear ? "border-destructive" : ""}
          />
          {errors.maxDaysPerYear && <p className="text-sm text-destructive">{errors.maxDaysPerYear}</p>}
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="isPaid"
            checked={formData.isPaid}
            onCheckedChange={(checked) => handleInputChange("isPaid", checked)}
          />
          <Label htmlFor="isPaid">Paid Leave</Label>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="requiresApproval"
            checked={formData.requiresApproval}
            onCheckedChange={(checked) => handleInputChange("requiresApproval", checked)}
          />
          <Label htmlFor="requiresApproval">Requires Approval</Label>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="isActive"
            checked={formData.isActive}
            onCheckedChange={(checked) => handleInputChange("isActive", checked)}
          />
          <Label htmlFor="isActive">Active</Label>
        </div>
        </div>

        <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={isLoading}>
            {isLoading ? "Saving…" : leaveType ? "Save changes" : "Create leave type"}
          </Button>
        </div>
      </form>
    </>
  )
}
