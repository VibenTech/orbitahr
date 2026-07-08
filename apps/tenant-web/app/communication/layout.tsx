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
import { Plus, ChevronLeft, MessageCircle } from "lucide-react"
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

// Phase 6 avatar palette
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

// ── Persistent shell — mounts once for entire /communication subtree ──────────
function CommunicationShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const user = useUser()
  const pathname = usePathname()
  const router = useRouter()

  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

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

  const filteredThreads = threads
  const filteredGroups = groups

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden rounded-xl border border-border shadow-sm bg-card">

      {/* ── Sidebar (Phase 6) — never unmounts ─────────────────────────── */}
      {/* On mobile: full-width when no conversation is active, hidden otherwise */}
      <aside className={`shrink-0 flex-col border-r border-border bg-sidebar ${
        (activeDmId || activeGroupId) ? 'hidden sm:flex sm:w-[260px]' : 'flex w-full sm:w-[260px]'
      }`}>
        <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 pb-4 pt-4">
          {loading ? (
            <div className="space-y-2 px-1 pt-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg p-2">
                  <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Channels */}
              <div className="flex items-center pb-2 pl-2.5 pr-1 pt-1">
                <span className="flex-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  {t("communication.sidebar.channels")}
                </span>
                {user && canCreateGroup(user) && (
                  <button
                    onClick={() => router.push("/communication/groups/new")}
                    className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    title="Create a channel"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                )}
              </div>
              {filteredGroups.length === 0 ? (
                <p className="px-2.5 py-1.5 text-[13px] text-muted-foreground">{t("communication.sidebar.no_channels")}</p>
              ) : (
                filteredGroups.map((g) => {
                  const isActive = g.id === activeGroupId
                  const unread = g.unreadCount ?? 0
                  return (
                    <Link
                      key={g.id}
                      href={`/communication/groups/${g.id}`}
                      title={g.lastMessage?.content ?? g.name}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] transition-colors ${
                        isActive ? "bg-primary/10" : "hover:bg-sidebar-accent"
                      }`}
                    >
                      <span className="text-sm font-semibold text-muted-foreground">#</span>
                      <span className={`min-w-0 flex-1 truncate text-[13.5px] text-foreground ${unread > 0 ? "font-bold" : "font-medium"}`}>
                        {g.name}
                      </span>
                      {unread > 0 && (
                        <span className="rounded-full bg-primary px-1.5 text-[10.5px] font-bold leading-4 text-primary-foreground">
                          {unread}
                        </span>
                      )}
                    </Link>
                  )
                })
              )}

              <div className="mx-1.5 my-2.5 h-px bg-border" />

              {/* Direct messages */}
              <div className="flex items-center pb-2 pl-2.5 pr-1 pt-0.5">
                <span className="flex-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
                  {t("communication.sidebar.direct_messages")}
                </span>
                <button
                  onClick={() => router.push("/communication")}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  title="New direct message"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              {filteredThreads.length === 0 ? (
                <button
                  onClick={() => router.push("/communication")}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {t("communication.sidebar.start_conversation")}
                </button>
              ) : (
                filteredThreads.map((dm) => {
                  const name = `${dm.peer.firstName} ${dm.peer.lastName}`.trim()
                  const isActive = dm.peerId === activeDmId
                  const av = avatarColor(dm.peer.id)
                  return (
                    <Link
                      key={dm.peerId}
                      href={`/communication/direct/${dm.peerId}`}
                      title={`${dm.lastMessage.senderId === user?.id ? t("communication.sidebar.you") : ""}${dm.lastMessage.content.slice(0, 80)}`}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] transition-colors ${
                        isActive ? "bg-primary/10" : "hover:bg-sidebar-accent"
                      }`}
                    >
                      <div className="relative flex-none">
                        <div
                          className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[9.5px] font-bold"
                          style={{ backgroundColor: av.bg, color: av.fg }}
                        >
                          {initials(name)}
                        </div>
                        <span className="absolute -bottom-px -right-px h-[7px] w-[7px] rounded-full border-[1.5px] border-sidebar bg-emerald-500" />
                      </div>
                      <span className={`min-w-0 flex-1 truncate text-[13.5px] text-foreground ${dm.unreadCount > 0 ? "font-bold" : "font-medium"}`}>
                        {name}
                      </span>
                      {dm.unreadCount > 0 && (
                        <span className="rounded-full bg-primary px-1.5 text-[10.5px] font-bold leading-4 text-primary-foreground">
                          {dm.unreadCount}
                        </span>
                      )}
                    </Link>
                  )
                })
              )}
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
