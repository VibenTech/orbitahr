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
  Plus,
  Search,
  Filter,
  FileText,
  CreditCard,
  AlertCircle,
  Edit,
  Trash2,
} from "lucide-react"

// Mock data for payroll
const payrollStats = {
  totalPayroll: 245000,
  employeeCount: 45,
  avgSalary: 5444,
  pendingPayments: 12,
}

const employees = [
  {
    id: 1,
    name: "John Smith",
    position: "Software Engineer",
    department: "Engineering",
    baseSalary: 8000,
    allowances: 1200,
    deductions: 800,
    netSalary: 8400,
    status: "processed",
    payDate: "2024-01-31",
  },
  {
    id: 2,
    name: "Sarah Johnson",
    position: "Product Manager",
    department: "Product",
    baseSalary: 9500,
    allowances: 1500,
    deductions: 950,
    netSalary: 10050,
    status: "pending",
    payDate: "2024-01-31",
  },
  {
    id: 3,
    name: "Mike Chen",
    position: "Designer",
    department: "Design",
    baseSalary: 7000,
    allowances: 800,
    deductions: 700,
    netSalary: 7100,
    status: "processed",
    payDate: "2024-01-31",
  },
  {
    id: 4,
    name: "Emily Davis",
    position: "HR Manager",
    department: "Human Resources",
    baseSalary: 7500,
    allowances: 1000,
    deductions: 750,
    netSalary: 7750,
    status: "processed",
    payDate: "2024-01-31",
  },
]

const payrollHistory = [
  { month: "January 2024", totalAmount: 245000, employeeCount: 45, status: "completed" },
  { month: "December 2023", totalAmount: 238000, employeeCount: 44, status: "completed" },
  { month: "November 2023", totalAmount: 242000, employeeCount: 45, status: "completed" },
  { month: "October 2023", totalAmount: 235000, employeeCount: 43, status: "completed" },
]

export default function PayrollPage() {
  const [activeTab, setActiveTab] = useState("current")
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false)
  const [showEditSalaryModal, setShowEditSalaryModal] = useState(false)
  const [showProcessPayrollModal, setShowProcessPayrollModal] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [newEmployee, setNewEmployee] = useState({
    name: "",
    position: "",
    department: "",
    baseSalary: "",
    allowances: "",
    deductions: "",
    payDate: "2024-01-31",
  })
  const [payrollSettings, setPayrollSettings] = useState({
    payrollCycle: "monthly",
    defaultPayDate: "2024-01-31",
    currency: "usd",
    incomeTax: "15",
    socialSecurity: "6.2",
    medicare: "1.45",
  })

  const filteredEmployees = employees.filter((employee) => {
    const matchesSearch =
      employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      employee.position.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = filterStatus === "all" || employee.status === filterStatus
    return matchesSearch && matchesStatus
  })

  const handleAddEmployee = (e) => {
    e.preventDefault()
    const netSalary =
      Number.parseInt(newEmployee.baseSalary) +
      Number.parseInt(newEmployee.allowances || 0) -
      Number.parseInt(newEmployee.deductions || 0)
    console.log("Adding employee to payroll:", { ...newEmployee, netSalary })
    setShowAddEmployeeModal(false)
    setNewEmployee({
      name: "",
      position: "",
      department: "",
      baseSalary: "",
      allowances: "",
      deductions: "",
      payDate: "2024-01-31",
    })
  }

  const handleEditSalary = (employee) => {
    setEditingEmployee({ ...employee })
    setShowEditSalaryModal(true)
  }

  const handleUpdateSalary = (e) => {
    e.preventDefault()
    const netSalary = editingEmployee.baseSalary + editingEmployee.allowances - editingEmployee.deductions
    console.log("Updating employee salary:", { ...editingEmployee, netSalary })
    setShowEditSalaryModal(false)
    setEditingEmployee(null)
  }

  const handleProcessPayroll = (e) => {
    e.preventDefault()
    console.log("Processing payroll for all employees")
    setShowProcessPayrollModal(false)
  }

  const handleSaveSettings = (e) => {
    e.preventDefault()
    console.log("Saving payroll settings:", payrollSettings)
  }

  const calculateNetSalary = (base, allowances, deductions) => {
    return Number.parseInt(base || 0) + Number.parseInt(allowances || 0) - Number.parseInt(deductions || 0)
  }

  const getTabDisplayText = (tabValue) => {
    switch (tabValue) {
      case "current":
        return "Current Payroll"
      case "history":
        return "Payroll History"
      case "settings":
        return "Payroll Settings"
      default:
        return "Select tab"
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <div className="flex flex-col space-y-4 lg:flex-row lg:items-center lg:justify-between lg:space-y-0 mb-8">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight">Payroll Management</h1>
            <p className="text-muted-foreground break-words">Manage employee salaries, allowances, and payroll processing</p>
          </div>
          <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:space-y-0 sm:space-x-2">
            <Badge variant="secondary" className="px-3 py-1 w-fit">
              <Calendar className="h-4 w-4 mr-1" />
              January 2024
            </Badge>
            <div className="flex flex-wrap gap-2">
              <Dialog open={showAddEmployeeModal} onOpenChange={setShowAddEmployeeModal}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="flex-1 sm:flex-none">
                    <Plus className="h-4 w-4 mr-2" />
                    <span className="hidden sm:inline">Add Employee</span>
                    <span className="sm:hidden">Add</span>
                  </Button>
                </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add Employee to Payroll</DialogTitle>
                  <DialogDescription>Add a new employee to the payroll system</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAddEmployee} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Employee Name</Label>
                      <Input
                        value={newEmployee.name}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="Full name"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="position">Position</Label>
                      <Input
                        value={newEmployee.position}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, position: e.target.value }))}
                        placeholder="Job title"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="department">Department</Label>
                      <Select
                        value={newEmployee.department}
                        onValueChange={(value) => setNewEmployee((prev) => ({ ...prev, department: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Engineering">Engineering</SelectItem>
                          <SelectItem value="Product">Product</SelectItem>
                          <SelectItem value="Design">Design</SelectItem>
                          <SelectItem value="Human Resources">Human Resources</SelectItem>
                          <SelectItem value="Sales">Sales</SelectItem>
                          <SelectItem value="Marketing">Marketing</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="payDate">Pay Date</Label>
                      <Input
                        type="date"
                        value={newEmployee.payDate}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, payDate: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="baseSalary">Base Salary ($)</Label>
                      <Input
                        type="number"
                        value={newEmployee.baseSalary}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, baseSalary: e.target.value }))}
                        placeholder="0"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="allowances">Allowances ($)</Label>
                      <Input
                        type="number"
                        value={newEmployee.allowances}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, allowances: e.target.value }))}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="deductions">Deductions ($)</Label>
                      <Input
                        type="number"
                        value={newEmployee.deductions}
                        onChange={(e) => setNewEmployee((prev) => ({ ...prev, deductions: e.target.value }))}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  {(newEmployee.baseSalary || newEmployee.allowances || newEmployee.deductions) && (
                    <div className="bg-muted/50 p-3 rounded-lg">
                      <p className="text-sm font-medium">
                        Net Salary: $
                        {calculateNetSalary(
                          newEmployee.baseSalary,
                          newEmployee.allowances,
                          newEmployee.deductions,
                        ).toLocaleString()}
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowAddEmployeeModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">Add Employee</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

              <Button variant="ghost" size="sm" className="flex-1 sm:flex-none">
                <Download className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Export</span>
                <span className="sm:hidden">Export</span>
              </Button>

              <Dialog open={showProcessPayrollModal} onOpenChange={setShowProcessPayrollModal}>
                <DialogTrigger asChild>
                  <Button size="sm" className="flex-1 sm:flex-none">
                    <Plus className="h-4 w-4 mr-2" />
                    <span className="hidden sm:inline">Process Payroll</span>
                    <span className="sm:hidden">Process</span>
                  </Button>
                </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Process Payroll</DialogTitle>
                  <DialogDescription>Process payroll for all employees for the current period</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleProcessPayroll} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Payroll Period</Label>
                    <Select defaultValue="january-2024">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="january-2024">January 2024</SelectItem>
                        <SelectItem value="february-2024">February 2024</SelectItem>
                        <SelectItem value="march-2024">March 2024</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                    <h4 className="font-medium">Processing Summary</h4>
                    <div className="text-sm space-y-1">
                      <p>Total Employees: {employees.length}</p>
                      <p>Pending Payments: {employees.filter((e) => e.status === "pending").length}</p>
                      <p>Total Amount: ${employees.reduce((sum, emp) => sum + emp.netSalary, 0).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowProcessPayrollModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">Process All Payments</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium truncate">Total Payroll</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${payrollStats.totalPayroll.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">+12% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium truncate">Employees</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{payrollStats.employeeCount}</div>
              <p className="text-xs text-muted-foreground">Active employees</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium truncate">Average Salary</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${payrollStats.avgSalary.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">Per employee</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium truncate">Pending Payments</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{payrollStats.pendingPayments}</div>
              <p className="text-xs text-muted-foreground">Require processing</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          {/* Desktop Tabs */}
          <TabsList className="hidden sm:flex">
            <TabsTrigger value="current">Current Payroll</TabsTrigger>
            <TabsTrigger value="history">Payroll History</TabsTrigger>
            <TabsTrigger value="settings">Payroll Settings</TabsTrigger>
          </TabsList>

          {/* Mobile Dropdown */}
          <div className="sm:hidden">
            <Select value={activeTab} onValueChange={setActiveTab}>
              <SelectTrigger className="w-full">
                <SelectValue>{getTabDisplayText(activeTab)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current">Current Payroll</SelectItem>
                <SelectItem value="history">Payroll History</SelectItem>
                <SelectItem value="settings">Payroll Settings</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <TabsContent value="current" className="space-y-6">
            {/* Search and Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Employee Payroll - January 2024</CardTitle>
                <CardDescription>Manage individual employee salaries and deductions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-4 mb-6">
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
                      <SelectItem value="processed">Processed</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Employee Payroll Table */}
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Base Salary</TableHead>
                        <TableHead>Allowances</TableHead>
                        <TableHead>Deductions</TableHead>
                        <TableHead>Net Salary</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEmployees.map((employee) => (
                        <TableRow key={employee.id}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{employee.name}</div>
                              <div className="text-sm text-muted-foreground">{employee.position}</div>
                            </div>
                          </TableCell>
                          <TableCell>{employee.department}</TableCell>
                          <TableCell>${employee.baseSalary.toLocaleString()}</TableCell>
                          <TableCell className="text-accent">${employee.allowances.toLocaleString()}</TableCell>
                          <TableCell className="text-destructive">${employee.deductions.toLocaleString()}</TableCell>
                          <TableCell className="font-medium">${employee.netSalary.toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge variant={employee.status === "processed" ? "default" : "secondary"}>
                              {employee.status}
                            </Badge>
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
                                    <DialogTitle>Payslip - {employee.name}</DialogTitle>
                                    <DialogDescription>January 2024 Salary Details</DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label className="text-sm font-medium">Employee Name</Label>
                                        <p className="text-sm text-muted-foreground">{employee.name}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Position</Label>
                                        <p className="text-sm text-muted-foreground">{employee.position}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Department</Label>
                                        <p className="text-sm text-muted-foreground">{employee.department}</p>
                                      </div>
                                      <div>
                                        <Label className="text-sm font-medium">Pay Date</Label>
                                        <p className="text-sm text-muted-foreground">{employee.payDate}</p>
                                      </div>
                                    </div>

                                    <div className="border rounded-lg p-4 space-y-3">
                                      <h4 className="font-medium">Salary Breakdown</h4>
                                      <div className="space-y-2">
                                        <div className="flex justify-between">
                                          <span>Base Salary</span>
                                          <span>${employee.baseSalary.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-accent">
                                          <span>Allowances</span>
                                          <span>+${employee.allowances.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-destructive">
                                          <span>Deductions</span>
                                          <span>-${employee.deductions.toLocaleString()}</span>
                                        </div>
                                        <div className="border-t pt-2 flex justify-between font-medium">
                                          <span>Net Salary</span>
                                          <span>${employee.netSalary.toLocaleString()}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex justify-end space-x-2">
                                      <Button variant="outline" size="sm">
                                        <Download className="h-4 w-4 mr-2" />
                                        Download PDF
                                      </Button>
                                      <Button size="sm">
                                        <CreditCard className="h-4 w-4 mr-2" />
                                        Process Payment
                                      </Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                              <Button variant="ghost" size="sm" onClick={() => handleEditSalary(employee)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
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
                <CardDescription>View past payroll processing records</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {payrollHistory.map((record, index) => (
                    <div key={index} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex items-center space-x-4 min-w-0 flex-1">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <FileText className="h-5 w-5 text-primary" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm sm:text-base">{record.month}</div>
                          <div className="text-xs sm:text-sm text-muted-foreground break-words">
                            {record.employeeCount} employees • ${record.totalAmount.toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end space-x-3 mt-3 sm:mt-0">
                        <Badge variant="default" className="text-xs sm:text-sm">
                          {record.status}
                        </Badge>
                        <Button variant="ghost" size="sm" className="h-8 px-3">
                          <Eye className="h-4 w-4 sm:mr-2" />
                          <span className="hidden sm:inline">View Details</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <form onSubmit={handleSaveSettings}>
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Payroll Configuration</CardTitle>
                    <CardDescription>Configure payroll processing settings</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="payroll-cycle">Payroll Cycle</Label>
                      <Select
                        value={payrollSettings.payrollCycle}
                        onValueChange={(value) => setPayrollSettings((prev) => ({ ...prev, payrollCycle: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="bi-weekly">Bi-weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pay-date">Default Pay Date</Label>
                      <Input
                        type="date"
                        value={payrollSettings.defaultPayDate}
                        onChange={(e) => setPayrollSettings((prev) => ({ ...prev, defaultPayDate: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="currency">Currency</Label>
                      <Select
                        value={payrollSettings.currency}
                        onValueChange={(value) => setPayrollSettings((prev) => ({ ...prev, currency: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="usd">USD ($)</SelectItem>
                          <SelectItem value="eur">EUR (€)</SelectItem>
                          <SelectItem value="gbp">GBP (£)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Tax Settings</CardTitle>
                    <CardDescription>Configure tax deduction rates</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="income-tax">Income Tax Rate (%)</Label>
                      <Input
                        type="number"
                        value={payrollSettings.incomeTax}
                        onChange={(e) => setPayrollSettings((prev) => ({ ...prev, incomeTax: e.target.value }))}
                        min="0"
                        max="50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="social-security">Social Security (%)</Label>
                      <Input
                        type="number"
                        value={payrollSettings.socialSecurity}
                        onChange={(e) => setPayrollSettings((prev) => ({ ...prev, socialSecurity: e.target.value }))}
                        min="0"
                        max="20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="medicare">Medicare (%)</Label>
                      <Input
                        type="number"
                        value={payrollSettings.medicare}
                        onChange={(e) => setPayrollSettings((prev) => ({ ...prev, medicare: e.target.value }))}
                        min="0"
                        max="10"
                      />
                    </div>
                    <Button type="submit" className="w-full">
                      Save Tax Settings
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </form>
          </TabsContent>
        </Tabs>

        <Dialog open={showEditSalaryModal} onOpenChange={setShowEditSalaryModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Salary Details</DialogTitle>
              <DialogDescription>Update employee salary, allowances, and deductions</DialogDescription>
            </DialogHeader>
            {editingEmployee && (
              <form onSubmit={handleUpdateSalary} className="space-y-4">
                <div className="space-y-2">
                  <Label>Employee</Label>
                  <div className="p-2 bg-muted rounded-md">
                    {editingEmployee.name} - {editingEmployee.position}
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="editBaseSalary">Base Salary ($)</Label>
                    <Input
                      type="number"
                      value={editingEmployee.baseSalary}
                      onChange={(e) =>
                        setEditingEmployee((prev) => ({ ...prev, baseSalary: Number.parseInt(e.target.value) }))
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editAllowances">Allowances ($)</Label>
                    <Input
                      type="number"
                      value={editingEmployee.allowances}
                      onChange={(e) =>
                        setEditingEmployee((prev) => ({ ...prev, allowances: Number.parseInt(e.target.value) }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editDeductions">Deductions ($)</Label>
                    <Input
                      type="number"
                      value={editingEmployee.deductions}
                      onChange={(e) =>
                        setEditingEmployee((prev) => ({ ...prev, deductions: Number.parseInt(e.target.value) }))
                      }
                    />
                  </div>
                </div>

                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-sm font-medium">
                    Net Salary: $
                    {(
                      editingEmployee.baseSalary +
                      editingEmployee.allowances -
                      editingEmployee.deductions
                    ).toLocaleString()}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="editPayDate">Pay Date</Label>
                  <Input
                    type="date"
                    value={editingEmployee.payDate}
                    onChange={(e) => setEditingEmployee((prev) => ({ ...prev, payDate: e.target.value }))}
                    required
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowEditSalaryModal(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Update Salary</Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
