"use client"

import { useState, useMemo, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet"
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Briefcase,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  RefreshCw,
  MoreHorizontal,
} from "lucide-react"
import { useCreatePosition, useUpdatePosition, useDeletePosition, usePermissions } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

interface Permission {
  id: string
  key: string
  label: string
  group: string
}

interface Position {
  id: string
  title: string
  description?: string
  departmentId?: string | null
  roleId?: string | null
  isActive: boolean
  version: number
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
  const { t } = useTranslation()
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

  return (
    <div className="space-y-4">
      <Input 
        placeholder={t('settings.positions.matrix.search')} 
        value={search} 
        onChange={(e) => setSearch(e.target.value)}
        className="h-9 text-sm"
      />

      <div className="space-y-3 pr-1">
        {Array.from(groups.entries()).map(([group, perms]) => {
          const isExpanded = expandedGroups.has(group) || !!search
          const selectedInGroup = perms.filter(p => selectedIds.has(p.id)).length
          const isAllSelected = selectedInGroup === perms.length && perms.length > 0

          return (
            <div key={group} className="rounded-lg border border-border bg-surface-sunken overflow-hidden">
              <div 
                className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-accent/50 transition-colors"
                onClick={() => toggleGroup(group)}
              >
                <div className="flex items-center gap-2">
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
                  {isAllSelected ? t('settings.positions.matrix.deselect_all') : t('settings.positions.matrix.select_all')}
                </Button>
              </div>
              
              {isExpanded && (
                <div className="px-4 py-3 bg-background grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 border-t border-border">
                  {perms.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-sm cursor-pointer select-none"
                    >
                      <Checkbox
                        checked={selectedIds.has(p.id)}
                        onCheckedChange={(v) => onChange(p.id, Boolean(v))}
                        disabled={disabled}
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Position Form (shared for create + edit) ───────────────────────────────────

interface PositionFormState {
  title: string
  description: string
  departmentId: string
  roleId: string
  selectedPermissionIds: Set<string>
  isActive: boolean
}

export function PositionManagement({ positions, departments, loading }: { positions: Position[], departments: any[], loading: boolean }) {
  const { t } = useTranslation()
  const [searchTerm, setSearchTerm] = useState("")
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingPosition, setEditingPosition] = useState<Position | null>(null)
  
  const [formData, setFormData] = useState<PositionFormState>({
    title: "",
    description: "",
    departmentId: "",
    roleId: "",
    selectedPermissionIds: new Set(),
    isActive: true,
  })

  const { data: allPermissions = [] } = usePermissions()
  const createPosition = useCreatePosition()
  const updatePosition = useUpdatePosition()
  const deletePosition = useDeletePosition()

  const filteredPositions = positions.filter(p => 
    p.title.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleOpenCreate = () => {
    setEditingPosition(null)
    setFormData({
      title: "",
      description: "",
      departmentId: "",
      roleId: "",
      selectedPermissionIds: new Set(),
      isActive: true,
    })
    setIsSheetOpen(true)
  }

  const handleOpenEdit = (pos: Position) => {
    setEditingPosition(pos)
    setFormData({
      title: pos.title,
      description: pos.description || "",
      departmentId: pos.departmentId || "",
      roleId: pos.roleId || "",
      selectedPermissionIds: new Set(pos.permissions.map(p => p.id)),
      isActive: pos.isActive,
    })
    setIsSheetOpen(true)
  }

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      toast.error(t('settings.positions.toast.title_required'))
      return
    }

    const payload = {
      ...formData,
      permissionIds: Array.from(formData.selectedPermissionIds),
      version: editingPosition?.version,
    }

    try {
      if (editingPosition) {
        await updatePosition.mutateAsync({ id: editingPosition.id, updates: payload })
        toast.success(t('settings.positions.toast.updated'))
      } else {
        await createPosition.mutateAsync(payload)
        toast.success(t('settings.positions.toast.created'))
      }
      setIsSheetOpen(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.unexpected_error'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder={t('settings.positions.search_placeholder')} 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={handleOpenCreate}>
          <Plus className="h-4 w-4 mr-2" /> {t('settings.positions.add_button')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPositions.map((pos) => (
          <Card key={pos.id} className="hover:shadow-md transition-shadow group relative">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{pos.title}</CardTitle>
                    <CardDescription className="text-xs uppercase tracking-wider font-semibold">
                      {departments.find(d => d.id === pos.departmentId)?.name || t('settings.positions.no_department')}
                    </CardDescription>
                  </div>
                </div>
                <Badge variant={pos.isActive ? "secondary" : "outline"}>
                  {pos.isActive ? t('common.active') : t('common.inactive')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
                {pos.description || t('settings.positions.no_description')}
              </p>
              <div className="flex items-center justify-between mt-auto pt-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t('settings.positions.permissions_count', { count: pos.permissions.length })}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenEdit(pos)}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-destructive" 
                    onClick={() => {
                      if (confirm(t('settings.positions.delete_confirm', { title: pos.title }))) {
                        deletePosition.mutate(pos.id)
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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
            <SheetTitle>{editingPosition ? t('settings.positions.edit_title') : t('settings.positions.add_title')}</SheetTitle>
            <SheetDescription>{t('settings.positions.add_description')}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pos-title">{t('settings.positions.label.title')}</Label>
                <Input 
                  id="pos-title" 
                  value={formData.title} 
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder={t('settings.positions.placeholder.title')}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('settings.positions.label.department')}</Label>
                  <Select 
                    value={formData.departmentId} 
                    onValueChange={(v) => setFormData(prev => ({ ...prev, departmentId: v }))}
                  >
                    <SelectTrigger><SelectValue placeholder={t('settings.positions.placeholder.department')} /></SelectTrigger>
                    <SelectContent>
                      {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                   <Label>{t('settings.positions.label.status')}</Label>
                   <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-input bg-surface-sunken">
                      <Switch 
                        checked={formData.isActive}
                        onCheckedChange={(v) => setFormData(prev => ({ ...prev, isActive: v }))}
                      />
                      <span className="text-xs font-medium">{formData.isActive ? t('common.active') : t('common.inactive')}</span>
                   </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-desc">{t('settings.positions.label.description')}</Label>
                <Textarea 
                  id="pos-desc" 
                  value={formData.description} 
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="resize-none"
                />
              </div>
            </div>

            <div className="space-y-4">
              <Label>{t('settings.positions.label.custom_permissions')}</Label>
              <p className="text-[11px] text-muted-foreground bg-muted/50 p-2 rounded border border-border/50">
                {t('settings.positions.permissions_help')}
              </p>
              <PermissionMatrix 
                allPermissions={allPermissions}
                selectedIds={formData.selectedPermissionIds}
                onChange={(id, checked) => {
                  setFormData(prev => {
                    const next = new Set(prev.selectedPermissionIds)
                    checked ? next.add(id) : next.delete(id)
                    return { ...prev, selectedPermissionIds: next }
                  })
                }}
              />
            </div>
          </div>

          <SheetFooter className="px-6 py-4 border-t bg-muted/20">
            <Button variant="outline" onClick={() => setIsSheetOpen(false)} disabled={createPosition.isPending || updatePosition.isPending}>{t('common.cancel')}</Button>
            <Button onClick={handleSubmit} disabled={createPosition.isPending || updatePosition.isPending}>
              {(createPosition.isPending || updatePosition.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              {editingPosition ? t('settings.positions.edit_title') : t('settings.positions.add_title')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
