"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Plus, Users, MessageCircle } from "lucide-react"
import { canCreateGroup } from "@/lib/communication"
import { listDirectConversations, listGroupConversations } from "@/lib/communication"
import { useEmployees } from "@/lib/hooks/use-employees"

export default function CommunicationHome() {
  const user = useUser()
  const [query, setQuery] = useState("")

  const { data: allEmployees = [] } = useEmployees({ limit: 200 })
  const userNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    allEmployees.forEach((emp: any) => {
      map[emp.id] = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email || emp.id
    })
    return map
  }, [allEmployees])

  const direct = useMemo(() => (user ? listDirectConversations(user.id) : []), [user])
  const groups = useMemo(() => (user ? listGroupConversations(user.id) : []), [user])

  const filteredDirect = direct.filter((d) => {
    if (!query.trim()) return true
    const otherId = user && d.participantIds.find((id) => id !== user.id)
    const name = otherId ? (userNameMap[otherId] || otherId) : ''
    return name.toLowerCase().includes(query.toLowerCase())
  })
  const filteredGroups = groups.filter((g) => {
    if (!query.trim()) return true
    return g.name.toLowerCase().includes(query.toLowerCase())
  })

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Communication</h1>
          <p className="text-muted-foreground">Direct messages and group chats</p>
        </div>
        {user && canCreateGroup(user) && (
          <Button asChild>
            <Link href="/communication/groups/new">
              <Plus className="w-4 h-4 mr-2" />
              New Group
            </Link>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" /> Direct Messages
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Search DMs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="space-y-2">
              {filteredDirect.length === 0 && (
                <p className="text-sm text-muted-foreground">No direct conversations</p>
              )}
              {filteredDirect.map((dm) => {
                const otherId = user && dm.participantIds.find((id) => id !== user.id)
                const otherName = otherId ? (userNameMap[otherId] || otherId) : 'Unknown'
                const initials = otherName.split(' ').filter(Boolean).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()
                return (
                  <Link
                    key={dm.id}
                    href={`/communication/direct/${otherId}`}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-accent"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{initials || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="font-medium">{otherName}</div>
                      <div className="text-xs text-muted-foreground">Last activity {dm.lastMessageAt?.slice(0, 19).replace("T", " ")}</div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" /> Groups
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Search Groups"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="space-y-2">
              {filteredGroups.length === 0 && (
                <p className="text-sm text-muted-foreground">No groups yet</p>
              )}
              {filteredGroups.map((g) => (
                <Link
                  key={g.id}
                  href={`/communication/groups/${g.id}`}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-accent"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{g.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="font-medium">{g.name}</div>
                    <div className="text-xs text-muted-foreground">Members: {g.memberIds.length}</div>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}


