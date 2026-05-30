"use client"

import { useState, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { ListPageSkeleton } from "@/components/ui/skeletons"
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
  Loader2,
} from "lucide-react"
import { usePayrolls, usePayrollStats, useCreatePayroll, useUpdatePayroll, useDeletePayroll, useBulkProcessPayrolls, useBulkPayPayrolls, useSendPayrollEmail, useGeneratePayrolls, useProcessPayrolls } from "@/lib/hooks/use-payroll"
import { useEmployees } from "@/lib/hooks/use-employees"
import { useVirtualizer } from "@tanstack/react-virtual"
import { usePayrollSettings } from "@/lib/hooks/use-payroll-settings"
import { usePayrollI18n } from "./payroll-i18n-utils"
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
  currency?: string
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
  const { t, getMonthName, getStatusBadge, formatCurrency } = usePayrollI18n()
  const { data: settings } = usePayrollSettings()
  const currency = settings?.currency || 'USD'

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
  const [formErrors, setFormErrors] = useState<{ userId?: string; baseSalary?: string; year?: string }>({})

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
  const bulkSelectionBusy =
    bulkProcessMutation.isPending || bulkPayMutation.isPending || sendEmailMutation.isPending

  const scrollParentCurrentRef = useRef<HTMLDivElement>(null)
  const scrollParentHistoryRef = useRef<HTMLDivElement>(null)
  const PAYROLL_ROW_HEIGHT = 56
  const HISTORY_ROW_HEIGHT = 48

  const historyPayrollsSorted = useMemo(
    () => [...payrolls].sort((a: Payroll, b: Payroll) => b.year - a.year || b.month - a.month),
    [payrolls],
  )

  // Filter payrolls
  const filteredPayrolls = useMemo(() => {
    return payrolls.filter((payroll: Payroll) => {
      const matchesSearch = 
        payroll.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payroll.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payroll.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
      
      return matchesSearch
    })
  }, [payrolls, searchTerm])

  const payrollRowVirtualizer = useVirtualizer({
    count: filteredPayrolls.length,
    getScrollElement: () => scrollParentCurrentRef.current,
    estimateSize: () => PAYROLL_ROW_HEIGHT,
    overscan: 10,
  })

  const historyRowVirtualizer = useVirtualizer({
    count: historyPayrollsSorted.length,
    getScrollElement: () => scrollParentHistoryRef.current,
    estimateSize: () => HISTORY_ROW_HEIGHT,
    overscan: 10,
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

    const errors: { userId?: string; baseSalary?: string; year?: string } = {}
    if (!newPayroll.userId) {
      errors.userId = t("validation.select_employee")
    }
    const salary = parseFloat(newPayroll.baseSalary)
    if (!newPayroll.baseSalary || isNaN(salary) || salary <= 0) {
      errors.baseSalary = t("validation.base_salary_positive")
    }
    if (newPayroll.year < 2020 || newPayroll.year > 2030) {
      errors.year = t("validation.year_range")
    }
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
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

    const salary = parseFloat(newPayroll.baseSalary)
    if (!newPayroll.baseSalary || isNaN(salary) || salary <= 0) {
      toast.error(t("validation.base_salary_positive"))
      return
    }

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
      toast.error(t("toast.select_process"))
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
      toast.error(t("toast.select_pay"))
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
      toast.error(t("toast.select_email"))
      return
    }
    try {
      const payrollIds = [...selectedPayrolls]
      for (const payrollId of payrollIds) {
        await sendEmailMutation.mutateAsync(payrollId)
      }
      setSelectedPayrolls([])
      toast.success(t("toast.emails_sent", { count: payrollIds.length }))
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
      toast.error(t("toast.export_empty"))
      return
    }
    const headers = [t("csv.employee"), t("csv.email"), t("csv.department"), t("csv.period"), t("csv.base_salary"), t("csv.allowances"), t("csv.deductions"), t("csv.net_salary"), t("csv.status")]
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

  if (payrollsLoading || statsLoading) {
    return <ListPageSkeleton statCount={4} rows={6} cols={6} />
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.total_payroll")}</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalAmount || 0, currency)}</div>
            <p className="text-xs text-muted-foreground">{t("stats.this_year")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.total_employees")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">{t("stats.payroll_records")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.pending")}</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">{t("stats.require_processing")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.paid")}</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.paidPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">{t("stats.completed_payments")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">{t("tabs.current")}</TabsTrigger>
          <TabsTrigger value="history">{t("tabs.history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          {/* Filters and Actions */}
          <Card>
            <CardHeader>
              <CardTitle>{t("panel.management")}</CardTitle>
              <CardDescription>{t("panel.management_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                <div className="flex flex-col sm:flex-row gap-4 flex-1">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t("filters.search_employees")}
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
                      <SelectItem value="all">{t("filters.all_status")}</SelectItem>
                      <SelectItem value="PENDING">{t("status.pending")}</SelectItem>
                      <SelectItem value="PROCESSED">{t("status.processed")}</SelectItem>
                      <SelectItem value="PAID">{t("status.paid")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterMonth} onValueChange={setFilterMonth}>
                    <SelectTrigger className="w-32">
                      <Calendar className="h-4 w-4 mr-2" />
                      <SelectValue placeholder={t("filters.month")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("filters.all_months")}</SelectItem>
                      {Array.from({ length: 12 }, (_, i) => (
                        <SelectItem key={i + 1} value={(i + 1).toString()}>
                          {getMonthName(i + 1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="year-filter" className="text-sm font-medium whitespace-nowrap">
                      {t("filters.year_label")}
                    </Label>
                    <Input
                      id="year-filter"
                      type="number"
                      placeholder={t("filters.year")}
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
                        {t("filters.current_year")}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setShowCreateModal(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    {t("actions.create")}
                  </Button>
                  <Sheet open={showCreateModal} onOpenChange={(open) => { setShowCreateModal(open); if (!open) setFormErrors({}) }}>
                    <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-2xl">
                      <SheetHeader className="shrink-0 border-b px-6 py-5">
                        <SheetTitle>{t("form.create_title")}</SheetTitle>
                        <SheetDescription>{t("form.create_desc")}</SheetDescription>
                      </SheetHeader>
                      <form onSubmit={handleCreatePayroll} className="flex flex-1 flex-col overflow-hidden">
                        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="userId">{t("form.employee")} <span className="text-destructive">*</span></Label>
                            <Select value={newPayroll.userId} onValueChange={(value) => { setNewPayroll(prev => ({ ...prev, userId: value })); setFormErrors(prev => ({ ...prev, userId: undefined })) }}>
                              <SelectTrigger className={formErrors.userId ? "border-destructive" : ""}>
                                <SelectValue placeholder={t("form.select_employee")} />
                              </SelectTrigger>
                              <SelectContent>
                                {employeesData?.map((employee: any) => (
                                  <SelectItem key={employee.id} value={employee.id}>
                                    {employee.firstName} {employee.lastName} - {employee.position?.title || t("form.no_position")}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {formErrors.userId && <p className="text-sm text-destructive">{formErrors.userId}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="month">{t("form.month")}</Label>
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
                            <Label htmlFor="year">{t("form.year")} <span className="text-destructive">*</span></Label>
                            <Input
                              type="number"
                              value={newPayroll.year}
                              onChange={(e) => { setNewPayroll(prev => ({ ...prev, year: parseInt(e.target.value) })); setFormErrors(prev => ({ ...prev, year: undefined })) }}
                              min="2020"
                              max="2030"
                              className={formErrors.year ? "border-destructive" : ""}
                            />
                            {formErrors.year && <p className="text-sm text-destructive">{formErrors.year}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="baseSalary">{t("form.base_salary", { currency })} <span className="text-destructive">*</span></Label>
                            <Input
                              type="number"
                              value={newPayroll.baseSalary}
                              onChange={(e) => { setNewPayroll(prev => ({ ...prev, baseSalary: e.target.value })); setFormErrors(prev => ({ ...prev, baseSalary: undefined })) }}
                              placeholder="0.00"
                              min="0.01"
                              step="0.01"
                              className={formErrors.baseSalary ? "border-destructive" : ""}
                            />
                            {formErrors.baseSalary && <p className="text-sm text-destructive">{formErrors.baseSalary}</p>}
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="allowances">{t("form.allowances", { currency })}</Label>
                            <Input
                              type="number"
                              value={newPayroll.allowances}
                              onChange={(e) => setNewPayroll(prev => ({ ...prev, allowances: e.target.value }))}
                              placeholder="0"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="deductions">{t("form.deductions", { currency })}</Label>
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
                            {t("common.cancel", { ns: "translation" })}
                          </Button>
                          <Button type="submit" className="flex-1" disabled={createPayrollMutation.isPending}>
                            {createPayrollMutation.isPending ? t("form.creating") : t("form.create_btn")}
                          </Button>
                        </div>
                      </form>
                    </SheetContent>
                  </Sheet>
                  <Button variant="outline" size="sm" onClick={handleExport}>
                    <Download className="h-4 w-4 mr-2" />
                    {t("actions.export")}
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
                    {generatePayrollsMutation.isPending ? t("actions.generating") : t("actions.generate")}
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleProcessPayrolls}
                    disabled={processPayrollsMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <CheckSquare className="h-4 w-4 mr-2" />
                    {processPayrollsMutation.isPending ? t("actions.processing_all") : t("actions.process_all")}
                  </Button>
                </div>
              </div>

              {/* Bulk Actions */}
              {selectedPayrolls.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-muted rounded-lg">
                  <span className="text-sm font-medium inline-flex items-center gap-2">
                    {bulkSelectionBusy && (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
                    )}
                    {t("actions.selected", { count: selectedPayrolls.length })}
                  </span>
                  <Button size="sm" variant="outline" onClick={handleBulkProcess} disabled={bulkSelectionBusy}>
                    <CheckSquare className="h-4 w-4 mr-2" />
                    {bulkProcessMutation.isPending ? t("actions.processing") : t("actions.process_selected")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleBulkPay} disabled={bulkSelectionBusy}>
                    <CreditCard className="h-4 w-4 mr-2" />
                    {bulkPayMutation.isPending ? t("actions.marking_paid") : t("actions.mark_paid")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleBulkEmail} disabled={bulkSelectionBusy}>
                    <Mail className="h-4 w-4 mr-2" />
                    {sendEmailMutation.isPending ? t("actions.sending") : t("actions.send_emails")}
                  </Button>
                </div>
              )}

              {/* Payroll Table — virtualized body for large year/month result sets */}
              <div className="rounded-md border">
                <div
                  ref={scrollParentCurrentRef}
                  className="max-h-[min(70vh,560px)] overflow-auto"
                >
                  <table className="w-full min-w-[900px] caption-bottom text-sm">
                    <TableHeader className="sticky top-0 z-10 bg-background shadow-sm [&_tr]:border-b">
                      <TableRow className="flex w-full min-w-[900px]">
                        <TableHead className="flex w-12 shrink-0 items-center">
                          <Checkbox
                            checked={selectedPayrolls.length === filteredPayrolls.length && filteredPayrolls.length > 0}
                            onCheckedChange={handleSelectAll}
                          />
                        </TableHead>
                        <TableHead className="flex min-w-[160px] flex-[1.2] items-center">{t("table.employee")}</TableHead>
                        <TableHead className="flex min-w-[100px] flex-1 items-center">{t("table.department")}</TableHead>
                        <TableHead className="flex w-[100px] shrink-0 items-center">{t("table.period")}</TableHead>
                        <TableHead className="flex w-[96px] shrink-0 items-center">{t("table.base_salary")}</TableHead>
                        <TableHead className="flex w-[96px] shrink-0 items-center">{t("table.allowances")}</TableHead>
                        <TableHead className="flex w-[96px] shrink-0 items-center">{t("table.deductions")}</TableHead>
                        <TableHead className="flex w-[96px] shrink-0 items-center">{t("table.net_salary")}</TableHead>
                        <TableHead className="flex w-[100px] shrink-0 items-center">{t("table.status")}</TableHead>
                        <TableHead className="flex w-[120px] shrink-0 items-center">{t("table.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody
                      className="relative [&_tr]:border-b"
                      style={{
                        height: payrollRowVirtualizer.getTotalSize(),
                        display: 'block',
                      }}
                    >
                      {filteredPayrolls.length === 0 ? (
                        <TableRow className="flex w-full justify-center py-8">
                          <TableCell colSpan={10} className="text-center py-8 flex-1">
                            <div className="flex flex-col items-center gap-2">
                              <FileText className="h-8 w-8 text-muted-foreground" />
                              <div className="text-muted-foreground">
                                {payrolls.length === 0 ? (
                                  <div>
                                    <p className="font-medium">{t("empty.no_payrolls")}</p>
                                    <p className="text-sm">{t("empty.no_payrolls_start")}</p>
                                  </div>
                                ) : (
                                  <div>
                                    <p className="font-medium">{t("empty.no_match")}</p>
                                    <p className="text-sm">
                                      {t("empty.adjust_filters", { year: filterYear })}
                                    </p>
                                    {filterYear !== new Date().getFullYear().toString() && (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setFilterYear(new Date().getFullYear().toString())}
                                        className="mt-2"
                                      >
                                        {t("filters.show_current_year", { year: new Date().getFullYear() })}
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        payrollRowVirtualizer.getVirtualItems().map((virtualRow) => {
                          const payroll = filteredPayrolls[virtualRow.index]
                          return (
                            <TableRow
                              key={payroll.id}
                              className="absolute left-0 flex w-full min-w-[900px] border-b"
                              style={{
                                transform: `translateY(${virtualRow.start}px)`,
                                height: virtualRow.size,
                              }}
                            >
                              <TableCell className="flex w-12 shrink-0 items-center">
                                <Checkbox
                                  checked={selectedPayrolls.includes(payroll.id)}
                                  onCheckedChange={(checked) => handleSelectPayroll(payroll.id, checked as boolean)}
                                />
                              </TableCell>
                              <TableCell className="flex min-w-[160px] flex-[1.2] items-center">
                                <div>
                                  <div className="font-medium">
                                    {payroll.user?.firstName} {payroll.user?.lastName}
                                  </div>
                                  <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                                </div>
                              </TableCell>
                              <TableCell className="flex min-w-[100px] flex-1 items-center">
                                {payroll.user?.department?.name || t("form.no_department")}
                              </TableCell>
                              <TableCell className="flex w-[100px] shrink-0 items-center whitespace-nowrap">
                                {getMonthName(payroll.month)} {payroll.year}
                              </TableCell>
                              <TableCell className="flex w-[96px] shrink-0 items-center">{formatCurrency(payroll.baseSalary, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[96px] shrink-0 items-center text-green-600">{formatCurrency(payroll.allowances, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[96px] shrink-0 items-center text-red-600">{formatCurrency(payroll.deductions, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[96px] shrink-0 items-center font-medium">{formatCurrency(payroll.netSalary, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[100px] shrink-0 items-center">{getStatusBadge(payroll.status)}</TableCell>
                              <TableCell className="flex w-[120px] shrink-0 items-center border-0">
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
                          )
                        })
                      )}
                    </TableBody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("panel.history_title")}</CardTitle>
              <CardDescription>{t("panel.history_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {payrolls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">{t("empty.no_records")}</div>
              ) : (
                <div className="rounded-md border">
                  <div ref={scrollParentHistoryRef} className="max-h-[min(70vh,560px)] overflow-auto">
                    <table className="w-full min-w-[640px] caption-bottom text-sm">
                      <TableHeader className="sticky top-0 z-10 bg-background shadow-sm [&_tr]:border-b">
                        <TableRow className="flex w-full min-w-[640px]">
                          <TableHead className="flex min-w-[200px] flex-[1.4]">{t("table.employee")}</TableHead>
                          <TableHead className="flex w-[120px] shrink-0">{t("table.period")}</TableHead>
                          <TableHead className="flex w-[100px] shrink-0">{t("table.base_salary")}</TableHead>
                          <TableHead className="flex w-[100px] shrink-0">{t("table.net_salary")}</TableHead>
                          <TableHead className="flex w-[100px] shrink-0">{t("table.status")}</TableHead>
                          <TableHead className="flex w-[110px] shrink-0">{t("table.pay_date")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody
                        className="relative [&_tr]:border-b"
                        style={{
                          height: historyRowVirtualizer.getTotalSize(),
                          display: 'block',
                        }}
                      >
                        {historyRowVirtualizer.getVirtualItems().map((virtualRow) => {
                          const payroll = historyPayrollsSorted[virtualRow.index]
                          return (
                            <TableRow
                              key={payroll.id}
                              className="absolute left-0 flex w-full min-w-[640px] border-b"
                              style={{
                                transform: `translateY(${virtualRow.start}px)`,
                                height: virtualRow.size,
                              }}
                            >
                              <TableCell className="flex min-w-[200px] flex-[1.4] items-center">
                                <div>
                                  <div className="font-medium">{payroll.user?.firstName} {payroll.user?.lastName}</div>
                                  <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                                </div>
                              </TableCell>
                              <TableCell className="flex w-[120px] shrink-0 items-center whitespace-nowrap">
                                {getMonthName(payroll.month)} {payroll.year}
                              </TableCell>
                              <TableCell className="flex w-[100px] shrink-0 items-center">{formatCurrency(payroll.baseSalary, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[100px] shrink-0 items-center font-medium">{formatCurrency(payroll.netSalary, payroll.currency || currency)}</TableCell>
                              <TableCell className="flex w-[100px] shrink-0 items-center">{getStatusBadge(payroll.status)}</TableCell>
                              <TableCell className="flex w-[110px] shrink-0 items-center whitespace-nowrap">
                                {payroll.payDate ? new Date(payroll.payDate).toLocaleDateString() : '—'}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={showEditModal} onOpenChange={setShowEditModal}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("form.edit_title")}</SheetTitle>
            <SheetDescription>{t("form.edit_desc")}</SheetDescription>
          </SheetHeader>
          {editingPayroll && (
            <form onSubmit={handleUpdatePayroll} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label>{t("form.employee")}</Label>
                  <div className="p-2 bg-muted rounded-md">
                    {editingPayroll.user?.firstName} {editingPayroll.user?.lastName} - {getMonthName(editingPayroll.month)} {editingPayroll.year}
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="editBaseSalary">{t("form.base_salary", { currency })}</Label>
                    <Input
                      type="number"
                      value={newPayroll.baseSalary}
                      onChange={(e) => setNewPayroll(prev => ({ ...prev, baseSalary: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editAllowances">{t("form.allowances", { currency })}</Label>
                    <Input
                      type="number"
                      value={newPayroll.allowances}
                      onChange={(e) => setNewPayroll(prev => ({ ...prev, allowances: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editDeductions">{t("form.deductions", { currency })}</Label>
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
                  {t("common.cancel", { ns: "translation" })}
                </Button>
                <Button type="submit" className="flex-1" disabled={updatePayrollMutation.isPending}>
                  {updatePayrollMutation.isPending ? t("form.updating") : t("form.update_btn")}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog open={!!payrollToDelete} onOpenChange={(open) => !open && setPayrollToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("delete.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("delete.desc", {
                name: `${payrollToDelete?.user?.firstName ?? ""} ${payrollToDelete?.user?.lastName ?? ""}`.trim(),
                period: payrollToDelete
                  ? ` (${getMonthName(payrollToDelete.month)} ${payrollToDelete.year})`
                  : "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePayrollMutation.isPending}>
              {t("common.cancel", { ns: "translation" })}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                handleDeletePayroll()
              }}
              disabled={deletePayrollMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletePayrollMutation.isPending ? t("delete.deleting") : t("common.delete", { ns: "translation" })}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
