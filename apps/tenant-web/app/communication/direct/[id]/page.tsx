"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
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
  MessageCircle,
  Hash,
  ChevronRight,
  Phone,
  Video,
  MoreHorizontal,
  CheckCheck,
} from "lucide-react"
import { useEmployees } from "@/lib/hooks/use-employees"
import { canCreateGroup } from "@/lib/communication"
import { useRouter } from "next/navigation"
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
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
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

function DmSidebarItem({ dm, userId, active }: { dm: Thread; userId: string; active: boolean }) {
  const name = `${dm.peer.firstName} ${dm.peer.lastName}`.trim()
  return (
    <Link
      href={`/communication/direct/${dm.peerId}`}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
        active ? "bg-violet-500/20 ring-1 ring-violet-500/30" : "hover:bg-white/5"
      }`}
    >
      <div className="relative flex-shrink-0">
        <Avatar className="h-9 w-9 ring-2 ring-white/10">
          <AvatarFallback className="bg-gradient-to-br from-violet-500 to-indigo-600 text-white text-xs font-semibold">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#1a1d2e]" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-sm font-medium text-white/90 truncate">{name}</span>
          <span className="text-[10px] text-white/40 flex-shrink-0">{timeAgo(dm.lastMessage.createdAt)}</span>
        </div>
        <p className="text-xs text-white/40 truncate mt-0.5">
          {dm.lastMessage.senderId === userId ? "You: " : ""}
          {dm.lastMessage.content.slice(0, 45)}{dm.lastMessage.content.length > 45 ? "…" : ""}
        </p>
      </div>
      {dm.unreadCount > 0 && (
        <Badge className="bg-violet-500 text-white text-[10px] h-4.5 min-w-[18px] px-1.5 rounded-full flex-shrink-0">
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
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
        active ? "bg-violet-500/20 ring-1 ring-violet-500/30" : "hover:bg-white/5"
      }`}
    >
      <div className="h-9 w-9 flex-shrink-0 rounded-xl bg-white/10 flex items-center justify-center text-lg">
        {channelIcon(g.channelType ?? "CUSTOM")}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white/90 truncate">{g.name}</p>
        <p className="text-xs text-white/40 capitalize">
          {(g.channelType ?? "custom").toLowerCase()} · {g.members?.length ?? 0} members
        </p>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-white/50 transition-colors flex-shrink-0" />
    </Link>
  )
}

// ── Message bubble ─────────────────────────────────────────────────────────────

function MessageBubble({
  msg,
  isOwn,
  peerName,
  showSender,
}: {
  msg: any
  isOwn: boolean
  peerName: string
  showSender: boolean
}) {
  return (
    <div className={`flex gap-3 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      {!isOwn && (
        <div className="flex-shrink-0 self-end">
          {showSender ? (
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-gradient-to-br from-slate-500 to-slate-700 text-white text-xs">
                {initials(peerName)}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div className="h-8 w-8" />
          )}
        </div>
      )}

      <div className={`flex flex-col gap-1 max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}>
        {!isOwn && showSender && (
          <span className="text-xs font-medium text-white/50 px-1">{peerName}</span>
        )}
        <div
          className={`relative px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${
            isOwn
              ? "bg-gradient-to-br from-violet-600 to-violet-700 text-white rounded-tr-sm shadow-lg shadow-violet-900/20"
              : "bg-white/[0.07] text-white/90 rounded-tl-sm border border-white/[0.05]"
          }`}
        >
          {msg.content}
        </div>
        <div className={`flex items-center gap-1 px-1 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
          <span className="text-[10px] text-white/30">{fmtTime(msg.createdAt)}</span>
          {isOwn && msg.isRead && (
            <CheckCheck className="h-3 w-3 text-violet-400" />
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function DirectChatPage() {
  const params = useParams<{ id: string }>()
  const otherUserId = params.id
  const user = useUser()
  const router = useRouter()

  const [text, setText] = useState("")
  const [messages, setMessages] = useState<any[]>([])
  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [sidebarQuery, setSidebarQuery] = useState("")
  const [err, setErr] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(true)
  const endRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const { data: employees = [] } = useEmployees({ limit: 300 })

  const otherEmployee = useMemo(
    () => employees.find((x: any) => x.id === otherUserId),
    [employees, otherUserId]
  )
  const otherName = otherEmployee
    ? `${otherEmployee.firstName || ""} ${otherEmployee.lastName || ""}`.trim() || (otherEmployee as any).email
    : otherUserId

  // Load sidebar data
  useEffect(() => {
    void apiClient.listCommunicationThreads().then((r) => {
      if (r.success && Array.isArray(r.data)) setThreads(r.data as Thread[])
    })
    void apiClient.getCommunicationGroups().then((r) => {
      if (r.success && Array.isArray(r.data)) setGroups(r.data)
    })
  }, [])

  // Load & poll messages
  const load = useCallback(() => {
    if (!otherUserId) return
    setErr(null)
    void apiClient.getDirectMessages(otherUserId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setMessages(r.data)
        void apiClient.markDirectThreadRead(otherUserId).catch(() => null)
      } else setErr(r.message || "Could not load messages")
    }).finally(() => setLoadingMessages(false))
  }, [otherUserId])

  useEffect(() => {
    setLoadingMessages(true)
    load()
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load()
    }, 3000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const onSend = () => {
    if (!user || !text.trim() || !otherUserId || isSending) return
    const optimistic = {
      id: `opt-${Date.now()}`,
      content: text.trim(),
      senderId: user.id,
      receiverId: otherUserId,
      createdAt: new Date().toISOString(),
      isRead: false,
    }
    setMessages((prev) => [...prev, optimistic])
    setText("")
    setIsSending(true)
    void apiClient
      .sendCommunicationMessage({ content: optimistic.content, receiverId: otherUserId })
      .then((r) => {
        if (r.success) load()
        else {
          setErr(r.message || "Send failed")
          setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
        }
      })
      .catch(() => {
        setErr("Send failed")
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
      })
      .finally(() => setIsSending(false))
  }

  // Group messages by day for dividers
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

  const filteredDMs = threads.filter((d) => {
    if (!sidebarQuery.trim()) return true
    return `${d.peer.firstName} ${d.peer.lastName}`.toLowerCase().includes(sidebarQuery.toLowerCase())
  })
  const filteredGroups = groups.filter((g) => {
    if (!sidebarQuery.trim()) return true
    return (g.name as string).toLowerCase().includes(sidebarQuery.toLowerCase())
  })

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-2xl border border-white/5 shadow-2xl bg-[#1a1d2e]">

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className="w-72 flex-shrink-0 flex flex-col border-r border-white/[0.06] bg-[#161826]">
        <div className="px-4 pt-5 pb-3 flex items-center gap-2">
          <MessagesSquare className="h-5 w-5 text-violet-400" />
          <h1 className="text-base font-semibold text-white">Messages</h1>
        </div>
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/30" />
            <input
              placeholder="Search…"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              className="w-full h-8 rounded-lg bg-white/5 border border-white/10 pl-8 pr-3 text-xs text-white/80 placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-5">
          <div>
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Direct Messages</span>
              <button onClick={() => router.push("/communication")} className="h-5 w-5 rounded-md flex items-center justify-center hover:bg-white/10 text-white/30 hover:text-white/70 transition-colors">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            {filteredDMs.map((dm) => (
              <DmSidebarItem key={dm.peerId} dm={dm} userId={user?.id ?? ""} active={dm.peerId === otherUserId} />
            ))}
          </div>
          <div>
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Channels</span>
              {user && canCreateGroup(user) && (
                <button onClick={() => router.push("/communication/groups/new")} className="h-5 w-5 rounded-md flex items-center justify-center hover:bg-white/10 text-white/30 hover:text-white/70 transition-colors">
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {filteredGroups.map((g) => (
              <GroupSidebarItem key={g.id} g={g} active={false} />
            ))}
          </div>
        </div>
      </aside>

      {/* ── Chat panel ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <header className="flex-shrink-0 h-14 flex items-center justify-between px-5 border-b border-white/[0.06] bg-[#1a1d2e]/80 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Link href="/communication" className="text-white/40 hover:text-white/80 transition-colors mr-1">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="relative">
              <Avatar className="h-9 w-9 ring-2 ring-white/10">
                <AvatarFallback className="bg-gradient-to-br from-violet-500 to-indigo-600 text-white text-xs font-semibold">
                  {initials(otherName)}
                </AvatarFallback>
              </Avatar>
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#1a1d2e]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white leading-tight">{otherName}</p>
              <p className="text-xs text-emerald-400">Active now</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-white/5 text-white/40 hover:text-white/70 transition-colors">
              <Phone className="h-4 w-4" />
            </button>
            <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-white/5 text-white/40 hover:text-white/70 transition-colors">
              <Video className="h-4 w-4" />
            </button>
            <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-white/5 text-white/40 hover:text-white/70 transition-colors">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
          {loadingMessages ? (
            <div className="flex items-center justify-center h-full">
              <BrandSpinner />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
              <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-indigo-500/20 border border-white/10 flex items-center justify-center">
                <MessageCircle className="h-7 w-7 text-violet-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white/70">Start a conversation with {otherName}</p>
                <p className="text-xs text-white/30 mt-1">Messages are end-to-end delivered</p>
              </div>
            </div>
          ) : (
            messagesByDay.map(({ date, messages: dayMsgs }) => (
              <div key={date} className="space-y-2">
                {/* Day divider */}
                <div className="flex items-center gap-3 py-3">
                  <div className="flex-1 h-px bg-white/[0.06]" />
                  <span className="text-[10px] font-medium text-white/30 px-2">{date}</span>
                  <div className="flex-1 h-px bg-white/[0.06]" />
                </div>
                {dayMsgs.map((m, i) => {
                  const isOwn = m.senderId === user?.id
                  const prevMsg = dayMsgs[i - 1]
                  const showSender = !prevMsg || prevMsg.senderId !== m.senderId
                  return (
                    <MessageBubble
                      key={m.id}
                      msg={m}
                      isOwn={isOwn}
                      peerName={otherName}
                      showSender={showSender}
                    />
                  )
                })}
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {/* Error */}
        {err && (
          <div className="px-5 py-2 text-xs text-red-400 bg-red-500/10 border-t border-red-500/10">
            {err}
          </div>
        )}

        {/* Input */}
        <div className="flex-shrink-0 px-5 py-4 border-t border-white/[0.06]">
          <div className="flex items-end gap-3 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-4 py-3 focus-within:border-violet-500/40 focus-within:bg-white/[0.06] transition-all">
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder={`Message ${otherName}…`}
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
              className="flex-1 bg-transparent resize-none text-sm text-white/90 placeholder:text-white/30 focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
              style={{ minHeight: "20px" }}
            />
            <button
              onClick={onSend}
              disabled={!text.trim() || isSending}
              className="h-8 w-8 flex-shrink-0 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all"
            >
              <Send className="h-4 w-4 text-white" />
            </button>
          </div>
          <p className="text-[10px] text-white/20 mt-2 px-1">
            Press <kbd className="font-mono">Enter</kbd> to send · <kbd className="font-mono">Shift+Enter</kbd> for new line
          </p>
        </div>
      </div>
    </div>
  )
}
