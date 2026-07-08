"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { canCreateGroup } from "@/lib/communication"
import { apiClient } from "@/lib/api"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, Hash, Search, Users, Check } from "lucide-react"
import { useTeammates } from "@/lib/hooks/use-employees"
import { useTranslation } from "react-i18next"

function initials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

export default function NewGroupPage() {
  const { t } = useTranslation()
  const user = useUser()
  const router = useRouter()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const { data: employees = [] } = useTeammates()

  if (user && !canCreateGroup(user)) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <div className="h-16 w-16 rounded-2xl bg-muted border border-border flex items-center justify-center mx-auto">
            <Users className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">{t("communication.groups.new.access_denied")}</p>
          <Button variant="ghost" asChild><Link href="/communication">{t("communication.groups.new.back")}</Link></Button>
        </div>
      </div>
    )
  }

  const toggle = (id: string) => setSelected((s) => ({ ...s, [id]: !s[id] }))
  const selectedCount = Object.values(selected).filter(Boolean).length
  const filteredEmployees = employees.filter((e: any) => {
    if (e.id === user?.id) return false
    if (!search.trim()) return true
    return `${e.firstName} ${e.lastName}`.toLowerCase().includes(search.toLowerCase())
  })

  const onCreate = () => {
    if (!name.trim() || !user) return
    const memberIds = Object.entries(selected).filter(([, v]) => v).map(([id]) => id)
    setBusy(true); setErr(null)
    void apiClient
      .createCommunicationGroup({ name: name.trim(), description: description.trim() || undefined, memberIds })
      .then((r) => {
        if (r.success && r.data && typeof r.data === "object" && "id" in r.data) {
          router.push(`/communication/groups/${(r.data as { id: string }).id}`)
        } else setErr(r.message || t("communication.groups.new.create_failed"))
      })
      .catch(() => setErr(t("communication.groups.new.create_failed")))
      .finally(() => setBusy(false))
  }

  return (
    <div className="flex flex-col sm:flex-row flex-1 min-h-0 min-w-0 overflow-y-auto sm:overflow-hidden">
      {/* Form panel */}
      <div className="flex-1 flex flex-col min-w-0 bg-background">
        <header className="flex-shrink-0 h-14 flex items-center gap-3 px-5 border-b border-border bg-card">
          <Link href="/communication" className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center">
              <Hash className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{t("communication.groups.new.header_title")}</p>
              <p className="text-xs text-muted-foreground">{t("communication.groups.new.header_subtitle")}</p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {err && (
            <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">{err}</div>
          )}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">{t("communication.groups.new.channel_name_label")}</Label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">#</span>
              <Input
                id="new-group-name"
                value={name}
                onChange={(e) => setName(e.target.value.replace(/\s+/g, "-").toLowerCase())}
                placeholder={t("communication.groups.new.name_placeholder")}
                className="pl-7"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
              {t("communication.groups.new.description_optional")}
            </Label>
            <Input
              id="new-group-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("communication.groups.new.description_placeholder")}
            />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button onClick={onCreate} disabled={busy || !name.trim()} className="gap-2">
              <Hash className="h-4 w-4" />
              {busy ? t("communication.groups.new.creating") : t("communication.groups.new.create")}
            </Button>
            <Button variant="ghost" asChild><Link href="/communication">{t("communication.groups.new.cancel")}</Link></Button>
          </div>
        </div>
      </div>

      {/* Member picker */}
      <aside className="w-full sm:w-80 flex-shrink-0 border-t sm:border-t-0 sm:border-l border-border bg-sidebar flex flex-col sm:max-h-none max-h-72">
        <div className="px-4 pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">{t("communication.groups.new.members")}</span>
          </div>
          {selectedCount > 0 && (
            <Badge className="bg-primary text-primary-foreground text-[10px] px-2">{t("communication.groups.new.selected_count", { count: selectedCount })}</Badge>
          )}
        </div>
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              placeholder={t("communication.groups.new.search_teammates")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 rounded-lg bg-background border border-border pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {filteredEmployees.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">{t("communication.groups.new.no_teammates")}</p>
          ) : (
            <div className="space-y-0.5">
              {filteredEmployees.map((e: any) => {
                const fullName = `${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email
                const isSelected = !!selected[e.id]
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => toggle(e.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                      isSelected ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent"
                    }`}
                  >
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">{initials(fullName)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{fullName}</p>
                      {e.position?.title && typeof e.position.title === 'string' && <p className="text-xs text-muted-foreground truncate">{e.position.title}</p>}
                    </div>
                    <div className={`h-5 w-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-all ${
                      isSelected ? "bg-primary border-primary" : "border-border"
                    }`}>
                      {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
