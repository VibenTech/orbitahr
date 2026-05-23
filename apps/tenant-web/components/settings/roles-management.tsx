"use client"

import { useState, useMemo, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Plus,
  Search,
  Edit,
  Trash2,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Shield,
  RefreshCw,
} from "lucide-react"
import { useRoles, useUpdateRole, usePermissions } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"

interface Permission {
  id: string
  key: string
  label: string
  group: string
}

interface Role {
  id: string
  name: string
  label: string
  isSystem: boolean
  version: number
  userCount: number
  permissions: Permission[]
}

// ── Permission Matrix ──────────────────────────────────────────────────────────

interface PermissionMatrixProps {
  allPermissions: Permission[]
  selectedIds: Set<string>
  onChange: (id: string, checked: boolean) => void
  disabled?: boolean
}

function PermissionMatrix({ allPermissions, selectedIds, onChange, disabled }: PermissionMatrixProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState("")

  const groups = useMemo(() => {
    const map = new Map<string, Permission[]>()
    for (const p of allPermissions) {
      if (search && !p.label.toLowerCase().includes(search.toLowerCase()) && !p.group.toLowerCase().includes(search.toLowerCase())) {
        continue
      }
      const list = map.get(p.group) ?? []
      list.push(p)
      map.set(p.group, list)
    }
    return map
  }, [allPermissions, search])

  const toggleGroup = (group: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev)
      next.has(group) ? next.delete(group) : next.add(group)
      return next
    })
  }

  const toggleAllInGroup = (group: string, perms: Permission[]) => {
    const allSelected = perms.every(p => selectedIds.has(p.id))
    for (const p of perms) {
      onChange(p.id, !allSelected)
    }
  }

  useEffect(() => {
    if (search && groups.size > 0) {
      setExpandedGroups(new Set(groups.keys()))
    }
  }, [search, groups])

  return (
    <div className="space-y-4">
      <div className="sticky top-0 bg-background pt-1 pb-3 z-10">
        <Input 
          placeholder="Search permissions..." 
          value={search} 
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 text-sm"
        />
      </div>

      <div className="space-y-3 pr-1">
        {Array.from(groups.entries()).map(([group, perms]) => {
          const isExpanded = expandedGroups.has(group)
          const selectedInGroup = perms.filter(p => selectedIds.has(p.id)).length
          const isAllSelected = selectedInGroup === perms.length && perms.length > 0

          return (
            <div key={group} className="rounded-lg border border-border bg-surface-sunken overflow-hidden">
              <div 
                className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => toggleGroup(group)}
              >
                <div className="flex items-center gap-2">
                  {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">{group}</span>
                  <Badge variant="secondary" className="text-[10px] h-4 px-1">{selectedInGroup}/{perms.length}</Badge>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 px-2 text-[10px]"
                  onClick={(e) => { e.stopPropagation(); toggleAllInGroup(group, perms) }}
                  disabled={disabled}
                >
                  {isAllSelected ? "Deselect All" : "Select All"}
                </Button>
              </div>
              
              {isExpanded && (
                <div className="px-4 py-3 bg-background grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 border-t border-border">
                  {perms.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-sm cursor-pointer select-none group"
                    >
                      <Checkbox
                        checked={selectedIds.has(p.id)}
                        onCheckedChange={(v) => onChange(p.id, Boolean(v))}
                        disabled={disabled}
                      />
                      <span className="group-hover:text-primary transition-colors">{p.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )
        })}
        {groups.size === 0 && (
          <p className="text-center py-8 text-sm text-muted-foreground">No matching permissions found.</p>
        )}
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export function RolesManagement() {
  const { data: roles = [], isLoading } = useRoles()
  const { data: allPermissions = [] } = usePermissions()
  const updateRole = useUpdateRole()
  
  const [searchTerm, setSearchTerm] = useState("")
  const [editingRole, setEditingPosition] = useState<Role | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editLabel, setEditLabel] = useState("")

  const filteredRoles = roles.filter(r => 
    r.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleOpenEdit = (role: Role) => {
    setEditingPosition(role)
    setEditLabel(role.label)
    setIsSheetOpen(true)
  }

  const handleSave = async () => {
    if (!editingRole) return
    if (!editLabel.trim()) {
      toast.error("Label is required")
      return
    }

    try {
      await updateRole.mutateAsync({ 
        id: editingRole.id, 
        label: editLabel.trim(), 
        version: editingRole.version 
      })
      toast.success("Role updated")
      setIsSheetOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search roles..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <p className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full border border-border">
          <Shield className="h-3 w-3 inline mr-1" /> System roles cannot be deleted
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredRoles.map((role) => (
          <Card key={role.id} className="hover:shadow-md transition-shadow group">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{role.label}</CardTitle>
                    <CardDescription className="text-xs font-mono uppercase">{role.name}</CardDescription>
                  </div>
                </div>
                {role.isSystem && (
                  <Badge variant="outline" className="text-[9px] uppercase tracking-tighter">System</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Permissions Granted</span>
                    <span className="font-bold">{role.permissions.length}</span>
                 </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Assigned Users</span>
                    <span className="font-bold">{role.userCount}</span>
                 </div>
                 <div className="pt-2">
                    <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => handleOpenEdit(role)}>
                       <Edit className="h-3.5 w-3.5" /> Manage Role
                    </Button>
                 </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="px-6 py-5 border-b">
            <SheetTitle>Edit Role: {editingRole?.name}</SheetTitle>
            <SheetDescription>Update the display label and review active permissions for this role.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="role-label">Display Label *</Label>
              <Input id="role-label" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} />
              <p className="text-[10px] text-muted-foreground">This name is shown across the HRMS interface.</p>
            </div>

            <div className="space-y-4">
              <Label>Granted Permissions</Label>
              <p className="text-[11px] text-muted-foreground bg-muted/50 p-2 rounded border border-border/50">
                System role permissions are managed at the infrastructure level and cannot be modified here. These are the effective grants for all users with this role.
              </p>
              <PermissionMatrix 
                allPermissions={allPermissions}
                selectedIds={new Set(editingRole?.permissions.map(p => p.id) || [])}
                onChange={() => {}}
                disabled
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t bg-muted/20 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsSheetOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={updateRole.isPending}>
              {updateRole.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
