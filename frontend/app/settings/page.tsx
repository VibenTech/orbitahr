"use client"

import { useState, useEffect } from "react"
import { useUser, useUpdateUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
  Building,
  Clock,
  Users,
  Plus,
  Edit,
  Trash2,
  Save,
  RefreshCw,
  Settings,
  User,
  Bell,
  Palette,
  Shield,
  Calendar,
  CalendarDays,
} from "lucide-react"
import { apiClient, PublicHoliday } from "@/lib/api"
import { toast } from "sonner"

interface Department {
  id: string
  name: string
  description?: string
  managerId?: string
  isActive: boolean
  manager?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
  _count: {
    employees: number
  }
}

interface Manager {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  position?: string
}

interface AttendanceRules {
  id: string
  companyId: string
  standardCheckInTime: string
  standardCheckOutTime: string
  lateThreshold: string
  halfDayThreshold: string
  workingHoursPerDay: number
  breakDurationMinutes: number
  gracePeriodMinutes: number
  maxLateArrivalsPerMonth: number
  autoMarkAbsentAfterHours: number
  weekendWorking: boolean
  holidayWorking: boolean
  flexibleTimings: boolean
  remoteWorkAllowed: boolean
  overtimeThreshold: number
  overtimeMultiplier: number
}


export default function SettingsPage() {
  const user = useUser()
  const updateUser = useUpdateUser()
  const [activeTab, setActiveTab] = useState("profile")
  const [loading, setLoading] = useState(false)
  
  // Department management state
  const [departments, setDepartments] = useState<Department[]>([])
  const [managers, setManagers] = useState<Manager[]>([])
  const [showDepartmentModal, setShowDepartmentModal] = useState(false)
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null)
  const [newDepartment, setNewDepartment] = useState({
    name: "",
    description: "",
    managerId: "none"
  })

  // Attendance rules state
  const [attendanceRules, setAttendanceRules] = useState<AttendanceRules | null>(null)
  const [rulesLoading, setRulesLoading] = useState(false)

  // Public holidays state
  const [holidays, setHolidays] = useState<PublicHoliday[]>([])
  const [showHolidayModal, setShowHolidayModal] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<PublicHoliday | null>(null)
  const [newHoliday, setNewHoliday] = useState({
    name: "",
    date: "",
    description: "",
    isRecurring: false
  })


  // Load data on component mount
  useEffect(() => {
    if (user?.role === 'ADMIN' || user?.role === 'HR') {
      loadDepartments()
      loadManagers()
      loadAttendanceRules()
      loadHolidays()
    }
  }, [user])

  const loadDepartments = async () => {
    try {
      const response = await apiClient.getDepartments({ limit: 100 })
      if (response.success) {
        setDepartments(response.data || [])
      }
    } catch (error) {
      console.error('Error loading departments:', error)
      toast.error('Failed to load departments')
    }
  }

  const loadManagers = async () => {
    try {
      const response = await apiClient.getDepartmentManagers()
      if (response.success) {
        setManagers(response.data || [])
      }
    } catch (error) {
      console.error('Error loading managers:', error)
      toast.error('Failed to load managers')
    }
  }

  const loadAttendanceRules = async () => {
    try {
      setRulesLoading(true)
      const response = await apiClient.getAttendanceRules()
      if (response.success) {
        setAttendanceRules(response.data)
      }
    } catch (error) {
      console.error('Error loading attendance rules:', error)
      toast.error('Failed to load attendance rules')
    } finally {
      setRulesLoading(false)
    }
  }

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setLoading(true)
      const departmentData = {
        ...newDepartment,
        managerId: newDepartment.managerId === "none" ? undefined : newDepartment.managerId
      }
      const response = await apiClient.createDepartment(departmentData)
      
      if (response.success) {
        toast.success('Department created successfully!')
        setShowDepartmentModal(false)
        setNewDepartment({ name: "", description: "", managerId: "none" })
        await loadDepartments()
      } else {
        toast.error(response.message || 'Failed to create department')
      }
    } catch (error) {
      console.error('Error creating department:', error)
      toast.error('Failed to create department')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDepartment) return

    try {
      setLoading(true)
      const updates = {
        name: editingDepartment.name,
        description: editingDepartment.description,
        managerId: editingDepartment.managerId === "none" ? undefined : editingDepartment.managerId,
        isActive: editingDepartment.isActive
      }

      const response = await apiClient.updateDepartment(editingDepartment.id, updates)
      
      if (response.success) {
        toast.success('Department updated successfully!')
        setEditingDepartment(null)
        await loadDepartments()
      } else {
        toast.error(response.message || 'Failed to update department')
      }
    } catch (error) {
      console.error('Error updating department:', error)
      toast.error('Failed to update department')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteDepartment = async (departmentId: string) => {
    if (confirm('Are you sure you want to delete this department?')) {
      try {
        const response = await apiClient.deleteDepartment(departmentId)
        
        if (response.success) {
          toast.success('Department deleted successfully!')
          await loadDepartments()
        } else {
          toast.error(response.message || 'Failed to delete department')
        }
      } catch (error) {
        console.error('Error deleting department:', error)
        toast.error('Failed to delete department')
      }
    }
  }

  const handleUpdateAttendanceRules = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!attendanceRules) return

    try {
      setRulesLoading(true)
      const response = await apiClient.updateAttendanceRules(attendanceRules)
      
      if (response.success) {
        toast.success('Attendance rules updated successfully!')
        setAttendanceRules(response.data)
      } else {
        toast.error(response.message || 'Failed to update attendance rules')
      }
    } catch (error) {
      console.error('Error updating attendance rules:', error)
      toast.error('Failed to update attendance rules')
    } finally {
      setRulesLoading(false)
    }
  }

  const handleResetAttendanceRules = async () => {
    if (confirm('Are you sure you want to reset attendance rules to default?')) {
      try {
        setRulesLoading(true)
        const response = await apiClient.resetAttendanceRules()
        
        if (response.success) {
          toast.success('Attendance rules reset to default!')
          setAttendanceRules(response.data)
        } else {
          toast.error(response.message || 'Failed to reset attendance rules')
        }
      } catch (error) {
        console.error('Error resetting attendance rules:', error)
        toast.error('Failed to reset attendance rules')
      } finally {
        setRulesLoading(false)
      }
    }
  }

  const loadHolidays = async () => {
    try {
      const response = await apiClient.getHolidays({ limit: 100 })
      if (response.success) {
        setHolidays(response.data || [])
      }
    } catch (error) {
      console.error('Error loading holidays:', error)
      toast.error('Failed to load holidays')
    }
  }


  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setLoading(true)
      const response = await apiClient.createHoliday(newHoliday)
      
      if (response.success) {
        toast.success('Holiday created successfully!')
        setShowHolidayModal(false)
        setNewHoliday({ name: "", date: "", description: "", isRecurring: false })
        await loadHolidays()
      } else {
        toast.error(response.message || 'Failed to create holiday')
      }
    } catch (error) {
      console.error('Error creating holiday:', error)
      toast.error('Failed to create holiday')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateHoliday = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingHoliday) return

    try {
      setLoading(true)
      const updates = {
        name: editingHoliday.name,
        date: editingHoliday.date,
        description: editingHoliday.description,
        isRecurring: editingHoliday.isRecurring
      }

      const response = await apiClient.updateHoliday(editingHoliday.id, updates)
      
      if (response.success) {
        toast.success('Holiday updated successfully!')
        setEditingHoliday(null)
        await loadHolidays()
      } else {
        toast.error(response.message || 'Failed to update holiday')
      }
    } catch (error) {
      console.error('Error updating holiday:', error)
      toast.error('Failed to update holiday')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteHoliday = async (holidayId: string) => {
    if (confirm('Are you sure you want to delete this holiday?')) {
      try {
        const response = await apiClient.deleteHoliday(holidayId)
        
        if (response.success) {
          toast.success('Holiday deleted successfully!')
          await loadHolidays()
        } else {
          toast.error(response.message || 'Failed to delete holiday')
        }
      } catch (error) {
        console.error('Error deleting holiday:', error)
        toast.error('Failed to delete holiday')
      }
    }
  }


  const canManageSettings = user?.role === 'ADMIN' || user?.role === 'HR'

  if (!user) return null

  return (
    <div className="max-w-6xl mx-auto space-y-4 md:space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Manage your account settings and preferences</p>
        </div>
        <Badge variant="outline" className="capitalize">
          {user.role}
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* Desktop Tabs */}
        <div className="hidden lg:block">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Notifications
            </TabsTrigger>
            <TabsTrigger value="appearance" className="flex items-center gap-2">
              <Palette className="h-4 w-4" />
              Appearance
            </TabsTrigger>
            {canManageSettings && (
              <>
                <TabsTrigger value="departments" className="flex items-center gap-2">
                  <Building className="h-4 w-4" />
                  Departments
                </TabsTrigger>
                <TabsTrigger value="attendance-rules" className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Attendance Rules
                </TabsTrigger>
                <TabsTrigger value="holidays" className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4" />
                  Holidays
                </TabsTrigger>
              </>
            )}
          </TabsList>
        </div>

        {/* Mobile Dropdown */}
        <div className="lg:hidden">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue>
                <div className="flex items-center gap-2">
                  {activeTab === "profile" && <User className="h-4 w-4" />}
                  {activeTab === "notifications" && <Bell className="h-4 w-4" />}
                  {activeTab === "appearance" && <Palette className="h-4 w-4" />}
                  {activeTab === "departments" && <Building className="h-4 w-4" />}
                  {activeTab === "attendance-rules" && <Clock className="h-4 w-4" />}
                  {activeTab === "holidays" && <CalendarDays className="h-4 w-4" />}
                  <span className="capitalize">
                    {activeTab === "attendance-rules" ? "Attendance Rules" : 
                     activeTab === "calendar-days" ? "Holidays" : 
                     activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                  </span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="profile">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Profile
                </div>
              </SelectItem>
              <SelectItem value="notifications">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4" />
                  Notifications
                </div>
              </SelectItem>
              <SelectItem value="appearance">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4" />
                  Appearance
                </div>
              </SelectItem>
              {canManageSettings && (
                <>
                  <SelectItem value="departments">
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4" />
                      Departments
                    </div>
                  </SelectItem>
                  <SelectItem value="attendance-rules">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Attendance Rules
                    </div>
                  </SelectItem>
                  <SelectItem value="holidays">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" />
                      Holidays
                    </div>
                  </SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
        </div>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile Information</CardTitle>
              <CardDescription>Update your personal details</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  defaultValue={user.firstName}
                  onBlur={(e) => updateUser({ firstName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  defaultValue={user.lastName}
                  onBlur={(e) => updateUser({ lastName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  defaultValue={user.email}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  defaultValue={user.phone || ""}
                  onBlur={(e) => updateUser({ phone: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  defaultValue={user.address || ""}
                  onBlur={(e) => updateUser({ address: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Manage your notification settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Push Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive push notifications</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Attendance Reminders</Label>
                  <p className="text-sm text-muted-foreground">Get reminded about check-in/out</p>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Appearance Tab */}
        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Appearance Settings</CardTitle>
              <CardDescription>Customize the look and feel of your dashboard</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Theme</Label>
                <Select defaultValue="system">
                <SelectTrigger>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
              </div>
              <div>
                <Label>Language</Label>
                <Select defaultValue="en">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="es">Spanish</SelectItem>
                    <SelectItem value="fr">French</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Departments Tab */}
        {canManageSettings && (
          <TabsContent value="departments" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Building className="h-5 w-5" />
                      Department Management
                    </CardTitle>
                    <CardDescription>Manage company departments and their managers</CardDescription>
                  </div>
                  <Dialog open={showDepartmentModal} onOpenChange={setShowDepartmentModal}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Department
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Add New Department</DialogTitle>
                        <DialogDescription>Create a new department for your organization</DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleCreateDepartment} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="deptName">Department Name *</Label>
                    <Input
                            id="deptName"
                            value={newDepartment.name}
                            onChange={(e) => setNewDepartment(prev => ({ ...prev, name: e.target.value }))}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="deptDescription">Description</Label>
                          <Textarea
                            id="deptDescription"
                            value={newDepartment.description}
                            onChange={(e) => setNewDepartment(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                        <div className="space-y-2">
                          <Label htmlFor="deptManager">Manager</Label>
                          <Select
                            value={newDepartment.managerId}
                            onValueChange={(value) => setNewDepartment(prev => ({ ...prev, managerId: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select manager (optional)" />
                            </SelectTrigger>
                            <SelectContent>
                              {managers.map((manager) => (
                                <SelectItem key={manager.id} value={manager.id}>
                                  {manager.firstName} {manager.lastName} ({manager.role})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex justify-end space-x-2">
                          <Button type="button" variant="outline" onClick={() => setShowDepartmentModal(false)}>
                            Cancel
                          </Button>
                          <Button type="submit" disabled={loading}>
                            {loading ? 'Creating...' : 'Create Department'}
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Department</TableHead>
                      <TableHead>Manager</TableHead>
                      <TableHead>Employees</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {departments.map((dept) => (
                      <TableRow key={dept.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{dept.name}</p>
                            {dept.description && (
                              <p className="text-sm text-muted-foreground">{dept.description}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {dept.manager ? (
                  <div>
                              <p className="font-medium">{dept.manager.firstName} {dept.manager.lastName}</p>
                              <p className="text-sm text-muted-foreground">{dept.manager.email}</p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">No manager assigned</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {dept._count.employees} employees
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={dept.isActive ? "default" : "secondary"}>
                            {dept.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingDepartment(dept)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteDepartment(dept.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Edit Department Modal */}
            <Dialog open={!!editingDepartment} onOpenChange={() => setEditingDepartment(null)}>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Edit Department</DialogTitle>
                  <DialogDescription>Update department information</DialogDescription>
                </DialogHeader>
                {editingDepartment && (
                  <form onSubmit={handleUpdateDepartment} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="editDeptName">Department Name *</Label>
                    <Input
                        id="editDeptName"
                        value={editingDepartment.name}
                        onChange={(e) => setEditingDepartment(prev => prev ? { ...prev, name: e.target.value } : null)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="editDeptDescription">Description</Label>
                      <Textarea
                        id="editDeptDescription"
                        value={editingDepartment.description || ""}
                        onChange={(e) => setEditingDepartment(prev => prev ? { ...prev, description: e.target.value } : null)}
                    />
                  </div>
                    <div className="space-y-2">
                      <Label htmlFor="editDeptManager">Manager</Label>
                      <Select
                        value={editingDepartment.managerId || "none"}
                        onValueChange={(value) => setEditingDepartment(prev => prev ? { ...prev, managerId: value } : null)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select manager (optional)" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No manager</SelectItem>
                          {managers.map((manager) => (
                            <SelectItem key={manager.id} value={manager.id}>
                              {manager.firstName} {manager.lastName} ({manager.role})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={editingDepartment.isActive}
                        onCheckedChange={(checked) => setEditingDepartment(prev => prev ? { ...prev, isActive: checked } : null)}
                      />
                      <Label>Active</Label>
                    </div>
                    <div className="flex justify-end space-x-2">
                      <Button type="button" variant="outline" onClick={() => setEditingDepartment(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={loading}>
                        {loading ? 'Updating...' : 'Update Department'}
                      </Button>
                    </div>
                  </form>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>
        )}

        {/* Attendance Rules Tab */}
        {canManageSettings && (
          <TabsContent value="attendance-rules" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="h-5 w-5" />
                      Attendance Rules
                    </CardTitle>
                    <CardDescription>Configure attendance policies and time management rules</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleResetAttendanceRules} disabled={rulesLoading}>
                      <RefreshCw className={`mr-2 h-4 w-4 ${rulesLoading ? 'animate-spin' : ''}`} />
                      Reset to Default
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {attendanceRules ? (
                  <form onSubmit={handleUpdateAttendanceRules} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Basic Time Settings */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Basic Time Settings</h3>
                        <div className="space-y-2">
                          <Label htmlFor="standardCheckIn">Standard Check-in Time</Label>
                          <Input
                            id="standardCheckIn"
                            type="time"
                            value={attendanceRules.standardCheckInTime}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, standardCheckInTime: e.target.value } : null)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="standardCheckOut">Standard Check-out Time</Label>
                          <Input
                            id="standardCheckOut"
                            type="time"
                            value={attendanceRules.standardCheckOutTime}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, standardCheckOutTime: e.target.value } : null)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="workingHours">Working Hours per Day</Label>
                          <Input
                            id="workingHours"
                            type="number"
                            min="1"
                            max="24"
                            step="0.5"
                            value={attendanceRules.workingHoursPerDay}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, workingHoursPerDay: parseFloat(e.target.value) } : null)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="breakDuration">Break Duration (minutes)</Label>
                          <Input
                            id="breakDuration"
                            type="number"
                            min="0"
                            max="480"
                            value={attendanceRules.breakDurationMinutes}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, breakDurationMinutes: parseInt(e.target.value) } : null)}
                          />
                        </div>
                      </div>

                      {/* Late and Absence Rules */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Late and Absence Rules</h3>
                        <div className="space-y-2">
                          <Label htmlFor="lateThreshold">Late Threshold</Label>
                          <Input
                            id="lateThreshold"
                            type="time"
                            value={attendanceRules.lateThreshold}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, lateThreshold: e.target.value } : null)}
                          />
                          <p className="text-sm text-muted-foreground">After this time, check-in is marked as late</p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="halfDayThreshold">Half Day Threshold</Label>
                          <Input
                            id="halfDayThreshold"
                            type="time"
                            value={attendanceRules.halfDayThreshold}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, halfDayThreshold: e.target.value } : null)}
                          />
                          <p className="text-sm text-muted-foreground">After this time, check-in is marked as half day</p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="gracePeriod">Grace Period (minutes)</Label>
                          <Input
                            id="gracePeriod"
                            type="number"
                            min="0"
                            max="120"
                            value={attendanceRules.gracePeriodMinutes}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, gracePeriodMinutes: parseInt(e.target.value) } : null)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="autoMarkAbsent">Auto Mark Absent After (hours)</Label>
                          <Input
                            id="autoMarkAbsent"
                            type="number"
                            min="0"
                            max="24"
                            step="0.5"
                            value={attendanceRules.autoMarkAbsentAfterHours}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, autoMarkAbsentAfterHours: parseFloat(e.target.value) } : null)}
                          />
                        </div>
                      </div>

                      {/* Policy Settings */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Policy Settings</h3>
                        <div className="space-y-2">
                          <Label htmlFor="maxLateArrivals">Max Late Arrivals per Month</Label>
                          <Input
                            id="maxLateArrivals"
                            type="number"
                            min="0"
                            max="31"
                            value={attendanceRules.maxLateArrivalsPerMonth}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, maxLateArrivalsPerMonth: parseInt(e.target.value) } : null)}
                          />
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={attendanceRules.weekendWorking}
                            onCheckedChange={(checked) => setAttendanceRules(prev => prev ? { ...prev, weekendWorking: checked } : null)}
                          />
                          <Label>Weekend Working</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={attendanceRules.holidayWorking}
                            onCheckedChange={(checked) => setAttendanceRules(prev => prev ? { ...prev, holidayWorking: checked } : null)}
                          />
                          <Label>Holiday Working</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={attendanceRules.flexibleTimings}
                            onCheckedChange={(checked) => setAttendanceRules(prev => prev ? { ...prev, flexibleTimings: checked } : null)}
                          />
                          <Label>Flexible Timings</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={attendanceRules.remoteWorkAllowed}
                            onCheckedChange={(checked) => setAttendanceRules(prev => prev ? { ...prev, remoteWorkAllowed: checked } : null)}
                          />
                          <Label>Remote Work Allowed</Label>
                        </div>
                      </div>

                      {/* Overtime Settings */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Overtime Settings</h3>
                        <div className="space-y-2">
                          <Label htmlFor="overtimeThreshold">Overtime Threshold (hours)</Label>
                          <Input
                            id="overtimeThreshold"
                            type="number"
                            min="1"
                            max="24"
                            step="0.5"
                            value={attendanceRules.overtimeThreshold}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, overtimeThreshold: parseFloat(e.target.value) } : null)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="overtimeMultiplier">Overtime Multiplier</Label>
                    <Input
                            id="overtimeMultiplier"
                            type="number"
                            min="1"
                            max="3"
                            step="0.1"
                            value={attendanceRules.overtimeMultiplier}
                            onChange={(e) => setAttendanceRules(prev => prev ? { ...prev, overtimeMultiplier: parseFloat(e.target.value) } : null)}
                          />
                          <p className="text-sm text-muted-foreground">e.g., 1.5 for 1.5x pay</p>
                        </div>
                  </div>
                </div>

                    <div className="flex justify-end">
                      <Button type="submit" disabled={rulesLoading}>
                        <Save className="mr-2 h-4 w-4" />
                        {rulesLoading ? 'Saving...' : 'Save Rules'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4" />
                      <p className="text-muted-foreground">Loading attendance rules...</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Public Holidays Tab */}
        {canManageSettings && (
          <TabsContent value="holidays" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CalendarDays className="h-5 w-5" />
                      Public Holidays Management
                    </CardTitle>
                    <CardDescription>Manage company public holidays and recurring holidays</CardDescription>
                  </div>
                  <Dialog open={showHolidayModal} onOpenChange={setShowHolidayModal}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Holiday
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Add New Holiday</DialogTitle>
                        <DialogDescription>Create a new public holiday for your organization</DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleCreateHoliday} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="holidayName">Holiday Name *</Label>
                          <Input
                            id="holidayName"
                            value={newHoliday.name}
                            onChange={(e) => setNewHoliday(prev => ({ ...prev, name: e.target.value }))}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="holidayDate">Date *</Label>
                          <Input
                            id="holidayDate"
                            type="date"
                            value={newHoliday.date}
                            onChange={(e) => setNewHoliday(prev => ({ ...prev, date: e.target.value }))}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="holidayDescription">Description</Label>
                          <Textarea
                            id="holidayDescription"
                            value={newHoliday.description}
                            onChange={(e) => setNewHoliday(prev => ({ ...prev, description: e.target.value }))}
                          />
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={newHoliday.isRecurring}
                            onCheckedChange={(checked) => setNewHoliday(prev => ({ ...prev, isRecurring: checked }))}
                          />
                          <Label>Recurring Holiday</Label>
                        </div>
                        <div className="flex justify-end space-x-2">
                          <Button type="button" variant="outline" onClick={() => setShowHolidayModal(false)}>
                            Cancel
                          </Button>
                          <Button type="submit" disabled={loading}>
                            {loading ? 'Creating...' : 'Create Holiday'}
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Holiday Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {holidays.map((holiday) => (
                      <TableRow key={holiday.id}>
                        <TableCell>
                          <p className="font-medium">{holiday.name}</p>
                        </TableCell>
                        <TableCell>
                          {new Date(holiday.date).toLocaleDateString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-muted-foreground">{holiday.description || 'No description'}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={holiday.isRecurring ? "default" : "outline"}>
                            {holiday.isRecurring ? "Recurring" : "One-time"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingHoliday(holiday)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteHoliday(holiday.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Edit Holiday Modal */}
            <Dialog open={!!editingHoliday} onOpenChange={() => setEditingHoliday(null)}>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Edit Holiday</DialogTitle>
                  <DialogDescription>Update holiday information</DialogDescription>
                </DialogHeader>
                {editingHoliday && (
                  <form onSubmit={handleUpdateHoliday} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="editHolidayName">Holiday Name *</Label>
                      <Input
                        id="editHolidayName"
                        value={editingHoliday.name}
                        onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, name: e.target.value } : null)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="editHolidayDate">Date *</Label>
                      <Input
                        id="editHolidayDate"
                        type="date"
                        value={editingHoliday.date}
                        onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, date: e.target.value } : null)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="editHolidayDescription">Description</Label>
                      <Textarea
                        id="editHolidayDescription"
                        value={editingHoliday.description || ""}
                        onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, description: e.target.value } : null)}
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={editingHoliday.isRecurring}
                        onCheckedChange={(checked) => setEditingHoliday(prev => prev ? { ...prev, isRecurring: checked } : null)}
                      />
                      <Label>Recurring Holiday</Label>
                    </div>
                    <div className="flex justify-end space-x-2">
                      <Button type="button" variant="outline" onClick={() => setEditingHoliday(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={loading}>
                        {loading ? 'Updating...' : 'Update Holiday'}
                      </Button>
                    </div>
                  </form>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>
        )}

      </Tabs>
    </div>
  )
}