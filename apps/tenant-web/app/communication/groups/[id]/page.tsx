"use client"

import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/api"
import Link from "next/link"
import { ArrowLeft, Send, Users, MoreHorizontal, CheckCheck, Trash2, Pencil, Settings2 } from "lucide-react"
import { ChatMessagesSkeleton } from "@/components/ui/skeletons"
import { useTranslation } from "react-i18next"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { DeleteConfirmationModal } from "@/components/ui/delete-confirmation-modal"
import { useHasPermission } from "@/components/auth/permission-guard"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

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
  if (d.toDateString() === today.toDateString()) return t("communication.groups.today")
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === yesterday.toDateString()) return t("communication.groups.yesterday")
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
}

function channelIcon(type: string) {
  if (type === "DEPARTMENT") return "🏢"
  if (type === "PROJECT") return "📁"
  return "#"
}

// ── Group message bubble ───────────────────────────────────────────────────────

function GroupBubble({ msg, isOwn, showSender }: { key?: React.Key; msg: any; isOwn: boolean; showSender: boolean }) {
  const senderName = msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}`.trim() : "Unknown"
  return (
    <div className={`flex gap-3 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      <div className="flex-shrink-0 self-end">
        {!isOwn && showSender ? (
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">{initials(senderName)}</AvatarFallback>
          </Avatar>
        ) : <div className="h-8 w-8" />}
      </div>
      <div className={`flex flex-col gap-1 max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}>
        {!isOwn && showSender && (
          <span className="text-xs font-medium text-muted-foreground px-1">{senderName}</span>
        )}
        <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap ${
          isOwn
            ? "bg-primary text-primary-foreground rounded-tr-sm"
            : "bg-muted text-foreground rounded-tl-sm border border-border"
        }`}>
          {msg.content}
        </div>
        <div className={`flex items-center gap-1.5 px-1 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
          <span className="text-[10px] text-muted-foreground">{fmtTime(msg.createdAt)}</span>
          {isOwn && msg.readReceipts?.length > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-primary">
              <CheckCheck className="h-3 w-3" />{msg.readReceipts.length}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Members panel ─────────────────────────────────────────────────────────────

function MembersPanel({ group, t }: { group: any; t: (key: string) => string }) {
  return (
    <aside className="w-60 flex-shrink-0 border-l border-border bg-sidebar flex flex-col">
      <div className="px-4 pt-5 pb-3 flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold text-foreground">{t("communication.groups.members")}</span>
        <Badge className="ml-auto bg-muted text-muted-foreground text-[10px]">{group.members?.length ?? 0}</Badge>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {(group.members ?? []).map((m: any) => {
          const u = m.user ?? {}
          const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "Unknown"
          return (
            <div key={m.userId ?? m.id} className="flex items-center gap-2.5 px-2 py-2 rounded-lg">
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-secondary text-secondary-foreground text-[10px]">{initials(name)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{name}</p>
                {m.role === "admin" && <p className="text-[9px] text-primary">{t("communication.groups.admin")}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function GroupChatPage() {
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const groupId = params.id
  const user = useUser()

  const router = useRouter()
  const hasPermission = useHasPermission()
  const [text, setText] = useState("")
  const [group, setGroup] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [showMembers, setShowMembers] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [editOnlyAdminsCanPost, setEditOnlyAdminsCanPost] = useState(false)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const lastMsgIdRef = useRef<string | null>(null)
  const nearBottomRef = useRef(true)

  const scrollToBottom = useCallback((force = false) => {
    const el = scrollRef.current
    if (!el) return
    if (force || nearBottomRef.current) el.scrollTop = el.scrollHeight
  }, [])

  const onScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }, [])

  const loadGroup = useCallback(() => {
    if (!groupId) return
    void apiClient.getCommunicationGroup(groupId).then((r) => {
      if (r.success && r.data) {
        setGroup(r.data)
        setEditName(r.data.name || "")
        setEditDescription(r.data.description || "")
        setEditOnlyAdminsCanPost(!!r.data.onlyAdminsCanPost)
      }
    }).catch(() => null) // swallow network/rate-limit errors — page stays usable
  }, [groupId])

  const loadMessages = useCallback((isInitial = false) => {
    if (!groupId) return
    apiClient.getGroupMessages(groupId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        const msgs = r.data as any[]
        const newLastId = msgs.filter(m => !String(m.id).startsWith("opt-")).at(-1)?.id ?? null
        // Skip if nothing new (no flicker on polls)
        if (!isInitial && newLastId === lastMsgIdRef.current) return
        lastMsgIdRef.current = newLastId
        setMessages(msgs)
        if (!isInitial) return
        // Mark read only on initial open
        void apiClient.markGroupChannelRead(groupId).catch(() => null)
      } else if (r.success === false) {
        if (isInitial) setErr(r.message || t("communication.groups.load_failed"))
      }
    }).catch((e) => {
      if (isInitial) setErr(e?.message || t("communication.groups.load_failed"))
    }).finally(() => {
      if (isInitial) setInitialLoading(false)
    })
  }, [groupId, t])

  useEffect(() => {
    setMessages([])
    lastMsgIdRef.current = null
    setInitialLoading(true)
    loadGroup()
    loadMessages(true)
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadMessages(false)
    }, 2000)
    return () => clearInterval(id)
  }, [loadGroup, loadMessages])

  useEffect(() => { scrollToBottom() }, [messages, scrollToBottom])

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
    nearBottomRef.current = true
    setText("")
    setErr(null)
    apiClient
      .sendCommunicationMessage({ content: optimistic.content, groupId })
      .then((r) => {
        if (r.success) {
          // Reset dedup so the next poll always fetches fresh data
          lastMsgIdRef.current = null
          loadMessages(false)
          // Notify sidebar to refresh group list
          window.dispatchEvent(new Event('comm:message-sent'))
        } else {
          setErr(r.message || t("communication.groups.send_failed"))
          setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
        }
      })
      .catch(() => {
        setErr(t("communication.groups.send_failed"))
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id))
      })
  }

  const onUpdateGroup = () => {
    if (!groupId || !editName.trim() || isSaving) return
    setIsSaving(true)
    apiClient.updateCommunicationGroup(groupId, {
      name: editName.trim(),
      description: editDescription.trim() || undefined,
      onlyAdminsCanPost: editOnlyAdminsCanPost
    })
      .then((r) => {
        if (r.success) {
          toast.success(t("communication.groups.update_success", { defaultValue: "Channel updated successfully" }))
          setEditOpen(false)
          loadGroup()
          window.dispatchEvent(new Event('comm:message-sent'))
        } else {
          toast.error(r.message || t("communication.groups.update_failed", { defaultValue: "Failed to update channel" }))
        }
      })
      .catch((e) => {
        toast.error(e?.message || t("communication.groups.update_failed", { defaultValue: "Failed to update channel" }))
      })
      .finally(() => setIsSaving(false))
  }

  const onDeleteGroup = () => {
    if (!groupId || isDeleting) return
    setIsDeleting(true)
    apiClient.deleteCommunicationGroup(groupId)
      .then((r) => {
        if (r.success) {
          toast.success(t("communication.groups.delete_success", { defaultValue: "Channel deleted successfully" }))
          setDeleteOpen(false)
          window.dispatchEvent(new Event('comm:message-sent'))
          router.push("/communication")
        } else {
          toast.error(r.message || t("communication.groups.delete_failed", { defaultValue: "Failed to delete channel" }))
        }
      })
      .catch((e) => {
        toast.error(e?.message || t("communication.groups.delete_failed", { defaultValue: "Failed to delete channel" }))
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

  const channelTitle = group?.name ?? groupId
  const channelHint =
    group?.channelType === "DEPARTMENT" ? t("communication.groups.department_channel")
      : group?.channelType === "PROJECT" ? t("communication.groups.project_channel")
      : t("communication.groups.group_channel")

  const myMemberRecord = useMemo(() => {
    return (group?.members ?? []).find((m: any) => m.userId === user?.id)
  }, [group, user])
  const isGroupAdmin = myMemberRecord?.role === "admin" || user?.role === "ADMIN" || user?.isSuperAdmin
  const cannotPost = group?.onlyAdminsCanPost && !isGroupAdmin

  return (
    <div className="flex flex-1 min-h-0 min-w-0">
      {/* Chat panel */}
      <div className="flex flex-col flex-1 min-h-0 min-w-0">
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
                {" · "}{group?.members?.length ?? 0} {t("communication.groups.members_suffix")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowMembers((v) => !v)}
              className={`h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs transition-colors ${
                showMembers ? "bg-muted text-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">{t("communication.groups.members")}</span>
            </button>
            {isGroupAdmin && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setEditOpen(true)}>
                    <Pencil className="h-4 w-4 mr-2" />
                    {t("communication.groups.edit_channel", { defaultValue: "Edit Channel" })}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setDeleteOpen(true)}
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    {t("communication.groups.delete_channel", { defaultValue: "Delete Channel" })}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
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
              <div className="h-16 w-16 rounded-2xl bg-muted border border-border flex items-center justify-center text-3xl">
                {channelIcon(group?.channelType ?? "CUSTOM")}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{t("communication.groups.welcome_to")} <span className="text-primary">#{channelTitle}</span></p>
                <p className="text-xs text-muted-foreground mt-1">{t("communication.groups.welcome_hint")}</p>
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
                      <GroupBubble
                        key={m.id}
                        msg={m}
                        isOwn={m.senderId === user?.id}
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
          <div className="flex-shrink-0 px-5 py-2 text-xs text-destructive bg-destructive/10 border-t border-destructive/20">{err}</div>
        )}

        {/* Input */}
        <div className="flex-shrink-0 px-5 py-4 border-t border-border bg-card">
          <div className="flex items-end gap-3 bg-muted border border-border rounded-xl px-4 py-3 focus-within:border-ring transition-all">
            <textarea
              rows={1}
              placeholder={cannotPost ? t("communication.groups.only_admins_can_post_placeholder", { defaultValue: "Only admins can send messages to this channel" }) : t("communication.groups.message_placeholder", { name: channelTitle })}
              value={text}
              disabled={cannotPost}
              onChange={(e) => {
                setText(e.target.value)
                e.target.style.height = "auto"
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !cannotPost) { e.preventDefault(); onSend() }
              }}
              className="flex-1 bg-transparent resize-none text-sm text-foreground placeholder:text-muted-foreground focus:outline-none leading-relaxed max-h-32 overflow-y-auto disabled:opacity-50"
              style={{ minHeight: "20px" }}
            />
            <button
              onClick={onSend}
              disabled={cannotPost || !text.trim()}
              className="h-8 w-8 flex-shrink-0 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-all"
            >
              <Send className="h-4 w-4 text-primary-foreground" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground mt-2 px-1">
            {t("communication.groups.enter_send")}
          </p>
        </div>
      </div>

      {/* Members panel */}
      {showMembers && group && <MembersPanel group={group} t={t} />}

      <DeleteConfirmationModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={onDeleteGroup}
        title={t("communication.groups.delete_channel_title", { defaultValue: "Delete Channel" })}
        description={t("communication.groups.delete_channel_description", { defaultValue: "Are you sure you want to delete this channel? This will permanently remove the channel and delete all messages." })}
        itemName={channelTitle}
        isLoading={isDeleting}
        warningText={t("communication.groups.delete_channel_warning", { defaultValue: "This action cannot be undone." })}
        actionText={
          <span>
            {t("communication.groups.delete_channel_action_text_prefix", { defaultValue: "You are about to permanently delete the channel " })}
            <strong>{channelTitle}</strong>.
          </span>
        }
        confirmButtonText={t("communication.groups.delete_channel_button", { defaultValue: "Delete Channel" })}
      />

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent className="sm:max-w-[440px]">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              {t("communication.groups.edit_channel_title", { defaultValue: "Channel Settings" })}
            </SheetTitle>
            <SheetDescription>
              {t("communication.groups.edit_channel_description", { defaultValue: "Customize your channel's information and posting permissions." })}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-6 py-6">
            <div className="space-y-2">
              <Label htmlFor="channelName" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {t("communication.groups.channel_name_label", { defaultValue: "Channel Name" })}
              </Label>
              <Input
                id="channelName"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder={t("communication.groups.name_placeholder", { defaultValue: "e.g., General Announcements" })}
                className="col-span-3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="channelDesc" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {t("communication.groups.description_label", { defaultValue: "Description" })}
              </Label>
              <textarea
                id="channelDesc"
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder={t("communication.groups.description_placeholder", { defaultValue: "What is this channel about?" })}
                className="w-full flex min-h-[80px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4 bg-muted/30">
              <div className="space-y-0.5 pr-4">
                <Label className="text-sm font-medium">{t("communication.groups.only_admins_can_post_label", { defaultValue: "Only Admins Can Post" })}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("communication.groups.only_admins_can_post_description", { defaultValue: "If enabled, only group administrators can send messages to this channel." })}
                </p>
              </div>
              <Switch
                checked={editOnlyAdminsCanPost}
                onCheckedChange={setEditOnlyAdminsCanPost}
              />
            </div>
          </div>
          <SheetFooter className="gap-2 sm:gap-0 mt-4">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              {t("communication.groups.cancel", { defaultValue: "Cancel" })}
            </Button>
            <Button onClick={onUpdateGroup} disabled={!editName.trim() || isSaving}>
              {isSaving ? t("communication.groups.saving", { defaultValue: "Saving..." }) : t("communication.groups.save", { defaultValue: "Save Changes" })}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
