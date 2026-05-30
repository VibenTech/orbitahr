"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import {
  DollarSign,
  Users,
  Calendar,
  Eye,
  Search,
  Filter,
  CreditCard,
  AlertCircle,
} from "lucide-react"
import { usePayrolls } from "@/lib/hooks/use-payroll"
import { useUser } from "@/lib/stores/auth-store"
import { PayrollViewModal } from "./payroll-view-modal"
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

export function ManagerPayrollPanel() {
  const { t, getMonthName, getStatusBadge, formatCurrency } = usePayrollI18n()
  const user = useUser()
  const [activeTab, setActiveTab] = useState("current")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterMonth, setFilterMonth] = useState("all")
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString())

  const { data: settings } = usePayrollSettings()
  const currency = settings?.currency || "USD"

  const parsedYear = filterYear ? parseInt(filterYear) : undefined
  const { data: payrollsData, isLoading: payrollsLoading } = usePayrolls({
    managerId: user?.id,
    status: filterStatus === "all" ? undefined : filterStatus,
    month: filterMonth && filterMonth !== "all" ? parseInt(filterMonth) : undefined,
    year: parsedYear && !isNaN(parsedYear) ? parsedYear : undefined,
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

  const teamStats = {
    totalPayroll: payrolls.reduce((sum: number, p: Payroll) => sum + Number(p.netSalary), 0),
    teamSize: new Set(payrolls.map((p: Payroll) => p.userId)).size,
    pendingCount: payrolls.filter((p: Payroll) => p.status === "PENDING").length,
    paidCount: payrolls.filter((p: Payroll) => p.status === "PAID").length,
  }

  if (payrollsLoading) {
    return <ListPageSkeleton statCount={4} rows={6} cols={5} />
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.team_payroll")}</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(teamStats.totalPayroll, currency)}</div>
            <p className="text-xs text-muted-foreground">{t("stats.current_period")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.team_size")}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.teamSize}</div>
            <p className="text-xs text-muted-foreground">{t("stats.team_members")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.pending")}</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.pendingCount}</div>
            <p className="text-xs text-muted-foreground">{t("stats.awaiting_processing")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">{t("stats.paid")}</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.paidCount}</div>
            <p className="text-xs text-muted-foreground">{t("stats.completed_payments")}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">{t("tabs.team")}</TabsTrigger>
          <TabsTrigger value="history">{t("tabs.history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("panel.team_overview")}</CardTitle>
              <CardDescription>{t("panel.team_overview_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("filters.search_team")}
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
                      <TableHead>{t("table.team_member")}</TableHead>
                      <TableHead>{t("table.department")}</TableHead>
                      <TableHead>{t("table.period")}</TableHead>
                      <TableHead>{t("table.base_salary")}</TableHead>
                      <TableHead>{t("table.allowances")}</TableHead>
                      <TableHead>{t("table.deductions")}</TableHead>
                      <TableHead>{t("table.net_salary")}</TableHead>
                      <TableHead>{t("table.status")}</TableHead>
                      <TableHead>{t("table.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayrolls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          {t("empty.no_team_records")}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayrolls.map((payroll: Payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">
                                {payroll.user?.firstName} {payroll.user?.lastName}
                              </div>
                              <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                            </div>
                          </TableCell>
                          <TableCell>{payroll.user?.department?.name || t("form.no_department")}</TableCell>
                          <TableCell>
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
                            <PayrollViewModal payroll={payroll}>
                              <Button variant="ghost" size="sm">
                                <Eye className="h-4 w-4" />
                              </Button>
                            </PayrollViewModal>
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
              <CardTitle>{t("panel.team_history")}</CardTitle>
              <CardDescription>{t("panel.team_history_desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {payrolls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">{t("empty.no_team_history")}</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("table.team_member")}</TableHead>
                        <TableHead>{t("table.period")}</TableHead>
                        <TableHead>{t("table.base_salary")}</TableHead>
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
                            <TableCell>
                              <div className="font-medium">
                                {payroll.user?.firstName} {payroll.user?.lastName}
                              </div>
                              <div className="text-sm text-muted-foreground">{payroll.user?.email}</div>
                            </TableCell>
                            <TableCell>
                              {getMonthName(payroll.month)} {payroll.year}
                            </TableCell>
                            <TableCell>{formatCurrency(payroll.baseSalary, payroll.currency || currency)}</TableCell>
                            <TableCell className="font-medium">
                              {formatCurrency(payroll.netSalary, payroll.currency || currency)}
                            </TableCell>
                            <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                            <TableCell>
                              {payroll.payDate ? new Date(payroll.payDate).toLocaleDateString() : "—"}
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
    </div>
  )
}
