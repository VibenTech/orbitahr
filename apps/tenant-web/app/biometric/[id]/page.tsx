"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/hooks/use-toast"
import {
  ArrowLeft, Wifi, WifiOff, RefreshCw, Terminal, Settings,
  Zap, CheckCircle, XCircle, Clock, Copy, Check, ChevronRight,
  Activity, Fingerprint, MapPin, Monitor, Send, Trash2, AlertTriangle,
  Database, ChevronLeft, LogIn, LogOut, Coffee, Pause, TrendingUp, TrendingDown,
  User as UserIcon, Link2, Unlink,
} from "lucide-react"

// ─── Types ───────────────────────────────────────────────────────────────────

interface DeviceSettings {
  device: {
    id: string; name: string; serialNumber: string; model: string
    location: string | null; timezone: number; status: string
    lastSeen: string | null; isActive: boolean; firmware: string | null
    pushVersion: string | null; ipAddress: string | null
  }
  setupGuide: {
    serverAddress: string; serverPort: number; serverPath: string
    protocol: string; heartbeatInterval: number; deviceSerialNumber: string
    menuPath: string[]; notes: string[]
  }
}

interface LogEntry {
  id: string; event: string; method: string; path: string
  ipAddress: string | null; responseCode: number | null; durationMs: number | null
  createdAt: string; rawBody?: string | null
  device?: { name: string; serialNumber: string } | null
}

interface CommandEntry {
  id: string; command: string; status: string; params: unknown
  createdAt: string; sentAt: string | null; ackAt: string | null; result: string | null
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  if (status === "ONLINE") return <Badge className="bg-green-500 text-white gap-1 hover:bg-green-600"><Wifi className="h-3 w-3" />Online</Badge>
  if (status === "SYNCING") return <Badge className="bg-blue-500 text-white gap-1 hover:bg-blue-600"><RefreshCw className="h-3 w-3 animate-spin" />Syncing</Badge>
  return <Badge variant="secondary" className="gap-1"><WifiOff className="h-3 w-3" />Offline</Badge>
}

function EventBadge({ event }: { event: string }) {
  const map: Record<string, string> = {
    HEARTBEAT: "bg-green-500/10 text-green-700 dark:text-green-400",
    ATTENDANCE_PUSH: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    COMMAND_SENT: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
    COMMAND_ACK: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
    AUTH_FAILED: "bg-red-500/10 text-red-700 dark:text-red-400",
  }
  const cls = map[event] ?? "bg-muted text-muted-foreground"
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-mono font-medium ${cls}`}>{event}</span>
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
      className="ml-1 inline-flex items-center opacity-50 hover:opacity-100 transition-opacity"
    >
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
    </button>
  )
}

function formatTs(ts: string) {
  return new Date(ts).toLocaleString(undefined, { dateStyle: "short", timeStyle: "medium" })
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────

// ─── Device Actions (Edit + Delete) — rendered in the page header ─────────────

function DeviceActions({ device, onRefresh }: { device: NonNullable<DeviceSettings["device"]>; onRefresh: () => void }) {
  const { toast } = useToast()
  const router = useRouter()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [edit, setEdit] = useState({ name: device.name, location: device.location ?? "", isActive: device.isActive })

  const handleDelete = async () => {
    setDeleting(true)
    const res = await apiClient.deleteBiometricDevice(device.id)
    setDeleting(false)
    if (res.success) {
      toast({ title: "Device deleted" })
      router.push("/biometric")
    } else {
      toast({ title: "Failed to delete", description: res.message, variant: "destructive" })
    }
  }

  const handleSave = async () => {
    setSaving(true)
    const res = await apiClient.updateBiometricDevice(device.id, {
      name: edit.name, location: edit.location, isActive: edit.isActive,
    })
    setSaving(false)
    if (res.success) {
      toast({ title: "Device updated" }); setEditOpen(false); onRefresh()
    } else {
      toast({ title: "Update failed", description: res.message, variant: "destructive" })
    }
  }

  return (
    <>
      <div className="flex items-center gap-2 shrink-0">
        <Button variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
          <Settings className="h-4 w-4" />Edit Device
        </Button>
        <Button variant="destructive" size="sm" className="gap-2" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-4 w-4" />Delete
        </Button>
      </div>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Device</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={edit.name} onChange={e => setEdit(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Location</Label>
              <Input value={edit.location} onChange={e => setEdit(p => ({ ...p, location: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={edit.isActive ? "active" : "inactive"} onValueChange={v => setEdit(p => ({ ...p, isActive: v === "active" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" />Delete Device</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently remove the device and all its logs. Attendance records already processed will be kept.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>{deleting ? "Deleting…" : "Delete"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function OverviewTab({ device }: { device: NonNullable<DeviceSettings["device"]> }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[
        { label: "Status", value: <StatusBadge status={device.status} /> },
        { label: "Last Seen", value: device.lastSeen ? formatTs(device.lastSeen) : "Never" },
        { label: "IP Address", value: device.ipAddress ?? "—" },
        { label: "Timezone", value: device.timezone >= 0 ? `UTC+${device.timezone}` : `UTC${device.timezone}` },
        { label: "Firmware", value: device.firmware ?? "—" },
        { label: "Push Version", value: device.pushVersion ?? "—" },
        { label: "Model", value: device.model },
        { label: "Location", value: device.location ?? "—" },
      ].map(({ label, value }) => (
        <Card key={label} className="p-3">
          <p className="text-xs text-muted-foreground mb-1">{label}</p>
          <p className="text-sm font-medium">{value}</p>
        </Card>
      ))}
    </div>
  )
}

function ConsoleTab({ deviceId }: { deviceId: string }) {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getRecentBiometricLogs({ deviceId, limit: 100 })
      if (res.success && res.data) {
        setLogs(res.data.slice().reverse())
        setError(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load logs')
    } finally {
      setLoading(false)
    }
  }, [deviceId])

  useEffect(() => { load() }, [load])

  // Poll every 10 s
  useEffect(() => {
    const t = setInterval(load, 10_000)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [logs, autoScroll])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
          </span>
          Live — auto-refreshing every 10 s
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setAutoScroll(p => !p)} className="gap-1 text-xs h-7">
            {autoScroll ? <CheckCircle className="h-3 w-3 text-green-500" /> : <XCircle className="h-3 w-3" />}
            Auto-scroll
          </Button>
          <Button size="sm" variant="outline" onClick={load} className="gap-1 text-xs h-7">
            <RefreshCw className="h-3 w-3" />Refresh
          </Button>
        </div>
      </div>

      <div className="bg-zinc-950 dark:bg-zinc-900 rounded-lg border border-zinc-800 p-3 h-[480px] overflow-y-auto font-mono text-xs">
        {loading ? (
          <div className="flex items-center gap-2 text-zinc-500 mt-2">
            <RefreshCw className="h-3 w-3 animate-spin" /> Loading logs…
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-2 mt-2">
            <p className="text-red-400">{error}</p>
            <button
              onClick={load}
              className="text-xs text-zinc-400 underline hover:text-zinc-200"
            >Retry</button>
          </div>
        ) : logs.length === 0 ? (
          <p className="text-zinc-500 mt-2">No device requests yet. Waiting for device to connect…</p>
        ) : (
          <div className="space-y-0.5">
            {logs.map(log => (
              <div key={log.id} className="flex items-start gap-2 py-0.5 border-b border-zinc-800/40 last:border-0">
                <span className="text-zinc-600 shrink-0 tabular-nums w-20">
                  {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span className={`shrink-0 w-8 text-center ${log.method === "GET" ? "text-green-400" : "text-yellow-400"}`}>
                  {log.method}
                </span>
                <EventBadge event={log.event} />
                <span className="text-zinc-300 flex-1 truncate">{log.path}</span>
                {log.responseCode !== null && (
                  <span className={`shrink-0 tabular-nums ${log.responseCode < 300 ? "text-green-400" : log.responseCode < 400 ? "text-yellow-400" : "text-red-400"}`}>
                    {log.responseCode}
                  </span>
                )}
                {log.durationMs !== null && (
                  <span className="text-zinc-600 shrink-0 tabular-nums w-14 text-right">{log.durationMs}ms</span>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
    </div>
  )
}

function SettingsTab({ deviceId }: { deviceId: string }) {
  const [data, setData] = useState<DeviceSettings | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiClient.getDeviceSettings(deviceId).then(res => {
      if (res.success) setData(res.data)
      setLoading(false)
    })
  }, [deviceId])

  if (loading) return <Skeleton className="h-64 w-full rounded-xl" />
  if (!data) return <p className="text-sm text-muted-foreground">Failed to load settings.</p>

  const { setupGuide } = data

  const fields = [
    { label: "Server Address / Host", value: setupGuide.serverAddress, copy: true },
    { label: "Server Port", value: String(setupGuide.serverPort), copy: true },
    { label: "Server Path / URL", value: setupGuide.serverPath, copy: true },
    { label: "Protocol", value: setupGuide.protocol },
    { label: "Enable HTTPS", value: "ON" },
    { label: "Heartbeat Interval", value: `${setupGuide.heartbeatInterval} seconds` },
    { label: "Device Serial Number", value: setupGuide.deviceSerialNumber, copy: true, mono: true },
    { label: "Communication Password", value: "(set during device registration — case-sensitive)", muted: true },
  ]

  return (
    <div className="space-y-6">
      {/* Values to enter on the device */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Monitor className="h-4 w-4" />ZKTeco Device Configuration Values
          </CardTitle>
          <CardDescription>Enter these exact values in the device menu (ADMS / Push settings).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {fields.map(f => (
              <div key={f.label} className="flex items-center justify-between py-2.5 gap-4">
                <span className="text-sm text-muted-foreground w-52 shrink-0">{f.label}</span>
                <span className={`text-sm font-medium flex items-center gap-1 ${f.muted ? "text-muted-foreground italic" : ""} ${f.mono ? "font-mono" : ""}`}>
                  {f.value}
                  {f.copy && <CopyButton text={f.value} />}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Step-by-step guide */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ChevronRight className="h-4 w-4" />Step-by-Step: ZKTeco SenseFace 2A Menu Navigation
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {setupGuide.menuPath.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary/10 text-primary text-xs font-medium shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span className={`text-sm ${i === 0 ? "font-medium" : step.startsWith("→") ? "text-muted-foreground" : "font-medium text-blue-600 dark:text-blue-400"}`}>
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />Important Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {setupGuide.notes.map((note, i) => (
            <p key={i} className="text-sm text-amber-800 dark:text-amber-300 flex gap-2">
              <span className="shrink-0">•</span>{note}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function CommandsTab({ deviceId }: { deviceId: string }) {
  const { toast } = useToast()
  const [commands, setCommands] = useState<CommandEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [selectedCmd, setSelectedCmd] = useState("CMD_SYNCTIME")

  const load = useCallback(async () => {
    const res = await apiClient.getDeviceCommands(deviceId)
    if (res.success) setCommands(Array.isArray(res.data) ? res.data : (res.data?.data ?? []))
    setLoading(false)
  }, [deviceId])

  useEffect(() => { load() }, [load])

  const COMMANDS = [
    { value: "CMD_SYNCTIME", label: "Sync Time", description: "Synchronise device clock with server time" },
    { value: "CMD_RESTART", label: "Restart Device", description: "Reboot the device remotely" },
    { value: "DATA QUERY ATTLOG", label: "Re-download Attendance Logs", description: "Force device to re-send attendance records from the last 30 days" },
    { value: "CMD_CLEAR_ATTLOG", label: "Clear Attendance Logs", description: "Delete attendance logs stored on the device" },
    { value: "CMD_CLEAR_OPERLOG", label: "Clear Operation Logs", description: "Delete operation logs from device memory" },
    { value: "DATA UPDATE USERINFO", label: "Upload Employees to Device", description: "Push HRMS employee list to the device" },
  ]

  const [reimporting, setReimporting] = useState(false)

  const handleSend = async () => {
    setSending(true)
    const res = await apiClient.sendDeviceCommand(deviceId, selectedCmd)
    setSending(false)
    if (res.success) {
      toast({ title: "Command queued", description: "The device will execute it on next poll." })
      load()
    } else {
      toast({ title: "Failed to send command", description: res.message, variant: "destructive" })
    }
  }

  const handleReimport = async () => {
    setReimporting(true)
    const res = await apiClient.reprocessDeviceOperlog(deviceId)
    setReimporting(false)
    if (res.success) {
      toast({ title: "Enrolled users imported", description: `Found ${res.data?.logs ?? 0} log(s), imported ${res.data?.upserted ?? 0} user(s). Refresh the Data Log tab to see names.` })
    } else {
      toast({ title: "Import failed", description: res.message, variant: "destructive" })
    }
  }

  const statusIcon = (s: string) => {
    if (s === "ACKNOWLEDGED") return <CheckCircle className="h-4 w-4 text-green-500" />
    if (s === "FAILED") return <XCircle className="h-4 w-4 text-red-500" />
    if (s === "SENT") return <Send className="h-4 w-4 text-blue-500" />
    return <Clock className="h-4 w-4 text-muted-foreground" />
  }

  return (
    <div className="space-y-5">
      {/* Send command */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Send Command</CardTitle>
          <CardDescription>Commands are queued and delivered on the device's next poll (every ~60 s).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Select value={selectedCmd} onValueChange={setSelectedCmd}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {COMMANDS.map(c => (
                <SelectItem key={c.value} value={c.value}>
                  <div>
                    <div className="font-medium">{c.label}</div>
                    <div className="text-xs text-muted-foreground">{c.description}</div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2 flex-wrap">
            <Button onClick={handleSend} disabled={sending} className="gap-2">
              <Zap className="h-4 w-4" />{sending ? "Queuing…" : "Send Command"}
            </Button>
            <Button variant="outline" onClick={handleReimport} disabled={reimporting} className="gap-2 text-sm">
              <Database className="h-4 w-4" />{reimporting ? "Importing…" : "Re-import Enrolled Users"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Command history */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between">
          <CardTitle className="text-base">Command History</CardTitle>
          <Button variant="ghost" size="sm" onClick={load} className="h-7 gap-1 text-xs">
            <RefreshCw className="h-3 w-3" />Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-10 rounded" />)}</div>
          ) : commands.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No commands sent yet.</p>
          ) : (
            <div className="divide-y">
              {commands.map(cmd => (
                <div key={cmd.id} className="flex items-start gap-3 py-3">
                  <div className="mt-0.5">{statusIcon(cmd.status)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium font-mono">{cmd.command}</p>
                    <p className="text-xs text-muted-foreground">
                      Queued {formatTs(cmd.createdAt)}
                      {cmd.sentAt && ` · Sent ${formatTs(cmd.sentAt)}`}
                      {cmd.ackAt && ` · Ack'd ${formatTs(cmd.ackAt)}`}
                    </p>
                    {cmd.result && <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">{cmd.result}</p>}
                  </div>
                  <Badge variant={
                    cmd.status === "ACKNOWLEDGED" ? "default" :
                      cmd.status === "FAILED" ? "destructive" :
                        cmd.status === "SENT" ? "secondary" : "outline"
                  } className="shrink-0 text-xs">
                    {cmd.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Data Log Tab ─────────────────────────────────────────────────────────────

interface DataLogEntry {
  id: string
  employeeCode: string
  timestamp: string
  punchState: string
  verifyMode: string
  processed: boolean
  userId: string | null
  attendanceId: string | null
  user: { id: string; firstName: string; lastName: string; avatarUrl: string | null } | null
  attendance: { id: string; checkIn: string | null; checkOut: string | null; status: string } | null
  enrolledUser: { name: string } | null
}

const PUNCH_STATE_META: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
  CHECK_IN: { label: "Check In", icon: <LogIn className="h-3.5 w-3.5" />, cls: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800" },
  CHECK_OUT: { label: "Check Out", icon: <LogOut className="h-3.5 w-3.5" />, cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800" },
  BREAK_OUT: { label: "Break Out", icon: <Coffee className="h-3.5 w-3.5" />, cls: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800" },
  BREAK_IN: { label: "Break In", icon: <Coffee className="h-3.5 w-3.5" />, cls: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800" },
  OVERTIME_IN: { label: "Overtime In", icon: <TrendingUp className="h-3.5 w-3.5" />, cls: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800" },
  OVERTIME_OUT: { label: "Overtime Out", icon: <TrendingDown className="h-3.5 w-3.5" />, cls: "bg-pink-500/10 text-pink-700 dark:text-pink-400 border-pink-200 dark:border-pink-800" },
  OTHER: { label: "Other", icon: <Pause className="h-3.5 w-3.5" />, cls: "bg-muted text-muted-foreground" },
}

const VERIFY_MODE_META: Record<string, { label: string; cls: string }> = {
  FACE: { label: "Face", cls: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400" },
  FINGERPRINT: { label: "Fingerprint", cls: "bg-teal-500/10 text-teal-700 dark:text-teal-400" },
  PIN: { label: "PIN", cls: "bg-gray-500/10 text-gray-700 dark:text-gray-400" },
  PASSWORD: { label: "Password", cls: "bg-gray-500/10 text-gray-700 dark:text-gray-400" },
  BADGE: { label: "Badge", cls: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400" },
  OTHER: { label: "Other", cls: "bg-muted text-muted-foreground" },
}

function DataLogTab({ deviceId, deviceTimezone = 5 }: { deviceId: string; deviceTimezone?: number }) {
  const [records, setRecords] = useState<DataLogEntry[]>([])
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [punchFilter, setPunchFilter] = useState("all")

  const formatTzDate = (dateStr: string) => {
    if (!dateStr) return "—"
    const d = new Date(dateStr)
    const localMs = d.getTime() + deviceTimezone * 60 * 60 * 1000
    const localDate = new Date(localMs)
    return localDate.toLocaleDateString("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    })
  }

  const formatTzTime = (dateStr: string, withSeconds = true) => {
    if (!dateStr) return "—"
    const d = new Date(dateStr)
    const localMs = d.getTime() + deviceTimezone * 60 * 60 * 1000
    const localDate = new Date(localMs)
    return localDate.toLocaleTimeString("en-US", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      second: withSeconds ? "2-digit" : undefined
    })
  }

  const load = useCallback(async (p = page) => {
    setLoading(true)
    setError(null)
    try {
      const params: Record<string, string> = {
        deviceId,
        page: String(p),
        limit: "20",
      }
      if (dateFrom) params["from"] = new Date(dateFrom).toISOString()
      if (dateTo) {
        const d = new Date(dateTo); d.setHours(23, 59, 59, 999)
        params["to"] = d.toISOString()
      }
      const qs = new URLSearchParams(params).toString()
      const res = await apiClient.getBiometricAttendance({
        deviceId, page: p, limit: 20,
        ...(dateFrom ? { from: new Date(dateFrom).toISOString() } : {}),
        ...(dateTo ? { to: (() => { const d = new Date(dateTo); d.setHours(23, 59, 59, 999); return d.toISOString() })() } : {}),
      })
      if (res.success) {
        const rows: DataLogEntry[] = Array.isArray(res.data) ? res.data : (res.data?.data ?? [])
        setRecords(rows)
        if (res.pagination) setPagination({ page: res.pagination.page, total: res.pagination.total, totalPages: res.pagination.totalPages })
      } else {
        setError(res.message || "Failed to load data log")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data log")
    } finally {
      setLoading(false)
    }
  }, [deviceId, dateFrom, dateTo, page])

  useEffect(() => { load(1); setPage(1) }, [deviceId, dateFrom, dateTo]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(page) }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  const filteredRecords = punchFilter === "all"
    ? records
    : records.filter(r => r.punchState === punchFilter)

  const today = new Date().toISOString().split("T")[0]!

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1 flex-1 min-w-[130px]">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">From</label>
              <Input type="date" value={dateFrom} max={dateTo || today}
                onChange={e => setDateFrom(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1 flex-1 min-w-[130px]">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">To</label>
              <Input type="date" value={dateTo} min={dateFrom} max={today}
                onChange={e => setDateTo(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1 flex-1 min-w-[150px]">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Punch Type</label>
              <Select value={punchFilter} onValueChange={setPunchFilter}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {Object.entries(PUNCH_STATE_META).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs"
                onClick={() => { setDateFrom(""); setDateTo(""); setPunchFilter("all") }}>
                Clear
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs"
                onClick={() => load(page)} disabled={loading}>
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />Refresh
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary strip */}
      {!loading && records.length > 0 && (
        <div className="flex items-center gap-4 px-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{pagination.total} records</span>
          {Object.entries(
            records.reduce((acc, r) => { acc[r.punchState] = (acc[r.punchState] ?? 0) + 1; return acc }, {} as Record<string, number>)
          ).map(([k, n]) => (
            <span key={k} className="flex items-center gap-1">
              <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium border ${PUNCH_STATE_META[k]?.cls ?? "bg-muted text-muted-foreground"}`}>
                {PUNCH_STATE_META[k]?.icon}{PUNCH_STATE_META[k]?.label ?? k}
              </span>
              <span>{n}</span>
            </span>
          ))}
        </div>
      )}

      {/* Table */}
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />Biometric Data Log
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Raw punch records received from this device
            </CardDescription>
          </div>
          <div className="text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-0">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 border-b last:border-0">
                  <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-40 rounded" />
                    <Skeleton className="h-3 w-28 rounded" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded" />
                  <Skeleton className="h-5 w-16 rounded" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="py-10 text-center space-y-2">
              <XCircle className="h-8 w-8 mx-auto text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" onClick={() => load(page)} className="gap-1 text-xs">
                <RefreshCw className="h-3 w-3" />Retry
              </Button>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="py-12 text-center">
              <Database className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="text-sm font-medium text-muted-foreground">No records found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {dateFrom || dateTo ? "Try adjusting the date range" : "Records will appear as the device pushes attendance data"}
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {filteredRecords.map(rec => {
                const punch = PUNCH_STATE_META[rec.punchState] ?? PUNCH_STATE_META["OTHER"]!
                const verify = VERIFY_MODE_META[rec.verifyMode] ?? VERIFY_MODE_META["OTHER"]!
                return (
                  <div key={rec.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                    {/* Avatar / icon */}
                    <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                      {rec.user ? (
                        <span className="text-xs font-bold text-foreground">
                          {rec.user.firstName[0]}{rec.user.lastName[0]}
                        </span>
                      ) : rec.enrolledUser ? (
                        <span className="text-xs font-bold text-foreground/60">
                          {rec.enrolledUser.name.slice(0, 2).toUpperCase()}
                        </span>
                      ) : (
                        <UserIcon className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>

                    {/* Employee info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium truncate">
                          {rec.user
                            ? `${rec.user.firstName} ${rec.user.lastName}`
                            : rec.enrolledUser
                              ? <span>{rec.enrolledUser.name} <span className="text-xs font-normal text-muted-foreground">(device only)</span></span>
                              : <span className="text-muted-foreground italic">Unknown — PIN {rec.employeeCode}</span>
                          }
                        </span>
                        {(rec.user || rec.enrolledUser) && (
                          <span className="text-xs text-muted-foreground font-mono shrink-0">PIN {rec.employeeCode}</span>
                        )}
                        {/* Link status */}
                        {rec.processed && rec.attendanceId ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-green-600 dark:text-green-400">
                            <Link2 className="h-2.5 w-2.5" />Linked
                          </span>
                        ) : rec.userId && !rec.attendanceId ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-yellow-600 dark:text-yellow-400">
                            <Clock className="h-2.5 w-2.5" />Pending
                          </span>
                        ) : !rec.userId ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                            <Unlink className="h-2.5 w-2.5" />No match
                          </span>
                        ) : null}
                      </div>
                      {/* Date + time */}
                      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                        <span className="font-medium text-foreground/70">
                          {formatTzDate(rec.timestamp)}
                        </span>
                        <span className="font-mono font-semibold text-foreground">
                          {formatTzTime(rec.timestamp)}
                        </span>
                      </div>
                    </div>

                    {/* Verify mode */}
                    <span className={`hidden sm:inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium ${verify.cls}`}>
                      {verify.label}
                    </span>

                    {/* Punch state */}
                    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${punch.cls}`}>
                      {punch.icon}{punch.label}
                    </span>

                    {/* Linked attendance info */}
                    {rec.attendance && (
                      <div className="hidden lg:flex flex-col items-end text-[10px] text-muted-foreground font-mono shrink-0 w-28">
                        {rec.attendance.checkIn && (
                          <span className="text-green-600 dark:text-green-400">
                            In {formatTzTime(rec.attendance.checkIn, false)}
                          </span>
                        )}
                        {rec.attendance.checkOut && (
                          <span className="text-blue-600 dark:text-blue-400">
                            Out {formatTzTime(rec.attendance.checkOut, false)}
                          </span>
                        )}
                        <Badge variant="outline" className="text-[9px] h-4 mt-0.5 px-1">
                          {rec.attendance.status}
                        </Badge>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/20">
              <Button
                variant="outline" size="sm" className="h-7 gap-1 text-xs"
                disabled={page <= 1 || loading}
                onClick={() => { const p = page - 1; setPage(p); load(p) }}>
                <ChevronLeft className="h-3 w-3" />Prev
              </Button>
              <span className="text-xs text-muted-foreground">
                {((page - 1) * 20) + 1}–{Math.min(page * 20, pagination.total)} of {pagination.total}
              </span>
              <Button
                variant="outline" size="sm" className="h-7 gap-1 text-xs"
                disabled={page >= pagination.totalPages || loading}
                onClick={() => { const p = page + 1; setPage(p); load(p) }}>
                Next<ChevronRight className="h-3 w-3" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BiometricDeviceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const deviceId = params["id"] as string

  const [settings, setSettings] = useState<DeviceSettings | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const res = await apiClient.getDeviceSettings(deviceId)
    if (res.success) setSettings(res.data)
    setLoading(false)
  }, [deviceId])

  useEffect(() => { load() }, [load])

  if (loading) {
    return (
      <div className="space-y-4 pt-2">
        <Skeleton className="h-8 w-64 rounded" />
        <Skeleton className="h-12 w-full rounded" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (!settings) {
    return (
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Device not found</CardTitle>
          <CardDescription>This device may have been deleted.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => router.push("/biometric")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />Back to Devices
          </Button>
        </CardContent>
      </Card>
    )
  }

  const { device } = settings

  return (
    <div className="space-y-5 pt-2 pb-12">
      {/* Back + header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" className="mt-0.5 shrink-0" onClick={() => router.push("/biometric")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold truncate">{device.name}</h1>
            <StatusBadge status={device.status} />
            {!device.isActive && <Badge variant="destructive">Inactive</Badge>}
          </div>
          <div className="flex items-center gap-4 mt-1 flex-wrap">
            <span className="text-sm text-muted-foreground font-mono">{device.serialNumber}</span>
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <Fingerprint className="h-3.5 w-3.5" />{device.model}
            </span>
            {device.location && (
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />{device.location}
              </span>
            )}
            {device.lastSeen && (
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Activity className="h-3.5 w-3.5" />
                Last seen {new Date(device.lastSeen).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}
              </span>
            )}
          </div>
        </div>
        {/* Action buttons — top right */}
        <DeviceActions device={device} onRefresh={load} />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-max min-w-full sm:w-auto">
            <TabsTrigger value="overview" className="gap-2">
              <Monitor className="h-4 w-4" />Overview
            </TabsTrigger>
            <TabsTrigger value="datalog" className="gap-2">
              <Database className="h-4 w-4" />Data Log
            </TabsTrigger>
            <TabsTrigger value="console" className="gap-2">
              <Terminal className="h-4 w-4" />Console
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="h-4 w-4" />Setup Guide
            </TabsTrigger>
            <TabsTrigger value="enrolled" className="gap-2">
              <UserIcon className="h-4 w-4" />Enrolled Users
            </TabsTrigger>
            <TabsTrigger value="commands" className="gap-2">
              <Zap className="h-4 w-4" />Commands
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4">
          <OverviewTab device={device} />
        </TabsContent>

        <TabsContent value="datalog" className="mt-4">
          <DataLogTab deviceId={deviceId} deviceTimezone={device.timezone} />
        </TabsContent>

        <TabsContent value="console" className="mt-4">
          <ConsoleTab deviceId={deviceId} />
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <SettingsTab deviceId={deviceId} />
        </TabsContent>

        <TabsContent value="enrolled" className="mt-4">
          <EnrolledUsersTab deviceId={deviceId} />
        </TabsContent>

        <TabsContent value="commands" className="mt-4">
          <CommandsTab deviceId={deviceId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ─── Enrolled Users Tab ────────────────────────────────────────────────────────

interface EnrolledUser {
  id: string
  pin: string
  name: string | null
  privilege: number
  cardNumber: string | null
  linkedUser: { id: string; firstName: string; lastName: string; email: string; avatarUrl: string | null; department: { name: string } | null; biometricId: string | null } | null
}

interface HrmsEmployee {
  id: string
  firstName: string
  lastName: string
  email: string
  avatarUrl: string | null
  department: { id: string; name: string } | null
  biometricId: string | null
}

function EnrolledUsersTab({ deviceId }: { deviceId: string }) {
  const { toast } = useToast()
  const [users, setUsers] = useState<EnrolledUser[]>([])
  const [employees, setEmployees] = useState<HrmsEmployee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [linkingPin, setLinkingPin] = useState<string | null>(null)
  const [selectedEmployee, setSelectedEmployee] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [enrolledRes, employeeRes] = await Promise.all([
        apiClient.getDeviceEnrolledUsers(deviceId),
        apiClient.getUnlinkedBiometricEmployees(),
      ])
      if (enrolledRes.success) setUsers(enrolledRes.data ?? [])
      else setError(enrolledRes.message || 'Failed to load enrolled users')
      if (employeeRes.success) setEmployees(employeeRes.data ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [deviceId])

  useEffect(() => { load() }, [load])

  const handleLink = async (pin: string) => {
    const employeeId = selectedEmployee[pin]
    if (!employeeId) return
    setSaving(pin)
    const res = await apiClient.linkBiometricEmployee(employeeId, pin)
    setSaving(null)
    if (res.success) {
      toast({ title: 'Linked', description: `Employee linked to PIN ${pin}` })
      setLinkingPin(null)
      load()
    } else {
      toast({ title: 'Link failed', description: res.message, variant: 'destructive' })
    }
  }

  const handleUnlink = async (userId: string, pin: string) => {
    setSaving(pin)
    const res = await apiClient.unlinkBiometricEmployee(userId)
    setSaving(null)
    if (res.success) {
      toast({ title: 'Unlinked', description: `PIN ${pin} unlinked from employee` })
      load()
    } else {
      toast({ title: 'Unlink failed', description: res.message, variant: 'destructive' })
    }
  }

  // All employees: unlinked ones + the ones already linked to this device (for display)
  const allEmployeesForSelect = [
    ...employees,
    ...users.filter(u => u.linkedUser).map(u => u.linkedUser as HrmsEmployee),
  ]
  const uniqueEmployees = Array.from(new Map(allEmployeesForSelect.map(e => [e.id, e])).values())

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <UserIcon className="h-4 w-4" />Device Enrolled Users
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Users stored on the device. Link each PIN to an HRMS employee to track attendance.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1 text-xs h-8">
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="divide-y">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4">
                  <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32 rounded" />
                    <Skeleton className="h-3 w-20 rounded" />
                  </div>
                  <Skeleton className="h-8 w-20 rounded" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="py-10 text-center space-y-2">
              <XCircle className="h-8 w-8 mx-auto text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" onClick={load} className="gap-1 text-xs">
                <RefreshCw className="h-3 w-3" />Retry
              </Button>
            </div>
          ) : users.length === 0 ? (
            <div className="py-12 text-center">
              <UserIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-30" />
              <p className="text-sm font-medium text-muted-foreground">No enrolled users found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Edit a user on the device or click <span className="font-medium">Re-import Enrolled Users</span> in the Console tab.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {users.map(u => (
                <div key={u.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted/30 transition-colors">
                  {/* Avatar */}
                  <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0 text-xs font-bold text-foreground/70">
                    {u.linkedUser
                      ? `${u.linkedUser.firstName[0]}${u.linkedUser.lastName[0]}`
                      : u.pin}
                  </div>

                  {/* PIN + device name + linked employee */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                        PIN {u.pin}
                      </span>
                      {u.name && u.name !== `PIN ${u.pin}` && (
                        <span className="text-xs text-muted-foreground italic">{u.name}</span>
                      )}
                      {u.linkedUser ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                          <Link2 className="h-3 w-3" />Linked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Unlink className="h-3 w-3" />Not linked
                        </span>
                      )}
                    </div>
                    {u.linkedUser && (
                      <p className="text-sm font-medium mt-0.5">
                        {u.linkedUser.firstName} {u.linkedUser.lastName}
                        <span className="text-xs text-muted-foreground font-normal ml-2">{u.linkedUser.email}</span>
                      </p>
                    )}
                    {u.linkedUser?.department && (
                      <p className="text-xs text-muted-foreground mt-0.5">{u.linkedUser.department.name}</p>
                    )}

                    {/* Inline link selector */}
                    {linkingPin === u.pin && !u.linkedUser && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <Select
                          value={selectedEmployee[u.pin] ?? ''}
                          onValueChange={v => setSelectedEmployee(prev => ({ ...prev, [u.pin]: v }))}
                        >
                          <SelectTrigger className="h-8 text-xs w-64">
                            <SelectValue placeholder="Select employee…" />
                          </SelectTrigger>
                          <SelectContent>
                            {uniqueEmployees.filter(e => !e.biometricId || e.biometricId === u.pin).map(e => (
                              <SelectItem key={e.id} value={e.id}>
                                <div className="flex flex-col">
                                  <span className="font-medium">{e.firstName} {e.lastName}</span>
                                  <span className="text-xs text-muted-foreground">{e.email}{e.department ? ` · ${e.department.name}` : ''}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button size="sm" className="h-8 text-xs gap-1"
                          disabled={!selectedEmployee[u.pin] || saving === u.pin}
                          onClick={() => handleLink(u.pin)}>
                          {saving === u.pin ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Link2 className="h-3 w-3" />}
                          {saving === u.pin ? 'Linking…' : 'Confirm Link'}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs"
                          onClick={() => setLinkingPin(null)}>
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Action button */}
                  <div className="shrink-0">
                    {u.linkedUser ? (
                      <Button size="sm" variant="outline" className="h-8 text-xs gap-1 text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950"
                        disabled={saving === u.pin}
                        onClick={() => handleUnlink(u.linkedUser!.id, u.pin)}>
                        {saving === u.pin ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Unlink className="h-3 w-3" />}
                        Unlink
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="h-8 text-xs gap-1"
                        onClick={() => { setLinkingPin(linkingPin === u.pin ? null : u.pin) }}>
                        <Link2 className="h-3 w-3" />
                        {linkingPin === u.pin ? 'Cancel' : 'Link'}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
