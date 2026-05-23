"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useDepartments, useManagers, useHolidays, usePositions, useAttendanceRules } from "@/lib/hooks/use-settings"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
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
  ShieldCheck,
  Calendar,
  CalendarDays,
  Briefcase,
  DollarSign,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  X,
} from "lucide-react"

import { apiClient } from "@/lib/api"
import { useTheme } from "@/components/theme/theme-provider"
import { themes, type ThemeId } from "@/lib/themes"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"

// ── Components ──────────────────────────────────────────────────────────────

import { DepartmentManagement } from "@/components/settings/department-management"
import { PositionManagement } from "@/components/settings/position-management"
import { HolidayManagement } from "@/components/settings/holiday-management"
import { AttendanceRulesManagement } from "@/components/settings/attendance-rules-management"
import { LeaveSettings } from "@/components/settings/leave-settings"
import { RolesManagement } from "@/components/settings/roles-management"
import { ContractTemplates } from "@/components/settings/contract-templates"

export default function SettingsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState("profile")

  // Security form state
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [passwordLoading, setPasswordLoading] = useState(false)

  const [notifEmail, setNotifEmail] = useState(true)
  const [notifPush, setNotifPush] = useState(true)
  const [notifAttendance, setNotifAttendance] = useState(true)

  const { mode: currentMode, setMode } = useTheme()

  // Fetch data for management tabs
  const { data: departments = [], isLoading: deptsLoading } = useDepartments()
  const { data: managers = [], isLoading: managersLoading } = useManagers()
  const { data: holidays = [], isLoading: holidaysLoading } = useHolidays()
  const { data: positions = [], isLoading: positionsLoading } = usePositions()
  const { data: attendanceRules, isLoading: rulesLoading } = useAttendanceRules()

  useEffect(() => {
    const section = searchParams.get("section")
    if (section) {
      setActiveTab(section)
    }
  }, [searchParams])

  useEffect(() => {
    try {
      setNotifEmail(localStorage.getItem("notif_email") !== "false")
      setNotifPush(localStorage.getItem("notif_push") !== "false")
      setNotifAttendance(localStorage.getItem("notif_attendance") !== "false")
    } catch {}
  }, [])

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError("")
    
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match")
      return
    }

    setPasswordLoading(true)
    try {
      const res = await apiClient.changePassword(currentPassword, newPassword)
      if (res.success) {
        toast.success(t('profile.update_success'))
        setCurrentPassword("")
        setNewPassword("")
        setConfirmPassword("")
      } else {
        setPasswordError(res.message || t('profile.update_failed'))
      }
    } catch (err: any) {
      setPasswordError(err.message || t('common.unexpected_error'))
    } finally {
      setPasswordLoading(false)
    }
  }

  const toggleNotif = (key: string, val: boolean, setter: (v: boolean) => void) => {
    setter(val)
    localStorage.setItem(key, String(val))
    toast.success(t('profile.update_success'))
  }

  if (!user) return null

  const isAdmin = user.role === "ADMIN"
  const isHR = user.role === "HR"
  const canManageSystem = isAdmin || isHR

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t('settings.title')}</h1>
          <p className="text-muted-foreground mt-1">
            {t('settings.subtitle')}
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="h-auto p-1 bg-muted/50 rounded-xl inline-flex w-auto min-w-full sm:min-w-0">
            <TabsTrigger value="profile" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <User className="h-4 w-4" />
              {t('common.profile')}
            </TabsTrigger>
            <TabsTrigger value="security" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <Shield className="h-4 w-4" />
              {t('settings.security')}
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <Bell className="h-4 w-4" />
              {t('settings.notifications')}
            </TabsTrigger>
            <TabsTrigger value="appearance" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <Palette className="h-4 w-4" />
              {t('settings.appearance')}
            </TabsTrigger>
            {canManageSystem && (
              <>
                <TabsTrigger value="departments" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Building className="h-4 w-4" />
                  {t('settings.departments')}
                </TabsTrigger>
                <TabsTrigger value="positions" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Briefcase className="h-4 w-4" />
                  {t('settings.positions')}
                </TabsTrigger>
                <TabsTrigger value="holidays" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <CalendarDays className="h-4 w-4" />
                  {t('settings.holidays')}
                </TabsTrigger>
                <TabsTrigger value="attendance" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Clock className="h-4 w-4" />
                  {t('settings.attendance_rules')}
                </TabsTrigger>
                <TabsTrigger value="leaves" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Calendar className="h-4 w-4" />
                  {t('settings.leave_types')}
                </TabsTrigger>
                <TabsTrigger value="roles" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <ShieldCheck className="h-4 w-4" />
                  {t('settings.roles_permissions')}
                </TabsTrigger>
                <TabsTrigger value="contracts" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <FileText className="h-4 w-4" />
                  {t('settings.contract_templates')}
                </TabsTrigger>
              </>
            )}
          </TabsList>
        </div>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('common.profile_settings')}</CardTitle>
              <CardDescription>
                {t('profile.personal_info_desc')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
               <p className="text-sm text-muted-foreground">
                 {t('settings.profile_redirect_desc') || "To view and edit your detailed professional profile, visit your profile page."}
               </p>
               <Button asChild variant="outline">
                 <Link href="/profile">{t('common.view_all')}</Link>
               </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('settings.change_password')}</CardTitle>
              <CardDescription>
                {t('settings.password_desc') || "Update your password to keep your account secure."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                {passwordError && (
                  <div className="flex items-center gap-2 text-sm font-bold text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                    <AlertTriangle className="h-4 w-4" />
                    {passwordError}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="curr-pwd">{t('settings.current_password')}</Label>
                  <Input id="curr-pwd" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-pwd">{t('settings.new_password')}</Label>
                  <Input id="new-pwd" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="conf-pwd">{t('settings.confirm_password')}</Label>
                  <Input id="conf-pwd" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </div>
                <Button type="submit" disabled={passwordLoading}>
                  {passwordLoading ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Shield className="h-4 w-4 mr-2" />}
                  {t('settings.update_password')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('settings.notifications')}</CardTitle>
              <CardDescription>
                {t('settings.notifications_desc') || "Configure how and when you receive alerts."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>{t('settings.email_notifications')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.email_notifications_desc') || "Receive daily summaries and announcements via email."}</p>
                </div>
                <Switch checked={notifEmail} onCheckedChange={(v) => toggleNotif("notif_email", v, setNotifEmail)} />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>{t('settings.push_notifications')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.push_notifications_desc') || "Receive real-time alerts in your browser/mobile."}</p>
                </div>
                <Switch checked={notifPush} onCheckedChange={(v) => toggleNotif("notif_push", v, setNotifPush)} />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>{t('settings.attendance_alerts')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.attendance_alerts_desc') || "Reminders to clock-in and alerts for late attendance."}</p>
                </div>
                <Switch checked={notifAttendance} onCheckedChange={(v) => toggleNotif("notif_attendance", v, setNotifAttendance)} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Appearance Tab */}
        <TabsContent value="appearance" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('settings.system_theme')}</CardTitle>
              <CardDescription>{t('settings.theme_desc')}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Button 
                variant={currentMode === 'light' ? 'default' : 'outline'} 
                className="h-20 flex-col gap-2 rounded-xl"
                onClick={() => setMode('light')}
              >
                <div className="h-6 w-12 rounded border bg-white" />
                {t('settings.light')}
              </Button>
              <Button 
                variant={currentMode === 'dark' ? 'default' : 'outline'} 
                className="h-20 flex-col gap-2 rounded-xl"
                onClick={() => setMode('dark')}
              >
                <div className="h-6 w-12 rounded border bg-slate-950" />
                {t('settings.dark')}
              </Button>
              {/* Note: 'system' isn't explicitly supported by the custom setMode but usually maps to a default or based on OS. 
                  For now we'll stick to explicit light/dark or assume 'system' is 'light' default. */}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Management Tabs (Admin/HR Only) */}
        {canManageSystem && (
          <>
            <TabsContent value="departments">
              <DepartmentManagement 
                departments={departments} 
                managers={managers} 
                loading={deptsLoading || managersLoading} 
              />
            </TabsContent>
            <TabsContent value="positions">
              <PositionManagement 
                positions={positions} 
                departments={departments} 
                loading={positionsLoading} 
              />
            </TabsContent>
            <TabsContent value="holidays">
              <HolidayManagement 
                holidays={holidays} 
                loading={holidaysLoading} 
              />
            </TabsContent>
            <TabsContent value="attendance">
              <AttendanceRulesManagement 
                attendanceRules={attendanceRules || null} 
                loading={rulesLoading} 
              />
            </TabsContent>
            <TabsContent value="leaves">
              <LeaveSettings />
            </TabsContent>
            <TabsContent value="roles">
              <RolesManagement />
            </TabsContent>
            <TabsContent value="contracts">
              <ContractTemplates />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  )
}
