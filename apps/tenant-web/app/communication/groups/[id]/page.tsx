"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/api"
import Link from "next/link"
import {
  ArrowLeft,
  Send,
  MessagesSquare,
  Search,
  Plus,
  ChevronRight,
  Users,
  MoreHorizontal,
  CheckCheck,
} from "lucide-react"
import { useEmployees } from "@/lib/hooks/use-employees"
import { canCreateGroup } from "@/lib/communication"
import { BrandSpinner } from "@/components/ui/brand-spinner"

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

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
}

function fmtDay(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return "Today"
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday"
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
}

function channelIcon(type: string) {
  if (type === "DEPARTMENT") return "🏢"
  if (type === "PROJECT") return "📁"
  return "#"
}

// ── Types ──────────────────────────────────────────────────────────────────────

type Thread = {
  peerId: string
  peer: { id: string; firstName: string; lastName: string }
  lastMessage: { content: string; createdAt: string; senderId: string }
  unreadCount: number
}

// ── Sidebar items ─────────────────────────────────────────────────────────────

function DmSidebarItem({ dm, userId }: { dm: Thread; userId: string }) {
  const name = `${dm.peer.firstName} ${dm.peer.lastName}`.trim()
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
          <span className="text-[10px] text-muted-foreground flex-shrink-0">{timeAgo(dm.lastMessage.createdAt)}</span>
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {dm.lastMessage.senderId === userId ? "You: " : ""}
          {dm.lastMessage.content.slice(0, 40)}{dm.lastMessage.content.length > 40 ? "…" : ""}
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

function GroupSidebarItem({ g, active }: { g: any; active: boolean }) {
  return (
    <Link
      href={`/communication/groups/${g.id}`}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
        active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent"
      }`}
    >
      <div className="h-9 w-9 flex-shrink-0 rounded-lg bg-muted flex items-center justify-center text-base">
        {channelIcon(g.channelType ?? "CUSTOM")}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{g.name}</p>
        <p className="text-xs text-muted-foreground capitalize">
          {(g.channelType ?? "custom").toLowerCase()} · {g.members?.length ?? 0} members
        </p>
      </div>
      <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0" />
    </Link>
  )
}

// ── Group message bubble ───────────────────────────────────────────────────────

function GroupMessageBubble({ msg, isOwn, showSender }: { msg: any; isOwn: boolean; showSender: boolean }) {
  const senderName = msg.sender
    ? `${msg.sender.firstName} ${msg.sender.lastName}`.trim()
    : "Unknown"

  return (
    <div className={`flex gap-3 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      <div className="flex-shrink-0 self-end">
        {!isOwn && showSender ? (
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
              {initials(senderName)}
            </AvatarFallback>
          </Avatar>
        ) : (
          <div className="h-8 w-8" />
        )}
      </div>

      <div className={`flex flex-col gap-1 max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}>
        {!isOwn && showSender && (
          <span className="text-xs font-medium text-muted-foreground px-1">{senderName}</span>
        )}
        <div
          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${
            isOwn
              ? "bg-primary text-primary-foreground rounded-tr-sm"
              : "bg-muted text-foreground rounded-tl-sm border border-border"
          }`}
        >
          {msg.content}
        </div>
        <div className={`flex items-center gap-1.5 px-1 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
          <span className="text-[10px] text-muted-foreground">{fmtTime(msg.createdAt)}</span>
          {isOwn && msg.readReceipts?.length > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-primary">
              <CheckCheck className="h-3 w-3" />
              {msg.readReceipts.length}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Members panel ─────────────────────────────────────────────────────────────

function MembersPanel({ group }: { group: any }) {
  return (
    <aside className="w-60 flex-shrink-0 border-l border-border bg-sidebar flex flex-col">
      <div className="px-4 pt-5 pb-3 flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">Members</span>
        <Badge className="ml-auto bg-muted text-muted-foreground text-[10px]">
          {group.members?.length ?? 0}
        </Badge>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {(group.members ?? []).map((m: any) => {
          const u = m.user ?? {}
          const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "Unknown"
          return (
            <div key={m.userId ?? m.id} className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-secondary text-secondary-foreground text-[10px]">
                  {initials(name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{name}</p>
                {m.role === "admin" && (
                  <p className="text-[9px] text-primary">admin</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function GroupChatPage() {
  const params = useParams<{ id: string }>()
  const groupId = params.id
  const user = useUser()
  const router = useRouter()

  const [text, setText] = useState("")
  const [group, setGroup] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [sidebarQuery, setSidebarQuery] = useState("")
  const [err, setErr] = useState<string | null>(null)
  const [loadingMessages, setLoadingMessages] = useState(true)
  const [showMembers, setShowMembers] = useState(false)

  // Scroll container ref — scroll controlled directly, not via child ref
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const { data: employees = [] } = useEmployees({ limit: 300 })

  // Load sidebar data
  useEffect(() => {
    void apiClient.listCommunicationThreads().then((r) => {
      if (r.success && Array.isArray(r.data)) setThreads(r.data as Thread[])
    })
    void apiClient.getCommunicationGroups().then((r) => {
      if (r.success && Array.isArray(r.data)) setGroups(r.data)
    })
  }, [])

  const loadGroup = useCallback(() => {
    if (!groupId) return
    void apiClient.getCommunicationGroup(groupId).then((r) => {
      if (r.success && r.data) setGroup(r.data)
      else setErr(r.message || "Could not load channel")
    })
  }, [groupId])

  const loadMessages = useCallback((opts?: { skipMark?: boolean }) => {
    if (!groupId) return
    void apiClient.getGroupMessages(groupId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setMessages(r.data)
        if (!opts?.skipMark) {
          void apiClient.markGroupChannelRead(groupId)
            .then(() => apiClient.getGroupMessages(groupId, 1, 200))
            .then((r2) => { if (r2.success && Array.isArray(r2.data)) setMessages(r2.data) })
            .catch(() => null)
        }
      } else if (!r.success) setErr(r.message || "Could not load messages")
    }).finally(() => setLoadingMessages(false))
  }, [groupId])

  useEffect(() => {
    setLoadingMessages(true)
    loadGroup()
    loadMessages()
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadMessages({ skipMark: true })
    }, 3000)
    return () => clearInterval(id)
  }, [loadGroup, loadMessages])

  // Scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [messages])

  const onSend = () => {
    if (!user || !text.trim() || !groupId) return
    const optimistic = {
      id: `opt-${Date.now()}`,
      content: text.trim(),
      senderId: user.id,
      sender: { firstName: "", lastName: "", id: user.id },
      createdAt: new Date().toISOString(),
      readReceipts: [],
    }
    setMessages((prev) => [...prev, optimistic])
    setText("")
    void apiClient
      .sendCommunicationMessage({ content: optimistic.content, groupId })
      .then((r) => {
        if (r.success) loadMessages({ skipMark: true })
        else {
          setErr(r.message || "Send failed")
          setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
        }
      })
      .catch(() => {
        setErr("Send failed")
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
      })
  }

  const messagesByDay = useMemo(() => {
    const map: { date: string; messages: any[] }[] = []
    for (const m of messages) {
      const day = fmtDay(m.createdAt)
      const last = map[map.length - 1]
      if (last && last.date === day) last.messages.push(m)
      else map.push({ date: day, messages: [m] })
    }
    return map
  }, [messages])

  const channelTitle = group?.name ?? groupId
  const channelHint =
    group?.channelType === "DEPARTMENT" ? "Department channel"
      : group?.channelType === "PROJECT" ? "Project channel"
      : "Group channel"

  const filteredDMs = threads.filter((d) => {
    if (!sidebarQuery.trim()) return true
    return `${d.peer.firstName} ${d.peer.lastName}`.toLowerCase().includes(sidebarQuery.toLowerCase())
  })
  const filteredGroups = groups.filter((g) => {
    if (!sidebarQuery.trim()) return true
    return (g.name as string).toLowerCase().includes(sidebarQuery.toLowerCase())
  })

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-xl border border-border shadow-sm bg-card">

      {/* ── Left Sidebar ─────────────────────────────────────────────────── */}
      <aside className="w-72 flex-shrink-0 flex flex-col border-r border-border bg-sidebar">
        <div className="px-4 pt-5 pb-3 flex items-center gap-2">
          <MessagesSquare className="h-5 w-5 text-primary" />
          <h1 className="text-base font-semibold text-foreground">Messages</h1>
        </div>
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              placeholder="Search…"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              className="w-full h-8 rounded-lg bg-background border border-border pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-5">
          <div>
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Direct Messages</span>
              <button
                onClick={() => router.push("/communication")}
                className="h-5 w-5 rounded flex items-center justify-center hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-accent-foreground transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {filteredDMs.map((dm) => (
              <DmSidebarItem key={dm.peerId} dm={dm} userId={user?.id ?? ""} />
            ))}
          </div>
          <div>
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Channels</span>
              {user && canCreateGroup(user) && (
                <button
                  onClick={() => router.push("/communication/groups/new")}
                  className="h-5 w-5 rounded flex items-center justify-center hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-accent-foreground transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {filteredGroups.map((g) => (
              <GroupSidebarItem key={g.id} g={g} active={g.id === groupId} />
            ))}
          </div>
        </div>
      </aside>

      {/* ── Chat panel ───────────────────────────────────────────────────── */}
      {/* min-h-0 is CRITICAL: prevents flex children from overflowing the container */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">

        {/* Header */}
        <header className="flex-shrink-0 h-14 flex items-center justify-between px-5 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <Link href="/communication" className="text-muted-foreground hover:text-foreground transition-colors mr-1">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center text-xl">
              {channelIcon(group?.channelType ?? "CUSTOM")}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{channelTitle}</p>
              <p className="text-xs text-muted-foreground">
                {channelHint}
                {group?.department?.name ? ` · ${group.department.name}` : ""}
                {group?.project?.name ? ` · ${group.project.name}` : ""}
                {" · "}{group?.members?.length ?? 0} members
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowMembers((v) => !v)}
            className={`h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs transition-colors ${
              showMembers
                ? "bg-muted text-foreground"
                : "hover:bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Members</span>
          </button>
        </header>

        {/* Messages — the only scrolling region; min-h-0 makes flex shrinking work */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-5 py-4 bg-background"
        >
          {loadingMessages ? (
            <div className="flex items-center justify-center h-full">
              <BrandSpinner />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
              <div className="h-16 w-16 rounded-2xl bg-muted border border-border flex items-center justify-center text-3xl">
                {channelIcon(group?.channelType ?? "CUSTOM")}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Welcome to <span className="text-primary">#{channelTitle}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">This is the beginning of the channel. Say hello!</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {messagesByDay.map(({ date, messages: dayMsgs }) => (
                <div key={date}>
                  {/* Day divider */}
                  <div className="flex items-center gap-3 py-3">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-[10px] font-medium text-muted-foreground px-2">{date}</span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                  <div className="space-y-2">
                    {dayMsgs.map((m, i) => {
                      const isOwn = m.senderId === user?.id
                      const prevMsg = dayMsgs[i - 1]
                      const showSender = !prevMsg || prevMsg.senderId !== m.senderId
                      return (
                        <GroupMessageBubble key={m.id} msg={m} isOwn={isOwn} showSender={showSender} />
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {err && (
          <div className="flex-shrink-0 px-5 py-2 text-xs text-destructive bg-destructive/10 border-t border-destructive/20">
            {err}
          </div>
        )}

        {/* Input */}
        <div className="flex-shrink-0 px-5 py-4 border-t border-border bg-card">
          <div className="flex items-end gap-3 bg-muted border border-border rounded-xl px-4 py-3 focus-within:border-ring transition-all">
            <textarea
              rows={1}
              placeholder={`Message #${channelTitle}…`}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                e.target.style.height = "auto"
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  onSend()
                }
              }}
              className="flex-1 bg-transparent resize-none text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
              style={{ minHeight: "20px" }}
            />
            <button
              onClick={onSend}
              disabled={!text.trim()}
              className="h-8 w-8 flex-shrink-0 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all"
            >
              <Send className="h-4 w-4 text-primary-foreground" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground mt-2 px-1">
            <kbd className="font-mono">Enter</kbd> to send · <kbd className="font-mono">Shift+Enter</kbd> for new line
          </p>
        </div>
      </div>

      {/* ── Right Members Panel ───────────────────────────────────────────── */}
      {showMembers && group && <MembersPanel group={group} />}
    </div>
  )
}
