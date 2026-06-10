"use client"

import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"
import { useCallback, useEffect, useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"
import { canCreateGroup } from "@/lib/communication"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { MessagesSquare, Search, Plus, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { useTranslation } from "react-i18next"

type Thread = {
  peerId: string
  peer: { id: string; firstName: string; lastName: string }
  lastMessage: { content: string; createdAt: string; senderId: string }
  unreadCount: number
}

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

// ── Persistent shell — mounts once for entire /communication subtree ──────────
function CommunicationShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const user = useUser()
  const pathname = usePathname()
  const router = useRouter()

  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [sidebarQuery, setSidebarQuery] = useState("")

  // Stable poll — only updates state if data actually changed
  const pollSidebar = useCallback(() => {
    apiClient.listCommunicationThreads().then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setThreads((prev) => {
          const next = r.data as Thread[]
          const changed =
            next.length !== prev.length ||
            next.some((n, i) => n.lastMessage?.content !== prev[i]?.lastMessage?.content || n.unreadCount !== prev[i]?.unreadCount)
          return changed ? next : prev
        })
      }
    }).catch(() => null)
    apiClient.getCommunicationGroups().then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setGroups((prev) => {
          const next = r.data as any[]
          return next.length !== prev.length ? next : prev
        })
      }
    }).catch(() => null)
  }, [])

  // Initial load
  useEffect(() => {
    let pending = 2
    const done = () => { if (--pending <= 0) setLoading(false) }
    apiClient.listCommunicationThreads().then((r) => {
      if (r.success && Array.isArray(r.data)) setThreads(r.data as Thread[])
    }).catch(() => null).finally(done)
    apiClient.getCommunicationGroups().then((r) => {
      if (r.success && Array.isArray(r.data)) setGroups(r.data)
    }).catch(() => null).finally(done)
    // Refresh sidebar every 8 s
    const id = setInterval(() => {
      if (document.visibilityState === "visible") pollSidebar()
    }, 8000)
    // Also refresh immediately when a message is sent from a child page
    const onMsgSent = () => pollSidebar()
    window.addEventListener('comm:message-sent', onMsgSent)
    return () => {
      clearInterval(id)
      window.removeEventListener('comm:message-sent', onMsgSent)
    }
  }, [pollSidebar])

  // Active route detection (no state, derived from pathname — no re-mount)
  const activeDmId = pathname.match(/^\/communication\/direct\/([^/]+)/)?.[1] ?? null
  const activeGroupId =
    pathname.startsWith("/communication/groups/") && !pathname.endsWith("/new")
      ? pathname.split("/communication/groups/")[1]?.split("/")[0] ?? null
      : null

  const filteredThreads = threads.filter((d) => {
    if (!sidebarQuery.trim()) return true
    return `${d.peer.firstName} ${d.peer.lastName}`.toLowerCase().includes(sidebarQuery.toLowerCase())
  })
  const filteredGroups = groups.filter((g) => {
    if (!sidebarQuery.trim()) return true
    return (g.name as string).toLowerCase().includes(sidebarQuery.toLowerCase())
  })
  const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0)

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-xl border border-border shadow-sm bg-card">

      {/* ── Sidebar — never unmounts ───────────────────────────────────── */}
      {/* On mobile: full-width when no conversation is active, hidden otherwise */}
      <aside className={`flex-shrink-0 flex flex-col border-r border-border bg-sidebar ${
        (activeDmId || activeGroupId) ? 'hidden sm:flex sm:w-72' : 'w-full sm:w-72'
      }`}>
        <div className="px-4 pt-5 pb-3 flex items-center gap-2">
          <MessagesSquare className="h-5 w-5 text-primary" />
          <h1 className="text-base font-semibold text-foreground">{t("communication.sidebar.messages")}</h1>
          {totalUnread > 0 && (
            <Badge className="bg-primary text-primary-foreground text-[10px] h-5 px-1.5 rounded-full ml-auto">
              {totalUnread}
            </Badge>
          )}
        </div>

        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              placeholder={t("communication.sidebar.search_placeholder")}
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              className="w-full h-8 rounded-lg bg-background border border-border pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-5">
          {loading ? (
            <div className="space-y-2 px-1 pt-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg p-2">
                  <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Direct Messages */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {t("communication.sidebar.direct_messages")}
                  </span>
                  <button
                    onClick={() => router.push("/communication")}
                    className="h-5 w-5 rounded flex items-center justify-center hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-accent-foreground transition-colors"
                    title="New DM"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {filteredThreads.length === 0 ? (
                  <button
                    onClick={() => router.push("/communication")}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent transition-colors text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t("communication.sidebar.start_conversation")}
                  </button>
                ) : (
                  filteredThreads.map((dm) => {
                    const name = `${dm.peer.firstName} ${dm.peer.lastName}`.trim()
                    const isActive = dm.peerId === activeDmId
                    return (
                      <Link
                        key={dm.peerId}
                        href={`/communication/direct/${dm.peerId}`}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                          isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent"
                        }`}
                      >
                        <div className="relative flex-shrink-0">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                              {initials(name)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-sidebar" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-medium text-foreground truncate">{name}</span>
                            <span className="text-[10px] text-muted-foreground flex-shrink-0">
                              {timeAgo(dm.lastMessage.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {dm.lastMessage.senderId === user?.id ? t("communication.sidebar.you") : ""}
                            {dm.lastMessage.content.slice(0, 40)}
                            {dm.lastMessage.content.length > 40 ? "…" : ""}
                          </p>
                        </div>
                        {dm.unreadCount > 0 && (
                          <Badge className="bg-primary text-primary-foreground text-[10px] min-w-[18px] px-1.5 rounded-full flex-shrink-0">
                            {dm.unreadCount}
                          </Badge>
                        )}
                      </Link>
                    )
                  })
                )}
              </div>

              {/* Channels */}
              <div>
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {t("communication.sidebar.channels")}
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
                  <p className="px-3 py-2 text-sm text-muted-foreground">{t("communication.sidebar.no_channels")}</p>
                ) : (
                  filteredGroups.map((g) => {
                    const type = g.channelType ?? "CUSTOM"
                    const isActive = g.id === activeGroupId
                    return (
                      <Link
                        key={g.id}
                        href={`/communication/groups/${g.id}`}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                          isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent"
                        }`}
                      >
                        <div className="h-9 w-9 flex-shrink-0 rounded-lg bg-muted flex items-center justify-center text-base">
                          {channelIcon(type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">{g.name}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {type.toLowerCase()} · {g.members?.length ?? 0} {t("communication.sidebar.members_suffix")}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground/40 flex-shrink-0" />
                      </Link>
                    )
                  })
                )}
              </div>
            </>
          )}
        </div>
      </aside>

      {/* ── Main content — only this part swaps on navigation ─────────── */}
      {/* On mobile: full-width when in a conversation, hidden on index */}
      <div className={`flex-1 flex flex-col min-w-0 min-h-0 ${
        (activeDmId || activeGroupId) ? '' : 'hidden sm:flex'
      }`}>
        {/* Mobile back-to-list button — shown only inside a conversation */}
        {(activeDmId || activeGroupId) && (
          <div className="sm:hidden flex items-center gap-2 px-4 py-2.5 border-b border-border bg-background/95 flex-shrink-0">
            <Link
              href="/communication"
              className="flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              {t("communication.sidebar.messages")}
            </Link>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export default function CommunicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <FeatureGuard feature="communication">
        <CommunicationShell>{children}</CommunicationShell>
      </FeatureGuard>
    </ProtectedRoute>
  )
}
