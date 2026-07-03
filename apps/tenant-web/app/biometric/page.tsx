"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/hooks/use-toast"
import {
  Fingerprint, Plus, Wifi, WifiOff, Settings, ChevronRight,
  Activity, Clock, MapPin, RefreshCw,
} from "lucide-react"

interface BiometricDevice {
  id: string
  name: string
  serialNumber: string
  model: string
  location: string | null
  status: "ONLINE" | "OFFLINE" | "SYNCING"
  lastSeen: string | null
  ipAddress: string | null
  isActive: boolean
  firmware: string | null
  pushVersion: string | null
  createdAt: string
}

function StatusBadge({ status }: { status: BiometricDevice["status"] }) {
  if (status === "ONLINE") return <Badge className="bg-green-500 hover:bg-green-600 text-white gap-1"><Wifi className="h-3 w-3" />Online</Badge>
  if (status === "SYNCING") return <Badge className="bg-blue-500 hover:bg-blue-600 text-white gap-1"><RefreshCw className="h-3 w-3 animate-spin" />Syncing</Badge>
  return <Badge variant="secondary" className="gap-1"><WifiOff className="h-3 w-3" />Offline</Badge>
}

function formatLastSeen(lastSeen: string | null): string {
  if (!lastSeen) return "Never"
  const diff = Date.now() - new Date(lastSeen).getTime()
  if (diff < 60_000) return "Just now"
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return new Date(lastSeen).toLocaleDateString()
}

export default function BiometricPage() {
  const user = useUser()
  const hasPermission = useHasPermission()
  const router = useRouter()
  const { toast } = useToast()

  const [devices, setDevices] = useState<BiometricDevice[]>([])
  const [loading, setLoading] = useState(true)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [form, setForm] = useState({
    name: "", serialNumber: "", commKey: "", model: "ZKTeco SenseFace 2A", location: "", timezone: 8,
  })

  const load = useCallback(async () => {
    const res = await apiClient.getBiometricDevices()
    if (res.success && res.data) setDevices(res.data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // Auto-refresh every 30 s to update online/offline status
  useEffect(() => {
    const t = setInterval(load, 30_000)
    return () => clearInterval(t)
  }, [load])

  const handleRegister = async () => {
    if (!form.name || !form.serialNumber) {
      toast({ title: "Name and Serial Number are required", variant: "destructive" })
      return
    }
    setRegistering(true)
    const res = await apiClient.registerBiometricDevice({
      name: form.name,
      serialNumber: form.serialNumber,
      commKey: form.commKey || undefined,
      model: form.model || undefined,
      location: form.location || undefined,
      timezone: form.timezone,
    })
    setRegistering(false)
    if (res.success) {
      toast({ title: "Device registered", description: `${form.name} has been added.` })
      setRegisterOpen(false)
      setForm({ name: "", serialNumber: "", commKey: "", model: "ZKTeco SenseFace 2A", location: "", timezone: 8 })
      load()
    } else {
      toast({ title: "Registration failed", description: res.message, variant: "destructive" })
    }
  }

  if (!user || !hasPermission("attendance:view_all")) {
    return (
      <Card><CardHeader><CardTitle>Access Denied</CardTitle><CardDescription>HR or Admin role required.</CardDescription></CardHeader></Card>
    )
  }

  const onlineCount = devices.filter(d => d.status === "ONLINE").length

  return (
    <div className="space-y-6 pt-2 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Fingerprint className="h-6 w-6 text-primary" />
            Biometric Devices
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage ZKTeco ADMS devices — attendance is captured automatically.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm text-muted-foreground">
            <span className="text-green-600 font-medium">{onlineCount}</span> / {devices.length} online
          </div>
          <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="h-4 w-4" />Register Device</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Register Biometric Device</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-1">
                  <Label>Device Name <span className="text-destructive">*</span></Label>
                  <Input placeholder="e.g. Main Entrance" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label>Serial Number <span className="text-destructive">*</span></Label>
                  <Input placeholder="e.g. AKNF231800001" value={form.serialNumber} onChange={e => setForm(p => ({ ...p, serialNumber: e.target.value.trim() }))} />
                  <p className="text-xs text-muted-foreground">Found in device menu → Device Info → Serial Number</p>
                </div>
                <div className="space-y-1">
                  <Label>Communication Key <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
                  <Input type="password" placeholder="Leave blank if device has no password set" value={form.commKey} onChange={e => setForm(p => ({ ...p, commKey: e.target.value }))} />
                  <p className="text-xs text-muted-foreground">Device menu → Communication → Comm Password. Leave blank to allow any key.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Model</Label>
                    <Input placeholder="ZKTeco SenseFace 2A" value={form.model} onChange={e => setForm(p => ({ ...p, model: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Timezone (UTC offset)</Label>
                    <Input type="number" min={-12} max={14} value={form.timezone} onChange={e => setForm(p => ({ ...p, timezone: parseInt(e.target.value) || 8 }))} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Location</Label>
                  <Input placeholder="e.g. Ground Floor Lobby" value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRegisterOpen(false)}>Cancel</Button>
                <Button onClick={handleRegister} disabled={registering}>
                  {registering ? "Registering…" : "Register"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Devices", value: devices.length, icon: Fingerprint },
          { label: "Online", value: onlineCount, icon: Wifi, color: "text-green-600" },
          { label: "Offline", value: devices.filter(d => d.status === "OFFLINE").length, icon: WifiOff, color: "text-muted-foreground" },
          { label: "Active", value: devices.filter(d => d.isActive).length, icon: Activity, color: "text-blue-600" },
        ].map(stat => (
          <Card key={stat.label}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className={`text-2xl font-bold ${stat.color ?? ""}`}>{stat.value}</p>
                </div>
                <stat.icon className={`h-8 w-8 opacity-20 ${stat.color ?? ""}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Device cards */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : devices.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <Fingerprint className="h-12 w-12 text-muted-foreground/40" />
            <p className="font-medium text-muted-foreground">No devices registered</p>
            <p className="text-sm text-muted-foreground/70 max-w-xs">Register your first ZKTeco device to start capturing biometric attendance automatically.</p>
            <Button onClick={() => setRegisterOpen(true)} className="mt-2 gap-2"><Plus className="h-4 w-4" />Register Device</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map(device => (
            <Card
              key={device.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => router.push(`/biometric/${device.id}`)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{device.name}</CardTitle>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{device.serialNumber}</p>
                  </div>
                  <StatusBadge status={device.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 pb-4">
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Fingerprint className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{device.model}</span>
                </div>
                {device.location && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{device.location}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>Last seen {formatLastSeen(device.lastSeen)}</span>
                </div>
                {device.ipAddress && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                    <Activity className="h-3 w-3 shrink-0" />
                    {device.ipAddress}
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <div className="flex gap-2">
                    {!device.isActive && <Badge variant="destructive" className="text-xs">Inactive</Badge>}
                    {device.firmware && <Badge variant="outline" className="text-xs font-mono">v{device.firmware}</Badge>}
                  </div>
                  <div className="flex items-center text-xs text-muted-foreground gap-1">
                    <Settings className="h-3 w-3" />
                    <span>Manage</span>
                    <ChevronRight className="h-3 w-3" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
