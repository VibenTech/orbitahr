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
import { usePayrolls } from "@/lib/hooks/use-payroll"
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

export function ManagerPayrollPanel() {
  const user = useUser()
  const [activeTab, setActiveTab] = useState("current")
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterMonth, setFilterMonth] = useState("all")
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString())

  // Fetch team payrolls (only team members under this manager)
  const { data: payrollsData, isLoading: payrollsLoading } = usePayrolls({
    managerId: user?.id, // Only show team members
    status: filterStatus === "all" ? undefined : filterStatus,
    month: filterMonth && filterMonth !== "all" ? parseInt(filterMonth) : undefined,
    year: parseInt(filterYear),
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

  // Calculate team stats
  const teamStats = {
    totalPayroll: filteredPayrolls.reduce((sum: number, payroll: Payroll) => sum + payroll.netSalary, 0),
    teamSize: new Set(filteredPayrolls.map((p: Payroll) => p.userId)).size,
    pendingCount: filteredPayrolls.filter((p: Payroll) => p.status === 'PENDING').length,
    paidCount: filteredPayrolls.filter((p: Payroll) => p.status === 'PAID').length,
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

  if (payrollsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading team payroll data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Team Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Team Payroll</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(teamStats.totalPayroll)}</div>
            <p className="text-xs text-muted-foreground">Current period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Team Size</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.teamSize}</div>
            <p className="text-xs text-muted-foreground">Team members</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Pending</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.pendingCount}</div>
            <p className="text-xs text-muted-foreground">Awaiting processing</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium truncate">Paid</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamStats.paidCount}</div>
            <p className="text-xs text-muted-foreground">Completed payments</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="current">Team Payroll</TabsTrigger>
          <TabsTrigger value="history">Payroll History</TabsTrigger>
        </TabsList>

        <TabsContent value="current" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Team Payroll Overview</CardTitle>
              <CardDescription>View payroll information for your team members</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search team members..."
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

              {/* Team Payroll Table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Team Member</TableHead>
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
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No payroll records found for your team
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
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                  <DialogHeader>
                                    <DialogTitle>Payslip - {payroll.user?.firstName} {payroll.user?.lastName}</DialogTitle>
                                    <DialogDescription>{getMonthName(payroll.month)} {payroll.year} Salary Details</DialogDescription>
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

                                    <div className="flex justify-end space-x-2">
                                      <Button variant="outline" size="sm">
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
              <CardTitle>Team Payroll History</CardTitle>
              <CardDescription>View past payroll records for your team</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                Team payroll history will be displayed here
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
