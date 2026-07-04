"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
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
  Coins,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  X,
  Monitor,
  Moon,
  Sun,
  Check,
  Eye,
  EyeOff,
  FolderOpen,
} from "lucide-react"

import { apiClient } from "@/lib/api"
import { useTheme } from "@/components/theme/theme-provider"
import { themes } from "@/lib/themes"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"
import { ClientOnly } from "@/components/client-only"

// ── Components ──────────────────────────────────────────────────────────────

import { DepartmentManagement } from "@/components/settings/department-management"
import { PositionManagement } from "@/components/settings/position-management"
import { HolidayManagement } from "@/components/settings/holiday-management"
import { AttendanceRulesManagement } from "@/components/settings/attendance-rules-management"
import { LeaveSettings } from "@/components/settings/leave-settings"
import { RolesManagement } from "@/components/settings/roles-management"
import { ContractTemplates } from "@/components/settings/contract-templates"
import { CurrencyManagement } from "@/components/settings/currency-management"
import { GroupsManagement } from "@/components/settings/groups-management"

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
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [notifEmail, setNotifEmail] = useState(true)
  const [notifPush, setNotifPush] = useState(true)
  const [notifAttendance, setNotifAttendance] = useState(true)

  const { mode: currentMode, setMode, theme: currentTheme, setTheme } = useTheme()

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
      setPasswordError(t('validation.passwords_mismatch') || "New passwords do not match")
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
        setShowCurrentPassword(false)
        setShowNewPassword(false)
        setShowConfirmPassword(false)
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

  const hasPermission = useHasPermission()
  const canManageSystem = hasPermission("settings:view")

  /** Theme mode button styling helper */
  const themeModeButtonClass = (selected: boolean) =>
    cn(
      "h-24 w-full flex flex-col gap-0 rounded-2xl border-2 transition-all overflow-hidden p-0 group outline-none cursor-pointer relative",
      selected 
        ? "border-primary bg-primary/10 shadow-[0_0_0_1px_rgba(var(--primary),0.1)]" 
        : "border-muted hover:border-muted-foreground/20 bg-background hover:bg-muted/50"
    )

  /** Vertical tab trigger styling */
  const settingsTabTriggerClass = cn(
    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 justify-start w-full text-left outline-none",
    "data-[state=active]:bg-primary",
    "data-[state=active]:text-primary-foreground",
    "data-[state=active]:shadow-sm data-[state=active]:font-bold",
    "hover:bg-primary/5 data-[state=inactive]:text-muted-foreground",
  )

  return (
    <ClientOnly>
      <div className="space-y-6 pt-2 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              {t('settings.title')}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {t('settings.subtitle')}
            </p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} orientation="vertical" className="flex flex-col lg:flex-row gap-8">
          {/* Left Sidebar - Tabs List */}
          <aside className="w-full lg:w-72 shrink-0">
            <TabsList className="flex flex-col h-auto p-1.5 bg-muted/50 rounded-2xl w-full space-y-1">
              <TabsTrigger value="profile" className={settingsTabTriggerClass}>
                <User className="h-4 w-4" />
                {t('settings.tabs.profile')}
              </TabsTrigger>
              <TabsTrigger value="security" className={settingsTabTriggerClass}>
                <Shield className="h-4 w-4" />
                {t('settings.tabs.security')}
              </TabsTrigger>
              <TabsTrigger value="notifications" className={settingsTabTriggerClass}>
                <Bell className="h-4 w-4" />
                {t('settings.tabs.notifications')}
              </TabsTrigger>
              <TabsTrigger value="appearance" className={settingsTabTriggerClass}>
                <Palette className="h-4 w-4" />
                {t('settings.tabs.appearance')}
              </TabsTrigger>
              
              {canManageSystem && (
                <>
                  <div className="pt-4 pb-2 px-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                      {t('dashboard.admin') || "Organization"}
                    </p>
                  </div>
                  <TabsTrigger value="departments" className={settingsTabTriggerClass}>
                    <Building className="h-4 w-4" />
                    {t('settings.tabs.departments')}
                  </TabsTrigger>
                  <TabsTrigger value="positions" className={settingsTabTriggerClass}>
                    <Briefcase className="h-4 w-4" />
                    {t('settings.tabs.positions')}
                  </TabsTrigger>
                  <TabsTrigger value="holidays" className={settingsTabTriggerClass}>
                    <CalendarDays className="h-4 w-4" />
                    {t('settings.tabs.holidays')}
                  </TabsTrigger>
                  <TabsTrigger value="attendance" className={settingsTabTriggerClass}>
                    <Clock className="h-4 w-4" />
                    {t('settings.tabs.attendance_rules')}
                  </TabsTrigger>
                  <TabsTrigger value="leaves" className={settingsTabTriggerClass}>
                    <Calendar className="h-4 w-4" />
                    {t('settings.tabs.leave_types')}
                  </TabsTrigger>
                  <TabsTrigger value="roles" className={settingsTabTriggerClass}>
                    <ShieldCheck className="h-4 w-4" />
                    {t('settings.tabs.roles_permissions')}
                  </TabsTrigger>
                  <TabsTrigger value="groups" className={settingsTabTriggerClass}>
                    <FolderOpen className="h-4 w-4" />
                    {t('settings.tabs.permission_groups', 'Permission Groups')}
                  </TabsTrigger>
                  <TabsTrigger value="contracts" className={settingsTabTriggerClass}>
                    <FileText className="h-4 w-4" />
                    {t('settings.tabs.contract_templates')}
                  </TabsTrigger>
                  <TabsTrigger value="currencies" className={settingsTabTriggerClass}>
                    <Coins className="h-4 w-4" />
                    {t('settings.tabs.currencies', 'Currencies')}
                  </TabsTrigger>
                </>
              )}
            </TabsList>
          </aside>

          {/* Right Content Area */}
          <main className="flex-1 min-w-0">
            {/* Profile Tab */}
            <TabsContent value="profile" className="m-0 focus-visible:outline-none">
              <Card className="border-0 shadow-md">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle>{t('common.profile_settings')}</CardTitle>
                  <CardDescription>
                    {t('profile.personal_info_desc')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                   <p className="text-sm text-muted-foreground leading-relaxed">
                     {t('settings.profile_redirect_desc')}
                   </p>
                   <Button asChild variant="outline">
                     <Link href="/profile">{t('common.view_all')}</Link>
                   </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Security Tab */}
            <TabsContent value="security" className="m-0 focus-visible:outline-none">
              <Card className="border-0 shadow-md">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle>{t('settings.change_password')}</CardTitle>
                  <CardDescription>
                    {t('settings.password_desc')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                    {passwordError && (
                      <div className="flex items-center gap-2 text-sm font-bold text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                        <AlertTriangle className="h-4 w-4" />
                        {passwordError}
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="curr-pwd">{t('settings.current_password')}</Label>
                      <div className="relative">
                        <Input
                          id="curr-pwd"
                          type={showCurrentPassword ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                          aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                        >
                          {showCurrentPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-pwd">{t('settings.new_password')}</Label>
                      <div className="relative">
                        <Input
                          id="new-pwd"
                          type={showNewPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                          aria-label={showNewPassword ? "Hide password" : "Show password"}
                        >
                          {showNewPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="conf-pwd">{t('settings.confirm_password')}</Label>
                      <div className="relative">
                        <Input
                          id="conf-pwd"
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200 focus:outline-none"
                          aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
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
            <TabsContent value="notifications" className="m-0 focus-visible:outline-none">
              <Card className="border-0 shadow-md">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle>{t('settings.notifications')}</CardTitle>
                  <CardDescription>
                    {t('settings.notifications_desc')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 pt-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>{t('settings.email_notifications')}</Label>
                      <p className="text-xs text-muted-foreground">{t('settings.email_notifications_desc')}</p>
                    </div>
                    <Switch checked={notifEmail} onCheckedChange={(v) => toggleNotif("notif_email", v, setNotifEmail)} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>{t('settings.push_notifications')}</Label>
                      <p className="text-xs text-muted-foreground">{t('settings.push_notifications_desc')}</p>
                    </div>
                    <Switch checked={notifPush} onCheckedChange={(v) => toggleNotif("notif_push", v, setNotifPush)} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>{t('settings.attendance_alerts')}</Label>
                      <p className="text-xs text-muted-foreground">{t('settings.attendance_alerts_desc')}</p>
                    </div>
                    <Switch checked={notifAttendance} onCheckedChange={(v) => toggleNotif("notif_attendance", v, setNotifAttendance)} />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Appearance Tab */}
            <TabsContent value="appearance" className="m-0 focus-visible:outline-none space-y-6">
              {/* Theme Mode */}
              <Card className="border-0 shadow-md">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-primary" />
                    {t('settings.system_theme')}
                  </CardTitle>
                  <CardDescription>{t('settings.theme_desc')}</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* Light Mode */}
                    <div className="space-y-2">
                      <button 
                        className={themeModeButtonClass(currentMode === 'light')}
                        onClick={() => setMode('light')}
                      >
                        <div className="w-full h-12 bg-white flex items-center px-3 gap-2 border-b">
                          <div className="h-2 w-8 rounded-full bg-slate-100" />
                          <div className="h-2 w-4 rounded-full bg-slate-200 ml-auto" />
                        </div>
                        <div className="px-3 py-3 flex items-center justify-between w-full bg-transparent">
                          <div className="flex items-center gap-2">
                            <Sun className="h-4 w-4 text-orange-500" />
                            <span className="font-bold text-xs">{t('settings.light')}</span>
                          </div>
                          {currentMode === 'light' && <CheckCircle2 className="h-4 w-4 text-primary fill-primary/10" />}
                        </div>
                      </button>
                    </div>

                    {/* Dark Mode */}
                    <div className="space-y-2">
                      <button 
                        className={themeModeButtonClass(currentMode === 'dark')}
                        onClick={() => setMode('dark')}
                      >
                        <div className="w-full h-12 bg-slate-950 flex items-center px-3 gap-2 border-b border-white/5">
                          <div className="h-2 w-8 rounded-full bg-slate-800" />
                          <div className="h-2 w-4 rounded-full bg-slate-700 ml-auto" />
                        </div>
                        <div className="px-3 py-3 flex items-center justify-between w-full bg-transparent">
                          <div className="flex items-center gap-2">
                            <Moon className="h-4 w-4 text-blue-400" />
                            <span className="font-bold text-xs">{t('settings.dark')}</span>
                          </div>
                          {currentMode === 'dark' && <CheckCircle2 className="h-4 w-4 text-primary fill-primary/10" />}
                        </div>
                      </button>
                    </div>

                    {/* System Mode */}
                    <div className="space-y-2">
                      <button 
                        className={themeModeButtonClass(currentMode === 'system')}
                        onClick={() => setMode('system')}
                      >
                        <div className="w-full h-12 flex border-b border-muted">
                          <div className="w-1/2 h-full bg-white" />
                          <div className="w-1/2 h-full bg-slate-950" />
                        </div>
                        <div className="px-3 py-3 flex items-center justify-between w-full bg-transparent">
                          <div className="flex items-center gap-2">
                            <Monitor className="h-4 w-4 text-muted-foreground" />
                            <span className="font-bold text-xs">{t('settings.system')}</span>
                          </div>
                          {currentMode === 'system' && <CheckCircle2 className="h-4 w-4 text-primary fill-primary/10" />}
                        </div>
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Theme Colors */}
              <Card className="border-0 shadow-md">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-primary" />
                    {t('settings.theme_colors') || "Theme Colors"}
                  </CardTitle>
                  <CardDescription>
                    {t('settings.theme_colors_desc') || "Select your organization's primary accent color."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {themes.map((theme) => {
                      const isActive = currentTheme === theme.id
                      const preview = theme.preview[currentMode === 'dark' ? 'dark' : 'light']
                      
                      return (
                        <button
                          key={theme.id}
                          onClick={() => setTheme(theme.id)}
                          className={cn(
                            "group relative flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all",
                            isActive 
                              ? "border-primary bg-primary/5 ring-2 ring-primary/20" 
                              : "border-transparent hover:bg-muted/50 hover:border-muted-foreground/20"
                          )}
                        >
                          <div 
                            className="h-10 w-10 rounded-full shadow-inner flex items-center justify-center transition-transform group-hover:scale-110"
                            style={{ backgroundColor: preview.primary }}
                          >
                            {isActive && <Check className="h-5 w-5 text-white" />}
                          </div>
                          <span className={cn(
                            "text-[10px] font-bold uppercase tracking-tight text-center",
                            isActive ? "text-primary" : "text-muted-foreground"
                          )}>
                            {theme.name}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Management Tabs (Admin/HR Only) */}
            {canManageSystem && (
              <>
                <TabsContent value="departments" className="m-0 focus-visible:outline-none">
                  <DepartmentManagement 
                    departments={departments} 
                    managers={managers} 
                    loading={deptsLoading || managersLoading} 
                  />
                </TabsContent>
                <TabsContent value="positions" className="m-0 focus-visible:outline-none">
                  <PositionManagement 
                    positions={positions} 
                    departments={departments} 
                    loading={positionsLoading} 
                  />
                </TabsContent>
                <TabsContent value="holidays" className="m-0 focus-visible:outline-none">
                  <HolidayManagement 
                    holidays={holidays} 
                    loading={holidaysLoading} 
                  />
                </TabsContent>
                <TabsContent value="attendance" className="m-0 focus-visible:outline-none">
                  <AttendanceRulesManagement 
                    attendanceRules={attendanceRules || null} 
                    loading={rulesLoading} 
                  />
                </TabsContent>
                <TabsContent value="leaves" className="m-0 focus-visible:outline-none">
                  <LeaveSettings />
                </TabsContent>
                 <TabsContent value="roles" className="m-0 focus-visible:outline-none">
                  <RolesManagement />
                </TabsContent>
                <TabsContent value="groups" className="m-0 focus-visible:outline-none">
                  <GroupsManagement />
                </TabsContent>
                <TabsContent value="contracts" className="m-0 focus-visible:outline-none">
                  <ContractTemplates />
                </TabsContent>
                <TabsContent value="currencies" className="m-0 focus-visible:outline-none">
                  <CurrencyManagement />
                </TabsContent>
              </>
            )}
          </main>
        </Tabs>
      </div>
    </ClientOnly>
  )
}
