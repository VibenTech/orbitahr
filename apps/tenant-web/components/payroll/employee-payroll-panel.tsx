"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  DollarSign,
  Calendar,
  Download,
  Eye,
  Search,
  Filter,
  FileText,
  CreditCard,
  AlertCircle,
} from "lucide-react"
import { useUserPayrolls } from "@/lib/hooks/use-payroll"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { usePayrollSettings } from "@/lib/hooks/use-payroll-settings"
import { usePayrollI18n } from "./payroll-i18n-utils"

interface Payroll {
  id: string
  userId: string
  month: number
  year: number
  baseSalary: number
  allowances: number
  deductions: number
  netSalary: number
  status: "PENDING" | "PROCESSED" | "PAID"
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
    department?: { id: string; name: string }
    position?: { id: string; title: string }
  }
}

export function EmployeePayrollPanel() {
  const { t, getMonthName, getStatusBadge, formatCurrency } = usePayrollI18n()
  const user = useUser()
  const [activeTab, setActiveTab] = useState("current")
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterMonth, setFilterMonth] = useState("all")
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString())
  const [payslipPayroll, setPayslipPayroll] = useState<Payroll | null>(null)

  const { data: settings } = usePayrollSettings()
  const currency = settings?.currency || "USD"

  const {
    data: payrollsData,
    isLoading: payrollsLoading,
    isError: payrollsError,
    error: payrollsErr,
    refetch,
  } = useUserPayrolls(user?.id || "", {
    status: filterStatus === "all" ? undefined : filterStatus,
    month: filterMonth && filterMonth !== "all" ? parseInt(filterMonth) : undefined,
    year: filterYear ? parseInt(filterYear) : undefined,
  })

  const payrolls = payrollsData?.items || []

  const filteredPayrolls = payrolls.filter((payroll: Payroll) => {
    const q = searchTerm.toLowerCase()
    return (
      payroll.user?.firstName?.toLowerCase().includes(q) ||
      payroll.user?.lastName?.toLowerCase().includes(q) ||
      payroll.user?.email?.toLowerCase().includes(q)
    )
  })

  const personalStats = {
    totalEarnings: payrolls.reduce((sum: number, p: Payroll) => sum + Number(p.netSalary), 0),
    totalRecords: payrolls.length,
    pendingCount: payrolls.filter((p: Payroll) => p.status === "PENDING").length,
    paidCount: payrolls.filter((p: Payroll) => p.status === "PAID").length,
  }

  const handleDownloadPdf = async (payroll: Payroll) => {
    setDownloadingId(payroll.id)
    try {
      const filename = `payslip-${getMonthName(payroll.month)}-${payroll.year}.pdf`
      await apiClient.downloadPayslipPdf(payroll.id, filename)
    } catch {
      toast.error(t("toast.download_failed"))
    } finally {
      setDownloadingId(null)
    }
  }

  if (payrollsLoading) {
    return <ListPageSkeleton statCount={3} rows={6} cols={5} />
  }

  if (payrollsError) {
    const msg = payrollsErr instanceof Error ? payrollsErr.message : t("toast.load_failed")
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-12 text-center max-w-md mx-auto">
        <AlertCircle className="h-10 w-10 text-destructive shrink-0" />
        <p className="text-sm text-destructive font-medium">{msg}</p>
        <Button variant="outline" type="button" onClick={() => void refetch()}>
          {t("actions.try_again")}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.total_earnings")}</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(personalStats.totalEarnings, currency)}</div>
            <p className="text-xs text-muted-foreground">{t("stats.this_year")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.records")}</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.totalRecords}</div>
            <p className="text-xs text-muted-foreground">{t("stats.total_records")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.pending")}</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.pendingCount}</div>
            <p className="text-xs text-muted-foreground">{t("stats.awaiting_processing")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.paid")}</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.paidCount}</div>
            <p className="text-xs text-muted-foreground">{t("stats.completed_payments")}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">{t("tabs.my")}</TabsTrigger>
          <TabsTrigger value="history">{t("tabs.history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("panel.my_records")}</CardTitle>
              <CardDescription>{t("panel.my_records_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("filters.search_records")}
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
                <Input
                  type="number"
                  placeholder={t("filters.year")}
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="w-24"
                />
              </div>

              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("table.pay_period")}</TableHead>
                      <TableHead>{t("table.base_salary")}</TableHead>
                      <TableHead>{t("table.allowances")}</TableHead>
                      <TableHead>{t("table.deductions")}</TableHead>
                      <TableHead>{t("table.net_salary")}</TableHead>
                      <TableHead>{t("table.status")}</TableHead>
                      <TableHead>{t("table.pay_date")}</TableHead>
                      <TableHead>{t("table.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayrolls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          {t("empty.no_records")}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayrolls.map((payroll: Payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {getMonthName(payroll.month)} {payroll.year}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {payroll.user?.position?.title || t("form.no_position")}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{formatCurrency(payroll.baseSalary, payroll.currency || currency)}</TableCell>
                          <TableCell className="text-green-600">
                            {formatCurrency(payroll.allowances, payroll.currency || currency)}
                          </TableCell>
                          <TableCell className="text-red-600">
                            {formatCurrency(payroll.deductions, payroll.currency || currency)}
                          </TableCell>
                          <TableCell className="font-medium">
                            {formatCurrency(payroll.netSalary, payroll.currency || currency)}
                          </TableCell>
                          <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                          <TableCell>
                            {payroll.payDate
                              ? new Date(payroll.payDate).toLocaleDateString()
                              : payroll.processedAt
                                ? new Date(payroll.processedAt).toLocaleDateString()
                                : t("payslip.na")}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => setPayslipPayroll(payroll)}>
                              <Eye className="h-4 w-4" />
                            </Button>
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
              <CardTitle>{t("panel.history_title")}</CardTitle>
              <CardDescription>{t("panel.my_history_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {payrolls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">{t("empty.no_records")}</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("table.period")}</TableHead>
                        <TableHead>{t("table.base_salary")}</TableHead>
                        <TableHead>{t("table.allowances")}</TableHead>
                        <TableHead>{t("table.deductions")}</TableHead>
                        <TableHead>{t("table.net_salary")}</TableHead>
                        <TableHead>{t("table.status")}</TableHead>
                        <TableHead>{t("table.pay_date")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...payrolls]
                        .sort((a: Payroll, b: Payroll) => b.year - a.year || b.month - a.month)
                        .map((payroll: Payroll) => (
                          <TableRow key={payroll.id}>
                            <TableCell className="font-medium">
                              {getMonthName(payroll.month)} {payroll.year}
                            </TableCell>
                            <TableCell>{formatCurrency(payroll.baseSalary, payroll.currency || currency)}</TableCell>
                            <TableCell className="text-green-600">
                              {formatCurrency(payroll.allowances, payroll.currency || currency)}
                            </TableCell>
                            <TableCell className="text-red-600">
                              {formatCurrency(payroll.deductions, payroll.currency || currency)}
                            </TableCell>
                            <TableCell className="font-medium">
                              {formatCurrency(payroll.netSalary, payroll.currency || currency)}
                            </TableCell>
                            <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                            <TableCell>
                              {payroll.payDate
                                ? new Date(payroll.payDate).toLocaleDateString()
                                : payroll.processedAt
                                  ? new Date(payroll.processedAt).toLocaleDateString()
                                  : "—"}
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

      <Sheet open={!!payslipPayroll} onOpenChange={(open) => !open && setPayslipPayroll(null)}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-2xl">
          {payslipPayroll && (
            <>
              <SheetHeader className="shrink-0 border-b px-6 py-5">
                <SheetTitle>
                  {t("payslip.title", {
                    period: `${getMonthName(payslipPayroll.month)} ${payslipPayroll.year}`,
                  })}
                </SheetTitle>
                <SheetDescription>{t("payslip.desc")}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium">{t("payslip.employee_name")}</Label>
                      <p className="text-sm text-muted-foreground">
                        {payslipPayroll.user?.firstName} {payslipPayroll.user?.lastName}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">{t("payslip.position")}</Label>
                      <p className="text-sm text-muted-foreground">
                        {payslipPayroll.user?.position?.title || t("form.no_position")}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">{t("payslip.department")}</Label>
                      <p className="text-sm text-muted-foreground">
                        {payslipPayroll.user?.department?.name || t("form.no_department")}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium">{t("payslip.pay_period")}</Label>
                      <p className="text-sm text-muted-foreground">
                        {getMonthName(payslipPayroll.month)} {payslipPayroll.year}
                      </p>
                    </div>
                  </div>
                  <div className="border rounded-lg p-4 space-y-3">
                    <h4 className="font-medium">{t("payslip.salary_breakdown")}</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>{t("table.base_salary")}</span>
                        <span>{formatCurrency(payslipPayroll.baseSalary, payslipPayroll.currency || currency)}</span>
                      </div>
                      <div className="flex justify-between text-green-600">
                        <span>{t("table.allowances")}</span>
                        <span>+{formatCurrency(payslipPayroll.allowances, payslipPayroll.currency || currency)}</span>
                      </div>
                      <div className="flex justify-between text-red-600">
                        <span>{t("table.deductions")}</span>
                        <span>-{formatCurrency(payslipPayroll.deductions, payslipPayroll.currency || currency)}</span>
                      </div>
                      <div className="border-t pt-2 flex justify-between font-medium">
                        <span>{t("table.net_salary")}</span>
                        <span>{formatCurrency(payslipPayroll.netSalary, payslipPayroll.currency || currency)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="border rounded-lg p-4 space-y-3">
                    <h4 className="font-medium">{t("payslip.payment_info")}</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>{t("table.status")}</span>
                        <span>{getStatusBadge(payslipPayroll.status)}</span>
                      </div>
                      {payslipPayroll.payDate && (
                        <div className="flex justify-between">
                          <span>{t("table.pay_date")}</span>
                          <span>{new Date(payslipPayroll.payDate).toLocaleDateString()}</span>
                        </div>
                      )}
                      {payslipPayroll.processedAt && (
                        <div className="flex justify-between">
                          <span>{t("payslip.processed_at")}</span>
                          <span>{new Date(payslipPayroll.processedAt).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 justify-end gap-2 border-t bg-background px-6 py-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownloadPdf(payslipPayroll)}
                    disabled={downloadingId === payslipPayroll.id}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    {downloadingId === payslipPayroll.id
                      ? t("actions.downloading")
                      : t("actions.download_pdf")}
                  </Button>
                  <Button variant="outline" onClick={() => setPayslipPayroll(null)}>
                    {t("actions.close")}
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
