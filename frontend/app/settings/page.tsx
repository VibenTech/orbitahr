"use client"

import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { useDepartments, useManagers, useHolidays, usePositions, useAttendanceRules } from "@/lib/hooks/use-settings"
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
} from "lucide-react"

// Import the new components
import { DepartmentManagement } from "@/components/settings/department-management"
import { PositionManagement } from "@/components/settings/position-management"
import { HolidayManagement } from "@/components/settings/holiday-management"
import { AttendanceRulesManagement } from "@/components/settings/attendance-rules-management"

export default function SettingsPage() {
  const user = useUser()
  const [activeTab, setActiveTab] = useState("profile")
  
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
      <div className="hidden lg:flex lg:space-x-8">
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
                  loading={loading}
                />
              </TabsContent>
            )}

            {/* Holiday Management Tab */}
            {canManageSettings && (
              <TabsContent value="holidays" className="space-y-6">
                <HolidayManagement
                  holidays={holidays}
                  loading={loading}
                />
          </TabsContent>
        )}

        {/* Attendance Rules Tab */}
        {canManageSettings && (
          <TabsContent value="attendance-rules" className="space-y-6">
                <AttendanceRulesManagement
                  attendanceRules={attendanceRules || null}
                  loading={loading}
                  onRefresh={refetchAttendanceRules}
                />
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="lg:hidden">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="departments">Departments</TabsTrigger>
          </TabsList>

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
                loading={loading}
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
      </Tabs>
      </div>
    </div>
  )
}