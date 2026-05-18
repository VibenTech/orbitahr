"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { canCreateGroup } from "@/lib/communication"
import { apiClient } from "@/lib/api"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, Hash, Search, Users, Check } from "lucide-react"
import { useEmployees } from "@/lib/hooks/use-employees"

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

export default function NewGroupPage() {
  const user = useUser()
  const router = useRouter()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const { data: employees = [] } = useEmployees({ limit: 300 })

  if (user && !canCreateGroup(user)) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <div className="text-center space-y-3">
          <div className="h-16 w-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto">
            <Users className="h-7 w-7 text-white/30" />
          </div>
          <p className="text-sm text-white/50">Only administrators and managers can create groups.</p>
          <Button variant="ghost" asChild className="text-violet-400 hover:text-violet-300">
            <Link href="/communication">← Back to messages</Link>
          </Button>
        </div>
      </div>
    )
  }

  const toggle = (id: string) => setSelected((s) => ({ ...s, [id]: !s[id] }))

  const selectedCount = Object.values(selected).filter(Boolean).length

  const filteredEmployees = employees.filter((e: any) => {
    if (e.id === user?.id) return false
    if (!search.trim()) return true
    const n = `${e.firstName} ${e.lastName}`.toLowerCase()
    return n.includes(search.toLowerCase())
  })

  const onCreate = () => {
    if (!name.trim() || !user) return
    const memberIds = Object.entries(selected).filter(([, v]) => v).map(([id]) => id)
    setBusy(true)
    setErr(null)
    void apiClient
      .createCommunicationGroup({ name: name.trim(), description: description.trim() || undefined, memberIds })
      .then((r) => {
        if (r.success && r.data && typeof r.data === "object" && "id" in r.data) {
          router.push(`/communication/groups/${(r.data as { id: string }).id}`)
        } else setErr(r.message || "Could not create group")
      })
      .catch(() => setErr("Could not create group"))
      .finally(() => setBusy(false))
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-2xl border border-white/5 shadow-2xl bg-[#1a1d2e]">
      {/* Left panel — form */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex-shrink-0 h-14 flex items-center gap-3 px-5 border-b border-white/[0.06] bg-[#1a1d2e]/80">
          <Link href="/communication" className="text-white/40 hover:text-white/80 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
              <Hash className="h-4 w-4 text-violet-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white leading-tight">Create a channel</p>
              <p className="text-xs text-white/40">Channels are where teams communicate</p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {err && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-400">
              {err}
            </div>
          )}

          {/* Channel name */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-white/50 uppercase tracking-widest">Channel name</Label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30 font-medium">#</span>
              <Input
                id="new-group-name"
                value={name}
                onChange={(e) => setName(e.target.value.replace(/\s+/g, "-").toLowerCase())}
                placeholder="e.g. engineering-announcements"
                className="pl-7 bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/30 focus-visible:ring-violet-500/50"
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-white/50 uppercase tracking-widest">
              Description <span className="text-white/25 normal-case font-normal">(optional)</span>
            </Label>
            <Input
              id="new-group-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's this channel about?"
              className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/30 focus-visible:ring-violet-500/50"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={onCreate}
              disabled={busy || !name.trim()}
              className="bg-violet-600 hover:bg-violet-500 text-white gap-2 rounded-xl"
            >
              <Hash className="h-4 w-4" />
              {busy ? "Creating…" : "Create channel"}
            </Button>
            <Button variant="ghost" asChild className="text-white/50 hover:text-white hover:bg-white/5 rounded-xl">
              <Link href="/communication">Cancel</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Right panel — member picker */}
      <aside className="w-80 flex-shrink-0 border-l border-white/[0.06] bg-[#161826] flex flex-col">
        <div className="px-4 pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-violet-400" />
            <span className="text-sm font-semibold text-white">Add members</span>
          </div>
          {selectedCount > 0 && (
            <Badge className="bg-violet-500/80 text-white text-[10px] px-2">
              {selectedCount} selected
            </Badge>
          )}
        </div>

        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/30" />
            <input
              placeholder="Search teammates…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 rounded-lg bg-white/5 border border-white/10 pl-8 pr-3 text-xs text-white/80 placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {filteredEmployees.length === 0 ? (
            <p className="text-center text-sm text-white/30 py-8">No teammates found</p>
          ) : (
            <div className="space-y-0.5">
              {filteredEmployees.map((e: any) => {
                const fullName = `${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email
                const isSelected = !!selected[e.id]
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => toggle(e.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                      isSelected ? "bg-violet-500/15 ring-1 ring-violet-500/30" : "hover:bg-white/5"
                    }`}
                  >
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarFallback className="bg-gradient-to-br from-slate-600 to-slate-700 text-white text-xs">
                        {initials(fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white/90 truncate">{fullName}</p>
                      {e.position && (
                        <p className="text-xs text-white/40 truncate">{e.position}</p>
                      )}
                    </div>
                    <div className={`h-5 w-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-all ${
                      isSelected
                        ? "bg-violet-500 border-violet-500"
                        : "border-white/20"
                    }`}>
                      {isSelected && <Check className="h-3 w-3 text-white" />}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
