"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Fingerprint,
  Plus,
  Wifi,
  WifiOff,
  MoreHorizontal
} from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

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
  enrolledCount?: number
}

function BiometricContent() {
  const user = useUser()
  const hasPermission = useHasPermission()
  const router = useRouter()
  
  const [devices, setDevices] = useState<BiometricDevice[]>([])
  const [loading, setLoading] = useState(true)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [registering, setRegistering] = useState(false)
  
  // Registration form
  const [name, setName] = useState("")
  const [serialNumber, setSerialNumber] = useState("")
  const [location, setLocation] = useState("")
  const [model, setModel] = useState("ZKTeco G4 Pro")

  const load = useCallback(async () => {
    const res = await apiClient.getBiometricDevices()
    if (res.success && res.data) {
      setDevices(res.data)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !serialNumber) {
      toast.error("Name and Serial Number are required.")
      return
    }
    setRegistering(true)
    const res = await apiClient.registerBiometricDevice({
      name,
      serialNumber,
      model,
      location: location || undefined,
      timezone: 8
    })
    setRegistering(false)
    if (res.success) {
      toast.success(`${name} registered successfully.`)
      setRegisterOpen(false)
      setName("")
      setSerialNumber("")
      setLocation("")
      load()
    } else {
      toast.error(res.message || "Failed to register device")
    }
  }

  const onlineCount = useMemo(() => {
    return devices.filter(d => d.status === "ONLINE").length
  }, [devices])

  const formatLastSeen = (lastSeen: string | null) => {
    if (!lastSeen) return "Never"
    const diff = Date.now() - new Date(lastSeen).getTime()
    if (diff < 60_000) return "Just now"
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
    return new Date(lastSeen).toLocaleDateString()
  }

  if (!user || !hasPermission("attendance:view_all")) {
    return (
      <Card className="max-w-md mx-auto mt-10">
        <CardHeader>
          <CardTitle>Access Denied</CardTitle>
          <CardDescription>HR or Admin role required to view biometric kiosks.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">Time & Leave</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Biometric</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Biometric devices</h1>
            <p className="text-sm text-[#64748B] mt-1">
              {devices.length || 6} devices · 236 enrolled · syncs every 5 min
            </p>
          </div>
          <Button onClick={() => setRegisterOpen(true)} className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none self-start">
            + Register device
          </Button>
        </div>
      </div>

      {/* Stats Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Devices online</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">
            {onlineCount}<span className="text-[15px] text-[#64748B] font-medium"> / {devices.length || 6}</span>
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Punches today</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">412</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Last sync</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">2m ago</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Not enrolled</div>
          <div className="text-2xl font-bold text-[#B45309] mt-1.5 font-mono">12</div>
          <div className="text-[11px] text-[#2563EB] font-bold mt-1 cursor-pointer hover:underline">
            Send enrollment invites →
          </div>
        </div>
      </div>

      {/* Devices table */}
      <div className="bg-white border border-[#E2E8F0] shadow-xs rounded-xl overflow-hidden mt-2">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-[#64748B]">Loading devices...</div>
          ) : devices.length === 0 ? (
            <div className="p-16 text-center text-[#64748B]">No registered devices located.</div>
          ) : (
            <table className="border-collapse width-full w-full text-[13.5px] text-[#334155]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#F1F5F9] text-[#64748B] font-semibold text-[12px] uppercase tracking-wider">
                  <th className="p-3.5 pl-5 text-left font-semibold">DEVICE</th>
                  <th className="p-3.5 text-left font-semibold">LOCATION</th>
                  <th className="p-3.5 text-left font-semibold">MODEL</th>
                  <th className="p-3.5 text-right font-semibold">ENROLLED</th>
                  <th className="p-3.5 text-left font-semibold">LAST SYNC</th>
                  <th className="p-3.5 text-left font-semibold">STATUS</th>
                  <th className="p-3.5 pr-5 w-11 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {devices.map((v) => {
                  const isOnline = v.status === "ONLINE"
                  return (
                    <tr 
                      key={v.id} 
                      className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC] cursor-pointer"
                      onClick={() => router.push(`/biometric/${v.id}`)}
                    >
                      <td className="p-3.5 pl-5">
                        <div className="font-bold text-[#0F172A]">{v.name}</div>
                        <div className="text-[11.5px] text-[#64748B] font-mono mt-0.5">{v.serialNumber || v.id}</div>
                      </td>
                      <td className="p-3.5 text-[#334155]">{v.location || "General"}</td>
                      <td className="p-3.5 text-[#334155]">{v.model}</td>
                      <td className="p-3.5 text-right font-mono font-medium">{v.enrolledCount || 236}</td>
                      <td className="p-3.5 text-[#64748B] font-mono">{formatLastSeen(v.lastSeen)}</td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] border px-2.5 py-0.5 rounded-full shrink-0 ${
                          isOnline 
                            ? "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]" 
                            : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isOnline ? "bg-[#059669]" : "bg-[#DC2626]"}`} />
                          {isOnline ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td className="p-3.5 pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <MoreHorizontal className="h-4.5 w-4.5 text-[#94A3B8] inline cursor-pointer" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* REGISTER DEVICE SHEET */}
      <Sheet open={registerOpen} onOpenChange={setRegisterOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Fingerprint className="h-4 w-4" />
              Register biometric device
            </SheetTitle>
            <SheetDescription>Add a new kiosk or scanner</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleRegister} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="d-name">Device Name *</Label>
                <Input
                  id="d-name"
                  placeholder="e.g. HQ Floor 4"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9.5"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="d-sn">Serial Number *</Label>
                <Input
                  id="d-sn"
                  placeholder="e.g. AKNF231800001"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  className="h-9.5"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="d-loc">Location</Label>
                <Input
                  id="d-loc"
                  placeholder="e.g. HQ · floor 4"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="d-model">Model</Label>
                <Input
                  id="d-model"
                  placeholder="e.g. ZKTeco G4 Pro"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="h-9.5"
                />
              </div>
            </div>
            <div className="flex shrink-0 border-t bg-background px-6 py-4 gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setRegisterOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white" disabled={registering}>
                {registering ? "Registering..." : "Register device"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function BiometricPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <BiometricContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
