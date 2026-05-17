"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { canCreateGroup } from "@/lib/communication"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { useEmployees } from "@/lib/hooks/use-employees"
import { Checkbox } from "@/components/ui/checkbox"

export default function NewGroupPage() {
  const user = useUser()
  const router = useRouter()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const { data: employees = [] } = useEmployees({ limit: 300 })

  if (user && !canCreateGroup(user)) {
    return (
      <div className="max-w-lg mx-auto p-8">
        <p className="text-sm text-muted-foreground">Only administrators and managers can create groups.</p>
        <Button asChild variant="link" className="mt-2">
          <Link href="/communication">Back</Link>
        </Button>
      </div>
    )
  }

  const toggle = (id: string) => {
    setSelected((s) => ({ ...s, [id]: !s[id] }))
  }

  const onCreate = () => {
    if (!name.trim() || !user) return
    const memberIds = Object.entries(selected)
      .filter(([, v]) => v)
      .map(([id]) => id)
    setBusy(true)
    setErr(null)
    void apiClient
      .createCommunicationGroup({
        name: name.trim(),
        description: description.trim() || undefined,
        memberIds,
      })
      .then((r) => {
        if (r.success && r.data && typeof r.data === "object" && "id" in r.data) {
          router.push(`/communication/groups/${(r.data as { id: string }).id}`)
        } else setErr(r.message || "Could not create group")
      })
      .catch(() => setErr("Could not create group"))
      .finally(() => setBusy(false))
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/communication">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>New group</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {err && <p className="text-destructive text-sm">{err}</p>}
          <div className="space-y-2">
            <Label htmlFor="new-group-name">Name</Label>
            <Input id="new-group-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Engineering announcements" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-group-description">Description (optional)</Label>
            <Input id="new-group-description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Members</p>
            <ul className="border rounded-md divide-y max-h-64 overflow-y-auto text-sm">
              {employees
                .filter((e: any) => e.id !== user?.id)
                .map((e: any) => (
                  <li key={e.id} className="flex items-center gap-2 px-3 py-2">
                    <Checkbox
                      checked={!!selected[e.id]}
                      onCheckedChange={() => toggle(e.id)}
                      id={`m-${e.id}`}
                    />
                    <label htmlFor={`m-${e.id}`} className="cursor-pointer flex-1">
                      {`${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email}
                    </label>
                  </li>
                ))}
            </ul>
          </div>
          <Button onClick={onCreate} disabled={busy || !name.trim()}>
            {busy ? "Creating…" : "Create group"}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
