"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Plus, Users, MessageCircle } from "lucide-react"
import { canCreateGroup } from "@/lib/communication"
import { useEmployees } from "@/lib/hooks/use-employees"
import { apiClient } from "@/lib/api"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { BrandSpinner } from "@/components/ui/brand-spinner"

type Thread = {
  peerId: string
  peer: { id: string; firstName: string; lastName: string; avatar?: string | null }
  lastMessage: { content: string; createdAt: string; senderId: string }
  unreadCount: number
}

export default function CommunicationHome() {
  const user = useUser()
  const [query, setQuery] = useState("")
  const [threads, setThreads] = useState<Thread[]>([])
  const [groups, setGroups] = useState<any[]>([])
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [peerPick, setPeerPick] = useState<string>("")

  const { data: allEmployees = [] } = useEmployees({ limit: 200 })
  const userNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    allEmployees.forEach((emp: any) => {
      map[emp.id] = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.email || emp.id
    })
    return map
  }, [allEmployees])

  useEffect(() => {
    setLoadErr(null)
    let pending = 2
    const done = () => {
      pending -= 1
      if (pending <= 0) setInitialLoading(false)
    }
    void apiClient
      .listCommunicationThreads()
      .then((r) => {
        if (r.success && Array.isArray(r.data)) setThreads(r.data as Thread[])
        else setLoadErr(r.message || "Could not load conversations")
      })
      .catch(() => setLoadErr("Could not load conversations"))
      .finally(done)
    void apiClient
      .getCommunicationGroups()
      .then((r) => {
        if (r.success && Array.isArray(r.data)) setGroups(r.data)
        else setLoadErr(r.message || "Could not load groups")
      })
      .catch(() => setLoadErr("Could not load groups"))
      .finally(done)
  }, [])

  const filteredDirect = threads.filter((d) => {
    if (!query.trim()) return true
    const name = `${d.peer.firstName} ${d.peer.lastName}`.trim() || userNameMap[d.peerId] || d.peerId
    return name.toLowerCase().includes(query.toLowerCase())
  })

  const filteredGroups = groups.filter((g) => {
    if (!query.trim()) return true
    return (g.name as string).toLowerCase().includes(query.toLowerCase())
  })

  const dmChoices = useMemo(() => {
    return allEmployees.filter((e: any) => e.id !== user?.id)
  }, [allEmployees, user?.id])

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {initialLoading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-2">
          <BrandSpinner />
          <p className="text-sm text-muted-foreground">Loading conversations…</p>
        </div>
      ) : (
        <>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Communication</h1>
          <p className="text-muted-foreground">Direct messages and group channels (synced with the server)</p>
        </div>
        {user && canCreateGroup(user) && (
          <Button asChild>
            <Link href="/communication/groups/new">
              <Plus className="w-4 h-4 mr-2" />
              New group
            </Link>
          </Button>
        )}
      </div>

      {loadErr && <p className="text-destructive text-sm">{loadErr}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Start a direct message</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 items-end">
          <div className="flex-1 min-w-[200px] space-y-2">
            <Label htmlFor="comm-peer-select" className="text-sm font-medium">
              Teammate
            </Label>
            <Select value={peerPick || undefined} onValueChange={setPeerPick}>
              <SelectTrigger id="comm-peer-select">
                <SelectValue placeholder="Choose teammate" />
              </SelectTrigger>
              <SelectContent>
                {dmChoices.map((e: any) => (
                  <SelectItem key={e.id} value={e.id}>
                    {`${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button asChild disabled={!peerPick}>
            <Link href={peerPick ? `/communication/direct/${peerPick}` : "#"}>Open chat</Link>
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <Label htmlFor="comm-search">Search direct messages and groups</Label>
        <Input
          id="comm-search"
          placeholder="Filter lists…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" /> Direct messages
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
              {filteredDirect.length === 0 && (
                <p className="text-sm text-muted-foreground">No direct conversations yet</p>
              )}
              {filteredDirect.map((dm) => {
                const otherName =
                  `${dm.peer.firstName} ${dm.peer.lastName}`.trim() ||
                  userNameMap[dm.peerId] ||
                  dm.peerId
                const initials = otherName
                  .split(" ")
                  .filter(Boolean)
                  .map((w: string) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()
                return (
                  <Link
                    key={dm.peerId}
                    href={`/communication/direct/${dm.peerId}`}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-accent"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{initials || "?"}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium flex items-center gap-2">
                        {otherName}
                        {dm.unreadCount > 0 && (
                          <span className="text-[10px] rounded-full bg-primary text-primary-foreground px-1.5 py-0.5">
                            {dm.unreadCount}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {dm.lastMessage.content.slice(0, 80)}
                        {dm.lastMessage.content.length > 80 ? "…" : ""}
                      </div>
                    </div>
                  </Link>
                )
              })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" /> Groups & channels
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {filteredGroups.length === 0 && (
              <p className="text-sm text-muted-foreground">No groups yet</p>
            )}
              {filteredGroups.map((g: any) => (
                <Link
                  key={g.id}
                  href={`/communication/groups/${g.id}`}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-accent"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{(g.name as string).slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="font-medium">{g.name}</div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {g.channelType?.toLowerCase() ?? "custom"} · {g.members?.length ?? 0} members
                    </div>
                  </div>
                </Link>
              ))}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  )
}
