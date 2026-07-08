"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"
import { MessageCircle, MoreHorizontal, CheckCheck, Phone, Search, Trash2, Video } from "lucide-react"
import { useTeammates } from "@/lib/hooks/use-employees"
import { ChatMessagesSkeleton } from "@/components/ui/skeletons"
import { useTranslation } from "react-i18next"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { DeleteConfirmationModal } from "@/components/ui/delete-confirmation-modal"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ChatComposer } from "../../components/ChatComposer"
import { MessageText } from "../../components/MessageText"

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

// ── Bubble (Phase 6) ──────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F1F5F9", fg: "#475569" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

function Bubble({ msg, isOwn, peerName, ownName }: { key?: React.Key; msg: any; isOwn: boolean; peerName: string; ownName: string }) {
  const name = isOwn ? ownName : peerName
  const av = avatarColor(msg.senderId ?? name)
  return (
    <div className={`flex gap-2.5 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-[10.5px] font-bold"
        style={{ backgroundColor: av.bg, color: av.fg }}
      >
        {initials(name)}
      </div>
      <div className={`flex max-w-[70%] flex-col gap-[5px] ${isOwn ? "items-end" : "items-start"}`}>
        <div className="text-[11.5px] text-muted-foreground">
          <strong className="font-semibold text-foreground">{name}</strong> · {fmtTime(msg.createdAt)}
          {isOwn && msg.isRead && <CheckCheck className="ml-1 inline h-3 w-3 text-primary" />}
        </div>
        <div
          className={`whitespace-pre-wrap break-words rounded-xl px-[13px] py-[9px] text-[13.5px] leading-normal ${
            isOwn ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground"
          }`}
        >
          <MessageText text={msg.content} own={isOwn} />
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

  const onSend = (content: string) => {
    if (!user || !content.trim() || !otherUserId || isSending) return
    const optimistic = {
      id: `opt-${Date.now()}`,
      content: content.trim(),
      senderId: user.id,
      receiverId: otherUserId,
      createdAt: new Date().toISOString(),
      isRead: false,
    }
    setMessages((prev) => [...prev, optimistic])
    nearBottomRef.current = true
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
      {/* Header (Phase 6) */}
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border bg-card px-5">
        <span className="truncate text-[15px] font-bold text-foreground">{otherName}</span>
        <span className="text-[12.5px] text-muted-foreground">{t("communication.direct.active_now")}</span>
        <span className="flex-1" />
        <span className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" title="Call">
          <Phone className="h-[15px] w-[15px]" />
        </span>
        <span className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" title="Video call">
          <Video className="h-[15px] w-[15px]" />
        </span>
        <span className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground" title="Search in conversation">
          <Search className="h-[15px] w-[15px]" />
        </span>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => setDeleteOpen(true)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {t("communication.direct.delete_chat", { defaultValue: "Delete Chat" })}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Messages */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto bg-muted/20 px-5 py-4"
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
                <div className="space-y-4">
                  {dayMsgs.map((m) => (
                    <Bubble
                      key={m.id}
                      msg={m}
                      isOwn={m.senderId === user?.id}
                      peerName={otherName}
                      ownName={user ? `${(user as any).firstName ?? ""} ${(user as any).lastName ?? ""}`.trim() || "You" : "You"}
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

      {/* Composer (Phase 6, working toolbar) */}
      <ChatComposer
        placeholder={t("communication.direct.message_placeholder", { name: otherName })}
        disabled={isSending}
        onSend={onSend}
      />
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
