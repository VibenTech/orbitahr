"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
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
  DollarSign,
  Users,
  TrendingUp,
  Calendar,
  Download,
  Eye,
  Plus,
  Search,
  Filter,
  FileText,
  CreditCard,
  AlertCircle,
  Edit,
  Trash2,
  CheckSquare,
  Mail,
} from "lucide-react"
import { usePayrolls, usePayrollStats, useCreatePayroll, useUpdatePayroll, useDeletePayroll, useBulkProcessPayrolls, useBulkPayPayrolls, useSendPayrollEmail, useGeneratePayrolls, useProcessPayrolls } from "@/lib/hooks/use-payroll"
import { useEmployees } from "@/lib/hooks/use-employees"
import { PayrollViewModal } from "./payroll-view-modal"
import { toast } from "sonner"

interface Payroll {
  id: string
  userId: string
  month: number
  year: number
  baseSalary: number
  allowances: number
  deductions: number
  netSalary: number
  status: 'PENDING' | 'PROCESSED' | 'PAID'
  payDate?: string
  processedAt?: string
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    department?: {
      id: string
      name: string
    }
    position?: {
      id: string
      title: string
    }
  }
}

export function HRPayrollPanel() {
  const [activeTab, setActiveTab] = useState("current")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterMonth, setFilterMonth] = useState("all")
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString())
  const [selectedPayrolls, setSelectedPayrolls] = useState<string[]>([])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingPayroll, setEditingPayroll] = useState<Payroll | null>(null)
  const [payrollToDelete, setPayrollToDelete] = useState<Payroll | null>(null)
  const [newPayroll, setNewPayroll] = useState({
    userId: "",
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    baseSalary: "",
    allowances: "",
    deductions: "",
  })

  // Fetch data
  const { data: payrollsData, isLoading: payrollsLoading, refetch: refetchPayrolls } = usePayrolls({
    status: filterStatus === "all" ? undefined : filterStatus,
    month: filterMonth && filterMonth !== "all" ? parseInt(filterMonth) : undefined,
    year: parseInt(filterYear),
  })

  const { data: statsData, isLoading: statsLoading } = usePayrollStats(parseInt(filterYear))
  const { data: employeesData } = useEmployees()

  // Mutations
  const createPayrollMutation = useCreatePayroll()
  const updatePayrollMutation = useUpdatePayroll()
  const deletePayrollMutation = useDeletePayroll()
  const bulkProcessMutation = useBulkProcessPayrolls()
  const bulkPayMutation = useBulkPayPayrolls()
  const sendEmailMutation = useSendPayrollEmail()
  const generatePayrollsMutation = useGeneratePayrolls()
  const processPayrollsMutation = useProcessPayrolls()

  const payrolls = payrollsData?.items || []
  const stats = statsData || {}

  // Filter payrolls
  const filteredPayrolls = payrolls.filter((payroll: Payroll) => {
    const matchesSearch = 
      payroll.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payroll.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payroll.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  // Handle bulk selection
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedPayrolls(filteredPayrolls.map((p: Payroll) => p.id))
    } else {
      setSelectedPayrolls([])
    }
  }

  const handleSelectPayroll = (payrollId: string, checked: boolean) => {
    if (checked) {
      setSelectedPayrolls([...selectedPayrolls, payrollId])
    } else {
      setSelectedPayrolls(selectedPayrolls.filter(id => id !== payrollId))
    }
  }

  // Handle create payroll
  const handleCreatePayroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPayroll.userId) {
      toast.error('Please select an employee')
      return
    }
    if (!newPayroll.baseSalary || parseFloat(newPayroll.baseSalary) < 0) {
      toast.error('Please enter a valid base salary')
      return
    }
    try {
      await createPayrollMutation.mutateAsync({
        userId: newPayroll.userId,
        month: newPayroll.month,
        year: newPayroll.year,
        baseSalary: parseFloat(newPayroll.baseSalary),
        allowances: parseFloat(newPayroll.allowances || "0"),
        deductions: parseFloat(newPayroll.deductions || "0"),
      })
      setShowCreateModal(false)
      setNewPayroll({
        userId: "",
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        baseSalary: "",
        allowances: "",
        deductions: "",
      })
    } catch {
      /* createPayrollMutation onError */
    }
  }

  // Handle edit payroll
  const handleEditPayroll = (payroll: Payroll) => {
    setEditingPayroll(payroll)
    setNewPayroll({
      userId: payroll.userId,
      month: payroll.month,
      year: payroll.year,
      baseSalary: payroll.baseSalary.toString(),
      allowances: payroll.allowances.toString(),
      deductions: payroll.deductions.toString(),
    })
    setShowEditModal(true)
  }

  const handleUpdatePayroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPayroll) return

    try {
      await updatePayrollMutation.mutateAsync({
        id: editingPayroll.id,
        updates: {
          baseSalary: parseFloat(newPayroll.baseSalary),
          allowances: parseFloat(newPayroll.allowances || "0"),
          deductions: parseFloat(newPayroll.deductions || "0"),
        }
      })
      setShowEditModal(false)
      setEditingPayroll(null)
    } catch {
      /* updatePayrollMutation onError */
    }
  }

  // Handle delete payroll
  const handleDeletePayroll = async () => {
    if (!payrollToDelete) return

    try {
      await deletePayrollMutation.mutateAsync(payrollToDelete.id)
      setPayrollToDelete(null)
    } catch {
      /* deletePayrollMutation onError */
    }
  }

  // Handle bulk actions
  const handleBulkProcess = async () => {
    if (selectedPayrolls.length === 0) {
      toast.error('Please select payrolls to process')
      return
    }

    try {
      await bulkProcessMutation.mutateAsync(selectedPayrolls)
      setSelectedPayrolls([])
    } catch {
      /* bulkProcessMutation onError */
    }
  }

  const handleBulkPay = async () => {
    if (selectedPayrolls.length === 0) {
      toast.error('Please select payrolls to mark as paid')
      return
    }

    try {
      await bulkPayMutation.mutateAsync(selectedPayrolls)
      setSelectedPayrolls([])
    } catch {
      /* bulkPayMutation onError */
    }
  }

  const handleBulkEmail = async () => {
    if (selectedPayrolls.length === 0) {
      toast.error('Please select payrolls to send emails')
      return
    }
    try {
      const payrollIds = [...selectedPayrolls]
      for (const payrollId of payrollIds) {
        await sendEmailMutation.mutateAsync(payrollId)
      }
      setSelectedPayrolls([])
      toast.success(`Emails sent for ${payrollIds.length} payroll records`)
    } catch {
      /* sendEmailMutation onError */
    }
  }

  const handleGeneratePayrolls = async () => {
    try {
      await generatePayrollsMutation.mutateAsync()
    } catch {
      /* generatePayrollsMutation onError */
    }
  }

  const handleProcessPayrolls = async () => {
    try {
      await processPayrollsMutation.mutateAsync()
    } catch {
      /* processPayrollsMutation onError */
    }
  }

  const handleExport = () => {
    if (filteredPayrolls.length === 0) {
      toast.error('No payroll records to export')
      return
    }
    const headers = ['Employee', 'Email', 'Department', 'Period', 'Base Salary', 'Allowances', 'Deductions', 'Net Salary', 'Status']
    const rows = filteredPayrolls.map((p: Payroll) => [
      `${p.user?.firstName ?? ''} ${p.user?.lastName ?? ''}`.trim(),
      p.user?.email ?? '',
      p.user?.department?.name ?? '',
      `${getMonthName(p.month)} ${p.year}`,
      p.baseSalary,
      p.allowances,
      p.deductions,
      p.netSalary,
      p.status,
    ])
    const csv = [headers.join(','), ...rows.map((r: unknown[]) => r.join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `payroll-${filterYear}${filterMonth !== 'all' ? `-${filterMonth.padStart(2, '0')}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Pending</Badge>
      case 'PROCESSED':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Processed</Badge>
      case 'PAID':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Paid</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const getMonthName = (month: number) => {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]
    return months[month - 1]
  }

  if (payrollsLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <BrandSpinner />
          <p className="mt-2 text-muted-foreground">Loading payroll data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Total Payroll</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalAmount || 0)}</div>
            <p className="text-xs text-muted-foreground">This year</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">Payroll records</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">Require processing</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Paid</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.paidPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">Completed payments</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">Current Payroll</TabsTrigger>
          <TabsTrigger value="history">Payroll History</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          {/* Filters and Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Payroll Management</CardTitle>
              <CardDescription>Manage employee payrolls and salary processing</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                <div className="flex flex-col sm:flex-row gap-4 flex-1">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search employees..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-40">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="PROCESSED">Processed</SelectItem>
                      <SelectItem value="PAID">Paid</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterMonth} onValueChange={setFilterMonth}>
                    <SelectTrigger className="w-32">
                      <Calendar className="h-4 w-4 mr-2" />
                      <SelectValue placeholder="Month" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Months</SelectItem>
                      {Array.from({ length: 12 }, (_, i) => (
                        <SelectItem key={i + 1} value={(i + 1).toString()}>
                          {getMonthName(i + 1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="year-filter" className="text-sm font-medium whitespace-nowrap">
                      Year:
                    </Label>
                    <Input
                      id="year-filter"
                      type="number"
                      placeholder="Year"
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="w-24"
                      min="2020"
                      max="2030"
                    />
                    {filterYear !== new Date().getFullYear().toString() && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setFilterYear(new Date().getFullYear().toString())}
                        className="text-xs"
                      >
                        Current Year
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setShowCreateModal(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Payroll
                  </Button>
                  <Sheet open={showCreateModal} onOpenChange={setShowCreateModal}>
                    <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
                      <SheetHeader className="shrink-0 border-b px-6 py-5">
                        <SheetTitle>Create New Payroll</SheetTitle>
                        <SheetDescription>Add a new payroll record for an employee</SheetDescription>
                      </SheetHeader>
                      <form onSubmit={handleCreatePayroll} className="flex flex-1 flex-col overflow-hidden">
                        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="userId">Employee</Label>
                            <Select value={newPayroll.userId} onValueChange={(value) => setNewPayroll(prev => ({ ...prev, userId: value }))}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select employee" />
                              </SelectTrigger>
                              <SelectContent>
                                {employeesData?.map((employee: any) => (
                                  <SelectItem key={employee.id} value={employee.id}>
                                    {employee.firstName} {employee.lastName} - {employee.position?.title || 'No Position'}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="month">Month</Label>
                            <Select value={newPayroll.month.toString()} onValueChange={(value) => setNewPayroll(prev => ({ ...prev, month: parseInt(value) }))}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Array.from({ length: 12 }, (_, i) => (
                                  <SelectItem key={i + 1} value={(i + 1).toString()}>
                                    {getMonthName(i + 1)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="year">Year</Label>
                            <Input
                              type="number"
                              value={newPayroll.year}
                              onChange={(e) => setNewPayroll(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                              min="2020"
                              max="2030"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="baseSalary">Base Salary ($)</Label>
                            <Input
                              type="number"
                              value={newPayroll.baseSalary}
                              onChange={(e) => setNewPayroll(prev => ({ ...prev, baseSalary: e.target.value }))}
                              placeholder="0"
                              required
                            />
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="allowances">Allowances ($)</Label>
                            <Input
                              type="number"
                              value={newPayroll.allowances}
                              onChange={(e) => setNewPayroll(prev => ({ ...prev, allowances: e.target.value }))}
                              placeholder="0"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="deductions">Deductions ($)</Label>
                            <Input
                              type="number"
                              value={newPayroll.deductions}
                              onChange={(e) => setNewPayroll(prev => ({ ...prev, deductions: e.target.value }))}
                              placeholder="0"
                            />
                          </div>
                        </div>
                        </div>
                        <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                          <Button type="button" variant="outline" className="flex-1" onClick={() => setShowCreateModal(false)}>
                            Cancel
                          </Button>
                          <Button type="submit" className="flex-1" disabled={createPayrollMutation.isPending || !newPayroll.userId || !newPayroll.baseSalary}>
                            {createPayrollMutation.isPending ? "Creating…" : "Create payroll"}
                          </Button>
                        </div>
                      </form>
                    </SheetContent>
                  </Sheet>
                  <Button variant="outline" size="sm" onClick={handleExport}>
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                </div>
                
                {/* Generate and Process Buttons */}
                <div className="flex items-center gap-2">
                  <Button 
                    size="sm" 
                    onClick={handleGeneratePayrolls}
                    disabled={generatePayrollsMutation.isPending}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {generatePayrollsMutation.isPending ? 'Generating...' : 'Generate Payrolls'}
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleProcessPayrolls}
                    disabled={processPayrollsMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <CheckSquare className="h-4 w-4 mr-2" />
                    {processPayrollsMutation.isPending ? 'Processing...' : 'Process Payrolls'}
                  </Button>
                </div>
              </div>

              {/* Bulk Actions */}
              {selectedPayrolls.length > 0 && (
                <div className="flex items-center gap-2 mb-4 p-3 bg-muted rounded-lg">
                  <span className="text-sm font-medium">{selectedPayrolls.length} selected</span>
                  <Button size="sm" variant="outline" onClick={handleBulkProcess} disabled={bulkProcessMutation.isPending}>
                    <CheckSquare className="h-4 w-4 mr-2" />
                    Process Selected
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleBulkPay} disabled={bulkPayMutation.isPending}>
                    <CreditCard className="h-4 w-4 mr-2" />
                    Mark as Paid
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleBulkEmail} disabled={sendEmailMutation.isPending}>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Emails
                  </Button>
                </div>
              )}

              {/* Payroll Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedPayrolls.length === filteredPayrolls.length && filteredPayrolls.length > 0}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead>Base Salary</TableHead>
                      <TableHead>Allowances</TableHead>
                      <TableHead>Deductions</TableHead>
                      <TableHead>Net Salary</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayrolls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="text-center py-8">
                          <div className="flex flex-col items-center gap-2">
                            <FileText className="h-8 w-8 text-muted-foreground" />
                            <div className="text-muted-foreground">
                              {payrolls.length === 0 ? (
                                <div>
                                  <p className="font-medium">No payrolls found</p>
                                  <p className="text-sm">Create your first payroll to get started</p>
                                </div>
                              ) : (
                                <div>
                                  <p className="font-medium">No payrolls match your filters</p>
                                  <p className="text-sm">
                                    Try adjusting the year filter (currently: {filterYear}) or other filters
                                  </p>
                                  {filterYear !== new Date().getFullYear().toString() && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setFilterYear(new Date().getFullYear().toString())}
                                      className="mt-2"
                                    >
                                      Show Current Year ({new Date().getFullYear()})
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayrolls.map((payroll: Payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedPayrolls.includes(payroll.id)}
                              onCheckedChange={(checked) => handleSelectPayroll(payroll.id, checked as boolean)}
                            />
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {payroll.user?.firstName} {payroll.user?.lastName}
                              </div>
                              <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                            </div>
                          </TableCell>
                          <TableCell>{payroll.user?.department?.name || 'No Department'}</TableCell>
                          <TableCell>
                            {getMonthName(payroll.month)} {payroll.year}
                          </TableCell>
                          <TableCell>{formatCurrency(payroll.baseSalary)}</TableCell>
                          <TableCell className="text-green-600">{formatCurrency(payroll.allowances)}</TableCell>
                          <TableCell className="text-red-600">{formatCurrency(payroll.deductions)}</TableCell>
                          <TableCell className="font-medium">{formatCurrency(payroll.netSalary)}</TableCell>
                          <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <PayrollViewModal payroll={payroll}>
                                <Button variant="ghost" size="sm">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </PayrollViewModal>
                              <Button variant="ghost" size="sm" onClick={() => handleEditPayroll(payroll)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="text-destructive hover:text-destructive"
                                onClick={() => setPayrollToDelete(payroll)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payroll History</CardTitle>
              <CardDescription>All payroll records sorted by period</CardDescription>
            </CardHeader>
            <CardContent>
              {payrolls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No payroll records found</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Period</TableHead>
                        <TableHead>Base Salary</TableHead>
                        <TableHead>Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Pay Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...payrolls].sort((a: Payroll, b: Payroll) => b.year - a.year || b.month - a.month).map((payroll: Payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell>
                            <div className="font-medium">{payroll.user?.firstName} {payroll.user?.lastName}</div>
                            <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                          </TableCell>
                          <TableCell>{getMonthName(payroll.month)} {payroll.year}</TableCell>
                          <TableCell>{formatCurrency(payroll.baseSalary)}</TableCell>
                          <TableCell className="font-medium">{formatCurrency(payroll.netSalary)}</TableCell>
                          <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                          <TableCell>{payroll.payDate ? new Date(payroll.payDate).toLocaleDateString() : '—'}</TableCell>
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

      <Sheet open={showEditModal} onOpenChange={setShowEditModal}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Payroll</SheetTitle>
            <SheetDescription>Update payroll details</SheetDescription>
          </SheetHeader>
          {editingPayroll && (
            <form onSubmit={handleUpdatePayroll} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label>Employee</Label>
                  <div className="p-2 bg-muted rounded-md">
                    {editingPayroll.user?.firstName} {editingPayroll.user?.lastName} - {getMonthName(editingPayroll.month)} {editingPayroll.year}
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="editBaseSalary">Base Salary ($)</Label>
                    <Input
                      type="number"
                      value={newPayroll.baseSalary}
                      onChange={(e) => setNewPayroll(prev => ({ ...prev, baseSalary: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editAllowances">Allowances ($)</Label>
                    <Input
                      type="number"
                      value={newPayroll.allowances}
                      onChange={(e) => setNewPayroll(prev => ({ ...prev, allowances: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editDeductions">Deductions ($)</Label>
                    <Input
                      type="number"
                      value={newPayroll.deductions}
                      onChange={(e) => setNewPayroll(prev => ({ ...prev, deductions: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setShowEditModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={updatePayrollMutation.isPending}>
                  {updatePayrollMutation.isPending ? "Updating…" : "Update payroll"}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog open={!!payrollToDelete} onOpenChange={(open) => !open && setPayrollToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete payroll?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the payroll record for{" "}
              {payrollToDelete?.user?.firstName} {payrollToDelete?.user?.lastName}
              {payrollToDelete ? ` (${getMonthName(payrollToDelete.month)} ${payrollToDelete.year})` : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePayrollMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                handleDeletePayroll()
              }}
              disabled={deletePayrollMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletePayrollMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
