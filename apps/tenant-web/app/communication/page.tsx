"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { canCreateGroup } from "@/lib/communication"
import { useEmployees } from "@/lib/hooks/use-employees"
import { apiClient } from "@/lib/api"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import {
  MessageCircle,
  Plus,
  Search,
  Hash,
  MessagesSquare,
  ChevronRight,
} from "lucide-react"
import { useRouter } from "next/navigation"

// ── Types ──────────────────────────────────────────────────────────────────────

type Thread = {
  peerId: string
  peer: { id: string; firstName: string; lastName: string; avatar?: string | null }
  lastMessage: { content: string; createdAt: string; senderId: string }
  unreadCount: number
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return "now"
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

function channelIcon(type: string) {
  if (type === "DEPARTMENT") return "🏢"
  if (type === "PROJECT") return "📁"
  return "#"
}

// ── Sidebar Items ─────────────────────────────────────────────────────────────

function DmItem({ dm, userId }: { dm: Thread; userId: string }) {
  const name = `${dm.peer.firstName} ${dm.peer.lastName}`.trim() || dm.peerId
  return (
    <Link
      href={`/communication/direct/${dm.peerId}`}
      className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-sidebar-accent transition-colors"
    >
      <div className="relative flex-shrink-0">
        <Avatar className="h-9 w-9">
          <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-sm font-medium text-foreground truncate">{name}</span>
          <span className="text-[10px] text-muted-foreground flex-shrink-0">
            {timeAgo(dm.lastMessage.createdAt)}
          </span>
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {dm.lastMessage.senderId === userId ? "You: " : ""}
          {dm.lastMessage.content.slice(0, 45)}
          {dm.lastMessage.content.length > 45 ? "…" : ""}
        </p>
      </div>
      {dm.unreadCount > 0 && (
        <Badge className="bg-primary text-primary-foreground text-[10px] min-w-[18px] px-1.5 rounded-full flex-shrink-0">
          {dm.unreadCount}
        </Badge>
      )}
    </Link>
  )
}

function GroupItem({ g }: { g: any }) {
  const type = g.channelType ?? "CUSTOM"
  return (
    <Link
      href={`/communication/groups/${g.id}`}
      className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-sidebar-accent transition-colors"
    >
      <div className="h-9 w-9 flex-shrink-0 rounded-lg bg-muted flex items-center justify-center text-base">
        {channelIcon(type)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{g.name}</p>
        <p className="text-xs text-muted-foreground capitalize">
          {type.toLowerCase()} · {g.members?.length ?? 0} members
        </p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0" />
    </Link>
  )
}

// ── New DM Dialog ─────────────────────────────────────────────────────────────

function NewDmDialog({ open, onClose, choices }: { open: boolean; onClose: () => void; choices: any[] }) {
  const router = useRouter()
  const [pick, setPick] = useState("")
  const [q, setQ] = useState("")

  const filtered = choices.filter((e) => {
    if (!q.trim()) return true
    return `${e.firstName} ${e.lastName}`.toLowerCase().includes(q.toLowerCase())
  })

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>New direct message</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search teammates…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="max-h-56 overflow-y-auto rounded-lg border divide-y">
            {filtered.map((e: any) => {
              const name = `${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setPick(e.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-muted transition-colors ${pick === e.id ? "bg-muted" : ""}`}
                >
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium flex-1 truncate">{name}</span>
                  {pick === e.id && <span className="text-xs text-primary">Selected</span>}
                </button>
              )
            })}
            {filtered.length === 0 && (
              <p className="px-4 py-6 text-sm text-muted-foreground text-center">No teammates found</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!pick}
            onClick={() => { if (pick) router.push(`/communication/direct/${pick}`); onClose() }}
          >
            Open chat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function CommunicationHome() {
  const user = useUser()
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [dmOpen, setDmOpen] = useState(false)

  const { data: allEmployees = [] } = useEmployees({ limit: 200 })

  useEffect(() => {
    let pending = 2
    const done = () => { if (--pending <= 0) setLoading(false) }
    void apiClient.listCommunicationThreads().then((r) => {
      if (r.success && Array.isArray(r.data)) setThreads(r.data as Thread[])
    }).finally(done)
    void apiClient.getCommunicationGroups().then((r) => {
      if (r.success && Array.isArray(r.data)) setGroups(r.data)
    }).finally(done)
  }, [])

  const dmChoices = useMemo(
    () => allEmployees.filter((e: any) => e.id !== user?.id),
    [allEmployees, user?.id]
  )

  const filteredDMs = threads.filter((d) => {
    if (!query.trim()) return true
    return `${d.peer.firstName} ${d.peer.lastName}`.toLowerCase().includes(query.toLowerCase())
  })

  const filteredGroups = groups.filter((g) => {
    if (!query.trim()) return true
    return (g.name as string).toLowerCase().includes(query.toLowerCase())
  })

  const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0)

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-xl border border-border shadow-sm bg-card">

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className="w-72 flex-shrink-0 flex flex-col border-r border-border bg-sidebar">

        {/* Header */}
        <div className="px-4 pt-5 pb-3 flex items-center gap-2">
          <MessagesSquare className="h-5 w-5 text-primary" />
          <h1 className="text-base font-semibold text-foreground">Messages</h1>
          {totalUnread > 0 && (
            <Badge className="bg-primary text-primary-foreground text-[10px] h-5 px-1.5 rounded-full ml-auto">
              {totalUnread}
            </Badge>
          )}
        </div>

        {/* Search */}
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-8 rounded-lg bg-background border border-border pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-5">
          {loading ? (
            <div className="flex justify-center pt-8"><BrandSpinner /></div>
          ) : (
            <>
              {/* DMs */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Direct Messages
                  </span>
                  <button
                    onClick={() => setDmOpen(true)}
                    className="h-5 w-5 rounded flex items-center justify-center hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-accent-foreground transition-colors"
                    title="New DM"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {filteredDMs.length === 0 ? (
                  <button
                    onClick={() => setDmOpen(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent transition-colors text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Start a conversation
                  </button>
                ) : (
                  filteredDMs.map((dm) => (
                    <DmItem key={dm.peerId} dm={dm} userId={user?.id ?? ""} />
                  ))
                )}
              </div>

              {/* Channels */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Channels
                  </span>
                  {user && canCreateGroup(user) && (
                    <button
                      onClick={() => router.push("/communication/groups/new")}
                      className="h-5 w-5 rounded flex items-center justify-center hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-accent-foreground transition-colors"
                      title="New channel"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {filteredGroups.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-muted-foreground">No channels yet</p>
                ) : (
                  filteredGroups.map((g) => <GroupItem key={g.id} g={g} />)
                )}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* ── Empty state main area ─────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-8 bg-background">
        <div className="h-20 w-20 rounded-2xl bg-muted flex items-center justify-center border border-border">
          <MessagesSquare className="h-9 w-9 text-muted-foreground" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground">Select a conversation</h2>
          <p className="text-sm text-muted-foreground max-w-xs">
            Choose a direct message or channel from the sidebar, or start a new conversation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => setDmOpen(true)} className="gap-2">
            <MessageCircle className="h-4 w-4" />
            New message
          </Button>
          {user && canCreateGroup(user) && (
            <Button variant="outline" onClick={() => router.push("/communication/groups/new")} className="gap-2">
              <Hash className="h-4 w-4" />
              New channel
            </Button>
          )}
        </div>
      </main>

      <NewDmDialog open={dmOpen} onClose={() => setDmOpen(false)} choices={dmChoices} />
    </div>
  )
}
