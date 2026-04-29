"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { useDepartments, useManagers, useHolidays, usePositions, useAttendanceRules } from "@/lib/hooks/use-settings"
// import { PayrollSettings } from "@/components/settings/payroll-settings"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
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
  Briefcase,
  DollarSign,
} from "lucide-react"

// Import the new components
import { DepartmentManagement } from "@/components/settings/department-management"
import { PositionManagement } from "@/components/settings/position-management"
import { HolidayManagement } from "@/components/settings/holiday-management"
import { AttendanceRulesManagement } from "@/components/settings/attendance-rules-management"
import { LeaveSettings } from "@/components/settings/leave-settings"

export default function SettingsPage() {
  const user = useUser()
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState("profile")

  useEffect(() => {
    const section = searchParams.get("section")
    if (section) {
      setActiveTab(section)
    }
  }, [searchParams])
  
  // React Query hooks for data fetching
  const { data: departments = [], isLoading: departmentsLoading, error: departmentsError } = useDepartments()
  const { data: managers = [], isLoading: managersLoading, error: managersError } = useManagers()
  const { data: holidays = [], isLoading: holidaysLoading, error: holidaysError } = useHolidays()
  const { data: positions = [], isLoading: positionsLoading, error: positionsError } = usePositions()
  const { data: attendanceRules, isLoading: attendanceRulesLoading, error: attendanceRulesError, refetch: refetchAttendanceRules } = useAttendanceRules()

  // Check if user can manage settings
  const canManageSettings = user?.role === 'ADMIN' || user?.role === 'HR'

  // Loading state for any data
  const loading = departmentsLoading || managersLoading || holidaysLoading || positionsLoading || attendanceRulesLoading

  // Get display name for selected tab
  const getTabDisplayName = (tab: string) => {
    const tabNames: Record<string, string> = {
      'profile': 'Profile',
      'departments': 'Departments',
      'positions': 'Positions',
      'holidays': 'Holidays',
      'attendance-rules': 'Attendance Rules',
      'leave-settings': 'Leave Settings'
    }
    return tabNames[tab] || 'Select a section'
  }

  return (
    <div className="space-y-6">
        <div>
        <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Manage your account settings and preferences</p>
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="outline" className="text-xs">
            {user?.role}
          </Badge>
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden xl:flex xl:space-x-8">
        <div className="w-72 flex-shrink-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="vertical-tabs">
            <TabsList className="flex flex-col h-auto w-full p-2 bg-muted/30 rounded-lg">
              <TabsTrigger
                value="profile"
                className="flex items-center gap-2 justify-start w-full"
                style={{
                  backgroundColor: activeTab === 'profile' ? '#10b981' : 'transparent',
                  color: activeTab === 'profile' ? 'white' : 'inherit',
                  boxShadow: activeTab === 'profile' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                  transform: activeTab === 'profile' ? 'translateX(4px)' : 'none'
                }}
              >
              <User className="h-4 w-4" />
              Profile
            </TabsTrigger>
              <TabsTrigger
                value="departments"
                className="flex items-center gap-2 justify-start w-full"
                style={{
                  backgroundColor: activeTab === 'departments' ? '#10b981' : 'transparent',
                  color: activeTab === 'departments' ? 'white' : 'inherit',
                  boxShadow: activeTab === 'departments' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                  transform: activeTab === 'departments' ? 'translateX(4px)' : 'none'
                }}
              >
                  <Building className="h-4 w-4" />
                  Departments
                </TabsTrigger>
              <TabsTrigger
                value="positions"
                className="flex items-center gap-2 justify-start w-full"
                style={{
                  backgroundColor: activeTab === 'positions' ? '#10b981' : 'transparent',
                  color: activeTab === 'positions' ? 'white' : 'inherit',
                  boxShadow: activeTab === 'positions' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                  transform: activeTab === 'positions' ? 'translateX(4px)' : 'none'
                }}
              >
                <Briefcase className="h-4 w-4" />
                Positions
                </TabsTrigger>
              <TabsTrigger
                value="holidays"
                className="flex items-center gap-2 justify-start w-full"
                style={{
                  backgroundColor: activeTab === 'holidays' ? '#10b981' : 'transparent',
                  color: activeTab === 'holidays' ? 'white' : 'inherit',
                  boxShadow: activeTab === 'holidays' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                  transform: activeTab === 'holidays' ? 'translateX(4px)' : 'none'
                }}
              >
                  <CalendarDays className="h-4 w-4" />
                  Holidays
                </TabsTrigger>
              <TabsTrigger
                value="attendance-rules"
                className="flex items-center gap-2 justify-start w-full"
                style={{
                  backgroundColor: activeTab === 'attendance-rules' ? '#10b981' : 'transparent',
                  color: activeTab === 'attendance-rules' ? 'white' : 'inherit',
                  boxShadow: activeTab === 'attendance-rules' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                  transform: activeTab === 'attendance-rules' ? 'translateX(4px)' : 'none'
                }}
              >
                      <Clock className="h-4 w-4" />
                      Attendance Rules
              </TabsTrigger>
              {canManageSettings && (
                <TabsTrigger
                  value="leave-settings"
                  className="flex items-center gap-2 justify-start w-full"
                  style={{
                    backgroundColor: activeTab === 'leave-settings' ? '#10b981' : 'transparent',
                    color: activeTab === 'leave-settings' ? 'white' : 'inherit',
                    boxShadow: activeTab === 'leave-settings' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                    transform: activeTab === 'leave-settings' ? 'translateX(4px)' : 'none'
                  }}
                >
                  <Settings className="h-4 w-4" />
                  Leave Settings
                </TabsTrigger>
              )}
              {/* Payroll Settings Tab - Hidden */}
              {/* {canManageSettings && (
                <TabsTrigger
                  value="payroll-settings"
                  className="flex items-center gap-2 justify-start w-full"
                  style={{
                    backgroundColor: activeTab === 'payroll-settings' ? '#10b981' : 'transparent',
                    color: activeTab === 'payroll-settings' ? 'white' : 'inherit',
                    boxShadow: activeTab === 'payroll-settings' ? '0 2px 4px rgba(16, 185, 129, 0.2)' : 'none',
                    transform: activeTab === 'payroll-settings' ? 'translateX(4px)' : 'none'
                  }}
                >
                  <DollarSign className="h-4 w-4" />
                  Payroll Settings
                </TabsTrigger>
              )} */}

             
            </TabsList>
          </Tabs>
        </div>

        <div className="flex-1 min-w-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
                  <CardTitle>Profile Settings</CardTitle>
                  <CardDescription>Manage your personal information and preferences</CardDescription>
            </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                      <Input id="firstName" value={user?.firstName || ""} disabled />
              </div>
                    <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                      <Input id="lastName" value={user?.lastName || ""} disabled />
              </div>
                    <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                      <Input id="email" value={user?.email || ""} disabled />
              </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Role</Label>
                      <Input id="role" value={user?.role || ""} disabled />
              </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
                  <CardDescription>Configure how you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                  <Label>Push Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive push notifications</p>
                </div>
                <Switch defaultChecked />
              </div>
              <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                  <Label>Attendance Reminders</Label>
                      <p className="text-sm text-muted-foreground">Get reminded about attendance</p>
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
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Dark Mode</Label>
                      <p className="text-sm text-muted-foreground">Switch between light and dark themes</p>
                    </div>
                    <Switch />
              </div>
                  <div className="space-y-2">
                    <Label>Theme Color</Label>
                    <Select defaultValue="emerald">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                        <SelectItem value="emerald">Emerald</SelectItem>
                        <SelectItem value="blue">Blue</SelectItem>
                        <SelectItem value="purple">Purple</SelectItem>
                        <SelectItem value="red">Red</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

            {/* Security Tab */}
            <TabsContent value="security" className="space-y-6">
            <Card>
              <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                  <CardDescription>Manage your account security and privacy</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <Input id="currentPassword" type="password" />
                  </div>
                        <div className="space-y-2">
                    <Label htmlFor="newPassword">New Password</Label>
                    <Input id="newPassword" type="password" />
                        </div>
                        <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input id="confirmPassword" type="password" />
                  </div>
                  <Button>Update Password</Button>
              </CardContent>
            </Card>
            </TabsContent>

            {/* Department Management Tab */}
            {canManageSettings && (
              <TabsContent value="departments" className="space-y-6">
                <DepartmentManagement
                  departments={departments}
                  managers={managers}
                  loading={loading}
                />
              </TabsContent>
            )}

            {/* Position Management Tab */}
            {canManageSettings && (
              <TabsContent value="positions" className="space-y-6">
                <PositionManagement
                  positions={positions}
                  departments={departments}
                  loading={positionsLoading}
                />
              </TabsContent>
            )}

            {/* Holiday Management Tab */}
            {canManageSettings && (
              <TabsContent value="holidays" className="space-y-6">
                <HolidayManagement
                  holidays={holidays}
                  loading={holidaysLoading}
                />
              </TabsContent>
            )}

        {/* Attendance Rules Tab */}
        {canManageSettings && (
          <TabsContent value="attendance-rules" className="space-y-6">
                <AttendanceRulesManagement
                  attendanceRules={attendanceRules || null}
                  loading={attendanceRulesLoading}
                />
              </TabsContent>
            )}

        {/* Leave Settings Tab */}
        {canManageSettings && (
          <TabsContent value="leave-settings" className="space-y-6">
            <LeaveSettings />
          </TabsContent>
        )}

        {/* Payroll Settings Tab - Hidden */}
        {/* {canManageSettings && (
          <TabsContent value="payroll-settings" className="space-y-6">
            <PayrollSettings />
          </TabsContent>
        )} */}
          </Tabs>
        </div>
      </div>

      {/* Mobile and Tablet Layout (up to 1023px) */}
      <div className="xl:hidden">
        <div className="space-y-4">
          {/* Tab Selector Dropdown */}
          <div className="w-full">
            <Select value={activeTab} onValueChange={setActiveTab}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a section">
                  <div className="flex items-center gap-2">
                    {activeTab === 'profile' && <User className="h-4 w-4" />}
                    {activeTab === 'departments' && <Building className="h-4 w-4" />}
                    {activeTab === 'positions' && <Briefcase className="h-4 w-4" />}
                    {activeTab === 'holidays' && <CalendarDays className="h-4 w-4" />}
                    {activeTab === 'attendance-rules' && <Clock className="h-4 w-4" />}
                    {activeTab === 'leave-settings' && <Settings className="h-4 w-4" />}
                    {getTabDisplayName(activeTab)}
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
                {canManageSettings && (
                  <>
                    <SelectItem value="departments">
                      <div className="flex items-center gap-2">
                        <Building className="h-4 w-4" />
                        Departments
                      </div>
                    </SelectItem>
                    <SelectItem value="positions">
                      <div className="flex items-center gap-2">
                        <Briefcase className="h-4 w-4" />
                        Positions
                      </div>
                    </SelectItem>
                    <SelectItem value="holidays">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4" />
                        Holidays
                      </div>
                    </SelectItem>
                    <SelectItem value="attendance-rules">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Attendance Rules
                      </div>
                    </SelectItem>
                    <SelectItem value="leave-settings">
                      <div className="flex items-center gap-2">
                        <Settings className="h-4 w-4" />
                        Leave Settings
                      </div>
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Tab Content */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>

          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Profile Settings</CardTitle>
                <CardDescription>Manage your personal information and preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                      <div className="space-y-4">
                        <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input id="firstName" value={user?.firstName || ""} disabled />
                        </div>
                        <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input id="lastName" value={user?.lastName || ""} disabled />
                        </div>
                        <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" value={user?.email || ""} disabled />
                        </div>
                        <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Input id="role" value={user?.role || ""} disabled />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="departments" className="space-y-6">
            {canManageSettings ? (
              <DepartmentManagement
                departments={departments}
                managers={managers}
                loading={departmentsLoading}
              />
            ) : (
            <Card>
                <CardContent className="p-6">
                  <div className="text-center">
                    <p className="text-muted-foreground">You don't have permission to manage departments.</p>
                  </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          <TabsContent value="positions" className="space-y-6">
            {canManageSettings ? (
              <PositionManagement
                positions={positions}
                departments={departments}
                loading={positionsLoading}
              />
            ) : (
            <Card>
                <CardContent className="p-6">
                  <div className="text-center">
                    <p className="text-muted-foreground">You don't have permission to manage positions.</p>
                  </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          <TabsContent value="holidays" className="space-y-6">
            {canManageSettings ? (
              <HolidayManagement
                holidays={holidays}
                loading={holidaysLoading}
              />
            ) : (
            <Card>
                <CardContent className="p-6">
                  <div className="text-center">
                    <p className="text-muted-foreground">You don't have permission to manage holidays.</p>
                  </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          <TabsContent value="attendance-rules" className="space-y-6">
            {canManageSettings ? (
              <AttendanceRulesManagement
                attendanceRules={attendanceRules || null}
                loading={attendanceRulesLoading}
              />
            ) : (
            <Card>
                <CardContent className="p-6">
                  <div className="text-center">
                    <p className="text-muted-foreground">You don't have permission to manage attendance rules.</p>
                  </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>

          <TabsContent value="leave-settings" className="space-y-6">
            {canManageSettings ? (
              <LeaveSettings />
            ) : (
            <Card>
                <CardContent className="p-6">
                  <div className="text-center">
                    <p className="text-muted-foreground">You don't have permission to manage leave settings.</p>
                  </div>
              </CardContent>
            </Card>
            )}
          </TabsContent>
      </Tabs>
      </div>
      </div>
    </div>
  )
}
