"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { apiClient } from "@/lib/api"
import Link from "next/link"
import { ArrowLeft, Send, MessageCircle, MoreHorizontal, CheckCheck, Trash2 } from "lucide-react"
import { useTeammates } from "@/lib/hooks/use-employees"
import { ChatMessagesSkeleton } from "@/components/ui/skeletons"
import { useTranslation } from "react-i18next"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { DeleteConfirmationModal } from "@/components/ui/delete-confirmation-modal"
import { useHasPermission } from "@/components/auth/permission-guard"

// ── Helpers ───────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
}

function fmtDay(iso: string, t: (key: string) => string) {
  const d = new Date(iso)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return t("communication.direct.today")
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return t("communication.direct.yesterday")
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
}

// ── Bubble ────────────────────────────────────────────────────────────────────

function Bubble({ msg, isOwn, peerName, showSender }: { key?: React.Key; msg: any; isOwn: boolean; peerName: string; showSender: boolean }) {
  return (
    <div className={`flex gap-3 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      <div className="flex-shrink-0 self-end">
        {!isOwn && showSender ? (
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">{initials(peerName)}</AvatarFallback>
          </Avatar>
        ) : <div className="h-8 w-8" />}
      </div>
      <div className={`flex flex-col gap-1 max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}>
        {!isOwn && showSender && (
          <span className="text-xs font-medium text-muted-foreground px-1">{peerName}</span>
        )}
        <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${
          isOwn
            ? "bg-primary text-primary-foreground rounded-tr-sm"
            : "bg-muted text-foreground rounded-tl-sm border border-border"
        }`}>
          {msg.content}
        </div>
        <div className={`flex items-center gap-1 px-1 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
          <span className="text-[10px] text-muted-foreground">{fmtTime(msg.createdAt)}</span>
          {isOwn && msg.isRead && <CheckCheck className="h-3 w-3 text-primary" />}
        </div>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DirectChatPage() {
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const otherUserId = params.id
  const user = useUser()
  const router = useRouter()
  const hasPermission = useHasPermission()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const [text, setText] = useState("")
  const [messages, setMessages] = useState<any[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  // true only on initial load for this conversation, not on polls
  const [initialLoading, setInitialLoading] = useState(true)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  // Track last real message id so polls don't re-render when nothing changed
  const lastMsgIdRef = useRef<string | null>(null)
  // Track count of read messages — changes when the peer reads our messages
  const lastReadCountRef = useRef<number>(0)
  // Track if user is near bottom to auto-scroll
  const nearBottomRef = useRef(true)

  const { data: employees = [] } = useTeammates()
  const otherEmployee = useMemo(() => employees.find((x: any) => x.id === otherUserId), [employees, otherUserId])
  const otherName = otherEmployee
    ? `${(otherEmployee as any).firstName || ""} ${(otherEmployee as any).lastName || ""}`.trim() || (otherEmployee as any).email
    : otherUserId

  const scrollToBottom = useCallback((force = false) => {
    const el = scrollRef.current
    if (!el) return
    if (force || nearBottomRef.current) el.scrollTop = el.scrollHeight
  }, [])

  const load = useCallback((isInitial = false) => {
    if (!otherUserId) return
    if (isInitial) setErr(null)
    apiClient.getDirectMessages(otherUserId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        const msgs = r.data as any[]
        const realMsgs = msgs.filter(m => !String(m.id).startsWith("opt-"))
        const newLastId = realMsgs.at(-1)?.id ?? null
        const newReadCount = realMsgs.reduce((n, m) => n + (m.isRead ? 1 : 0), 0)
        // Skip state update if nothing new — check both last ID and read count
        // so that read receipts update when the peer opens the conversation.
        if (!isInitial && newLastId === lastMsgIdRef.current && newReadCount === lastReadCountRef.current) return
        lastMsgIdRef.current = newLastId
        lastReadCountRef.current = newReadCount
        setMessages(msgs)
        void apiClient.markDirectThreadRead(otherUserId).catch(() => null)
      } else {
        if (isInitial) setErr(r.message || t("communication.direct.load_failed"))
      }
    }).catch((e) => {
      if (isInitial) setErr(e?.message || t("communication.direct.load_failed"))
    }).finally(() => {
      if (isInitial) setInitialLoading(false)
    })
  }, [otherUserId, t])

  // Reset on conversation change
  useEffect(() => {
    setMessages([])
    lastMsgIdRef.current = null
    lastReadCountRef.current = 0
    setInitialLoading(true)
    load(true)
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load(false)
    }, 2000)
    return () => clearInterval(id)
  }, [load])

  // Scroll to bottom when messages change, only if near bottom
  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])

  // Track whether user is near bottom
  const onScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }, [])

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
    nearBottomRef.current = true
    setText("")
    setIsSending(true)
    setErr(null)
    apiClient
      .sendCommunicationMessage({ content: optimistic.content, receiverId: otherUserId })
      .then((r) => {
        if (r.success) {
          // Reset dedup so the next poll/load always fetches fresh data
          lastMsgIdRef.current = null
          load(false)
          // Notify sidebar to refresh thread list
          window.dispatchEvent(new Event('comm:message-sent'))
        } else {
          setErr(r.message || t("communication.direct.send_failed"))
          setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
        }
      })
      .catch(() => {
        setErr(t("communication.direct.send_failed"))
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
      })
      .finally(() => setIsSending(false))
  }

  const onDeleteChat = () => {
    if (!otherUserId || isDeleting) return
    setIsDeleting(true)
    setErr(null)
    apiClient.deleteDirectChat(otherUserId)
      .then((r) => {
        if (r.success) {
          setDeleteOpen(false)
          // Notify sidebar to refresh thread list
          window.dispatchEvent(new Event('comm:message-sent'))
          router.push("/communication")
        } else {
          setErr(r.message || t("communication.direct.delete_failed", { defaultValue: "Failed to delete chat" }))
        }
      })
      .catch((e) => {
        setErr(e?.message || t("communication.direct.delete_failed", { defaultValue: "Failed to delete chat" }))
      })
      .finally(() => setIsDeleting(false))
  }

  const messagesByDay = useMemo(() => {
    const map: { date: string; messages: any[] }[] = []
    for (const m of messages) {
      const day = fmtDay(m.createdAt, t)
      const last = map[map.length - 1]
      if (last && last.date === day) last.messages.push(m)
      else map.push({ date: day, messages: [m] })
    }
    return map
  }, [messages, t])

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0">
      {/* Header */}
      <header className="flex-shrink-0 h-14 flex items-center justify-between px-5 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <Link href="/communication" className="text-muted-foreground hover:text-foreground transition-colors mr-1">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="relative">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {initials(otherName)}
              </AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground leading-tight">{otherName}</p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400">{t("communication.direct.active_now")}</p>
          </div>
        </div>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => setDeleteOpen(true)}
              className="text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              {t("communication.direct.delete_chat", { defaultValue: "Delete Chat" })}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="flex-1 min-h-0 overflow-y-auto px-5 py-4 bg-background"
      >
        {initialLoading ? (
          <ChatMessagesSkeleton rows={6} />
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center border border-border">
              <MessageCircle className="h-7 w-7 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{t("communication.direct.start_conversation", { name: otherName })}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("communication.direct.realtime_hint")}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {messagesByDay.map(({ date, messages: dayMsgs }) => (
              <div key={date}>
                <div className="flex items-center gap-3 py-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-[10px] font-medium text-muted-foreground px-2">{date}</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
                <div className="space-y-2">
                  {dayMsgs.map((m, i) => (
                    <Bubble
                      key={m.id}
                      msg={m}
                      isOwn={m.senderId === user?.id}
                      peerName={otherName}
                      showSender={!dayMsgs[i - 1] || dayMsgs[i - 1].senderId !== m.senderId}
                    />
                  ))}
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
            placeholder={t("communication.direct.message_placeholder", { name: otherName })}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              e.target.style.height = "auto"
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend() }
            }}
            className="flex-1 bg-transparent resize-none text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed max-h-32 overflow-y-auto"
            style={{ minHeight: "20px" }}
          />
          <button
            onClick={onSend}
            disabled={!text.trim() || isSending}
            className="h-8 w-8 flex-shrink-0 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all"
          >
            <Send className="h-4 w-4 text-primary-foreground" />
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-2 px-1">
          {t("communication.direct.enter_send")}
        </p>
      </div>
      <DeleteConfirmationModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={onDeleteChat}
        title={t("communication.direct.delete_chat_title", { defaultValue: "Delete Chat" })}
        description={t("communication.direct.delete_chat_description", { defaultValue: "Are you sure you want to delete this conversation? This will permanently delete all messages in this chat." })}
        itemName={otherName}
        isLoading={isDeleting}
        warningText={t("communication.direct.delete_chat_warning", { defaultValue: "This action cannot be undone." })}
        actionText={
          <span>
            {t("communication.direct.delete_chat_action_text_prefix", { defaultValue: "You are about to delete all messages in this conversation with " })}
            <strong>{otherName}</strong>.
          </span>
        }
        confirmButtonText={t("communication.direct.delete_chat_button", { defaultValue: "Delete Chat" })}
      />
    </div>
  )
}
