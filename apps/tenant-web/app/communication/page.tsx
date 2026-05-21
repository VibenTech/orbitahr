"use client"

import { useMemo, useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { canCreateGroup } from "@/lib/communication"
import { useEmployees } from "@/lib/hooks/use-employees"
import { MessageCircle, Hash, MessagesSquare, Search } from "lucide-react"
import { useRouter } from "next/navigation"

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

function NewDmSheet({ open, onClose, choices }: { open: boolean; onClose: () => void; choices: any[] }) {
  const router = useRouter()
  const [pick, setPick] = useState("")
  const [q, setQ] = useState("")
  const filtered = choices.filter((e) => {
    if (!q.trim()) return true
    return `${e.firstName} ${e.lastName}`.toLowerCase().includes(q.toLowerCase())
  })
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>New direct message</SheetTitle>
          <SheetDescription>Choose a teammate to start a private conversation.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search teammates…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <div className="max-h-[min(360px,50vh)] overflow-y-auto rounded-lg border divide-y">
              {filtered.map((e: any) => {
                const name = `${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email
                return (
                  <button
                    key={e.id} type="button" onClick={() => setPick(e.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-muted transition-colors ${pick === e.id ? "bg-muted" : ""}`}
                  >
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials(name)}</AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium flex-1 truncate">{name}</span>
                    {pick === e.id && <span className="text-xs text-primary">Selected</span>}
                  </button>
                )
              })}
              {filtered.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground text-center">No teammates found</p>}
            </div>
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              className="flex-1"
              disabled={!pick}
              onClick={() => { if (pick) router.push(`/communication/direct/${pick}`); onClose() }}
            >
              Open chat
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default function CommunicationHome() {
  const user = useUser()
  const router = useRouter()
  const [dmOpen, setDmOpen] = useState(false)
  const { data: allEmployees = [] } = useEmployees({ limit: 200 })
  const dmChoices = useMemo(() => allEmployees.filter((e: any) => e.id !== user?.id), [allEmployees, user?.id])

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-4 sm:px-8 bg-background">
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
          <MessageCircle className="h-4 w-4" /> New message
        </Button>
        {user && canCreateGroup(user) && (
          <Button variant="outline" onClick={() => router.push("/communication/groups/new")} className="gap-2">
            <Hash className="h-4 w-4" /> New channel
          </Button>
        )}
      </div>
      <NewDmSheet open={dmOpen} onClose={() => setDmOpen(false)} choices={dmChoices} />
    </div>
  )
}
