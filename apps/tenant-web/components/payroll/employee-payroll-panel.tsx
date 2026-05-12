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
import { BrandSpinner } from "@/components/ui/brand-spinner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DollarSign,
  Users,
  TrendingUp,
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

export function EmployeePayrollPanel() {
  const user = useUser()
  const [activeTab, setActiveTab] = useState("current")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterMonth, setFilterMonth] = useState("all")
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString())

  // Fetch user's own payrolls only
  const { data: payrollsData, isLoading: payrollsLoading } = useUserPayrolls(user?.id || "", {
    status: filterStatus === "all" ? undefined : filterStatus,
    month: filterMonth && filterMonth !== "all" ? parseInt(filterMonth) : undefined,
    year: filterYear ? parseInt(filterYear) : undefined,
  })

  const payrolls = payrollsData?.items || []

  // Filter payrolls
  const filteredPayrolls = payrolls.filter((payroll: Payroll) => {
    const matchesSearch = 
      payroll.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payroll.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payroll.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    
    return matchesSearch
  })

  // Calculate personal stats from all fetched payrolls (not search-filtered subset)
  const personalStats = {
    totalEarnings: payrolls.reduce((sum: number, payroll: Payroll) => sum + payroll.netSalary, 0),
    totalRecords: payrolls.length,
    pendingCount: payrolls.filter((p: Payroll) => p.status === 'PENDING').length,
    paidCount: payrolls.filter((p: Payroll) => p.status === 'PAID').length,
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

  const handleDownloadPdf = (payroll: Payroll) => {
    const payslipHtml = `
      <html>
        <head>
          <title>Payslip - ${getMonthName(payroll.month)} ${payroll.year}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #111827; }
            h1 { margin-bottom: 4px; }
            .meta { color: #6b7280; margin-bottom: 20px; }
            .section { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
            .row { display: flex; justify-content: space-between; margin: 6px 0; }
            .total { font-weight: 700; font-size: 18px; border-top: 1px solid #e5e7eb; padding-top: 8px; margin-top: 8px; }
          </style>
        </head>
        <body>
          <h1>Payslip</h1>
          <p class="meta">${getMonthName(payroll.month)} ${payroll.year}</p>
          <div class="section">
            <div class="row"><span>Employee</span><span>${payroll.user?.firstName || ''} ${payroll.user?.lastName || ''}</span></div>
            <div class="row"><span>Email</span><span>${payroll.user?.email || 'N/A'}</span></div>
            <div class="row"><span>Department</span><span>${payroll.user?.department?.name || 'No Department'}</span></div>
            <div class="row"><span>Position</span><span>${payroll.user?.position?.title || 'No Position'}</span></div>
          </div>
          <div class="section">
            <div class="row"><span>Base Salary</span><span>${formatCurrency(payroll.baseSalary)}</span></div>
            <div class="row"><span>Allowances</span><span>+${formatCurrency(payroll.allowances)}</span></div>
            <div class="row"><span>Deductions</span><span>-${formatCurrency(payroll.deductions)}</span></div>
            <div class="row total"><span>Net Salary</span><span>${formatCurrency(payroll.netSalary)}</span></div>
          </div>
        </body>
      </html>
    `

    const printWindow = window.open("", "_blank", "width=900,height=700")
    if (!printWindow) return

    printWindow.document.open()
    printWindow.document.write(payslipHtml)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  if (payrollsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <BrandSpinner />
          <p className="mt-2 text-muted-foreground">Loading your payroll data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Personal Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Total Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(personalStats.totalEarnings)}</div>
            <p className="text-xs text-muted-foreground">This year</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Payroll Records</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.totalRecords}</div>
            <p className="text-xs text-muted-foreground">Total records</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.pendingCount}</div>
            <p className="text-xs text-muted-foreground">Awaiting processing</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Paid</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{personalStats.paidCount}</div>
            <p className="text-xs text-muted-foreground">Completed payments</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">My Payroll</TabsTrigger>
          <TabsTrigger value="history">Payroll History</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>My Payroll Records</CardTitle>
              <CardDescription>View your personal payroll information and payslips</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search payroll records..."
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
                <Input
                  type="number"
                  placeholder="Year"
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="w-24"
                />
              </div>

              {/* Personal Payroll Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pay Period</TableHead>
                      <TableHead>Base Salary</TableHead>
                      <TableHead>Allowances</TableHead>
                      <TableHead>Deductions</TableHead>
                      <TableHead>Net Salary</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Pay Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayrolls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          No payroll records found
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
                                {payroll.user?.position?.title || 'No Position'}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{formatCurrency(payroll.baseSalary)}</TableCell>
                          <TableCell className="text-green-600">{formatCurrency(payroll.allowances)}</TableCell>
                          <TableCell className="text-red-600">{formatCurrency(payroll.deductions)}</TableCell>
                          <TableCell className="font-medium">{formatCurrency(payroll.netSalary)}</TableCell>
                          <TableCell>{getStatusBadge(payroll.status)}</TableCell>
                          <TableCell>
                            {payroll.payDate ? new Date(payroll.payDate).toLocaleDateString() : 'N/A'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                  <DialogHeader>
                                    <DialogTitle>Payslip - {getMonthName(payroll.month)} {payroll.year}</DialogTitle>
                                    <DialogDescription>Your salary details for this period</DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label className="text-sm font-medium">Employee Name</Label>
                                        <p className="text-sm text-muted-foreground">
                                          {payroll.user?.firstName} {payroll.user?.lastName}
                                        </p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Position</Label>
                                        <p className="text-sm text-muted-foreground">
                                          {payroll.user?.position?.title || 'No Position'}
                                        </p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Department</Label>
                                        <p className="text-sm text-muted-foreground">
                                          {payroll.user?.department?.name || 'No Department'}
                                        </p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Pay Period</Label>
                                        <p className="text-sm text-muted-foreground">
                                          {getMonthName(payroll.month)} {payroll.year}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="border rounded-lg p-4 space-y-3">
                                      <h4 className="font-medium">Salary Breakdown</h4>
                                      <div className="space-y-2">
                                        <div className="flex justify-between">
                                          <span>Base Salary</span>
                                          <span>{formatCurrency(payroll.baseSalary)}</span>
                                        </div>
                                        <div className="flex justify-between text-green-600">
                                          <span>Allowances</span>
                                          <span>+{formatCurrency(payroll.allowances)}</span>
                                        </div>
                                        <div className="flex justify-between text-red-600">
                                          <span>Deductions</span>
                                          <span>-{formatCurrency(payroll.deductions)}</span>
                                        </div>
                                        <div className="border-t pt-2 flex justify-between font-medium">
                                          <span>Net Salary</span>
                                          <span>{formatCurrency(payroll.netSalary)}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="border rounded-lg p-4 space-y-3">
                                      <h4 className="font-medium">Payment Information</h4>
                                      <div className="space-y-2">
                                        <div className="flex justify-between">
                                          <span>Status</span>
                                          <span>{getStatusBadge(payroll.status)}</span>
                                        </div>
                                        {payroll.payDate && (
                                          <div className="flex justify-between">
                                            <span>Pay Date</span>
                                            <span>{new Date(payroll.payDate).toLocaleDateString()}</span>
                                          </div>
                                        )}
                                        {payroll.processedAt && (
                                          <div className="flex justify-between">
                                            <span>Processed At</span>
                                            <span>{new Date(payroll.processedAt).toLocaleDateString()}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex justify-end space-x-2">
                                      <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(payroll)}>
                                        <Download className="h-4 w-4 mr-2" />
                                        Download PDF
                                      </Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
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
              <CardDescription>Your complete payroll records sorted by period</CardDescription>
            </CardHeader>
            <CardContent>
              {payrolls.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No payroll records found</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Period</TableHead>
                        <TableHead>Base Salary</TableHead>
                        <TableHead>Allowances</TableHead>
                        <TableHead>Deductions</TableHead>
                        <TableHead>Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Pay Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...payrolls].sort((a: Payroll, b: Payroll) => b.year - a.year || b.month - a.month).map((payroll: Payroll) => (
                        <TableRow key={payroll.id}>
                          <TableCell className="font-medium">{getMonthName(payroll.month)} {payroll.year}</TableCell>
                          <TableCell>{formatCurrency(payroll.baseSalary)}</TableCell>
                          <TableCell className="text-green-600">{formatCurrency(payroll.allowances)}</TableCell>
                          <TableCell className="text-red-600">{formatCurrency(payroll.deductions)}</TableCell>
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
    </div>
  )
}
