"use client"

import { useState, useMemo } from "react"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
  Filter,
} from "lucide-react"
import { useCreatePosition, useUpdatePosition, useDeletePosition, usePermissions, usePermissionGroups } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"

interface Permission {
  id: string
  key: string
  label: string
  group: string
}

interface PermissionGroup {
  id: string
  name: string
  description?: string
  permissions: Permission[]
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
  permissionGroups?: Array<{
    group: PermissionGroup
  }>
}

// ── Permission Matrix ──────────────────────────────────────────────────────────

interface PermissionMatrixProps {
  allPermissions: Permission[]
  selectedIds: Set<string>
  inheritedIds: Set<string>
  onChange: (id: string, checked: boolean) => void
  disabled?: boolean
}

export function PermissionMatrix({ allPermissions, selectedIds, inheritedIds, onChange, disabled }: PermissionMatrixProps) {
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
    const allSelected = perms.every(p => selectedIds.has(p.id) || inheritedIds.has(p.id))
    for (const p of perms) {
      if (!inheritedIds.has(p.id)) {
        onChange(p.id, !allSelected)
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={t('settings.positions.matrix.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 h-9"
        />
      </div>

      <div className="border rounded-lg divide-y bg-background overflow-hidden">
        {Array.from(groups.entries()).map(([group, perms]: [string, Permission[]]) => {
          const isExpanded = expandedGroups.has(group)
          const selectedCount = perms.filter(p => selectedIds.has(p.id) || inheritedIds.has(p.id)).length
          const allSelected = selectedCount === perms.length

          return (
            <div key={group} className="flex flex-col">
              <div className="flex items-center justify-between px-4 py-2 hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3">
                  <button onClick={() => toggleGroup(group)} className="p-1 hover:bg-muted rounded-md transition-colors">
                    {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  <span className="font-bold text-sm tracking-tight capitalize">{group.replace(/_/g, ' ')}</span>
                  <Badge variant="outline" className="text-[10px] h-4 font-bold">
                    {selectedCount}/{perms.length}
                  </Badge>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className={cn("h-7 px-2 text-[10px] font-bold", allSelected ? "text-destructive" : "text-primary")}
                  onClick={() => toggleAllInGroup(group, perms)}
                >
                  {allSelected ? t('settings.positions.matrix.deselect_all') : t('settings.positions.matrix.select_all')}
                </Button>
              </div>
              
              {isExpanded && (
                <div className="px-4 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-muted/20 border-t border-dashed">
                  {perms.map((p) => {
                    const isInherited = inheritedIds.has(p.id)
                    const isChecked = selectedIds.has(p.id) || isInherited
                    return (
                      <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border border-transparent hover:bg-muted/30 transition-all">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id={p.id}
                            checked={isChecked}
                            onCheckedChange={(checked) => onChange(p.id, !!checked)}
                            disabled={disabled || isInherited}
                          />
                          <label htmlFor={p.id} className="text-xs leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 font-semibold cursor-pointer">
                            {p.label}
                          </label>
                        </div>
                        {isInherited && (
                          <Badge variant="secondary" className="text-[9px] h-4 font-bold bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                            <ShieldCheck className="h-2.5 w-2.5" />
                            {t('settings.positions.matrix.inherited', 'Inherited')}
                          </Badge>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function PositionManagement({ positions, departments, loading }: { positions: Position[], departments: any[], loading: boolean }) {
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const [departmentFilter, setDepartmentFilter] = useState("all")
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingPosition, setEditingPosition] = useState<Position | null>(null)
  
  const { data: allPermissions = [] } = usePermissions()
  const { data: allPermissionGroups = [] } = usePermissionGroups()

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    departmentId: "none",
    isActive: true,
    selectedPermissionIds: new Set<string>(),
    selectedPermissionGroupIds: new Set<string>()
  })

  const inheritedPermissionIds = useMemo(() => {
    const ids = new Set<string>()
    formData.selectedPermissionGroupIds.forEach((groupId) => {
      const group = allPermissionGroups.find((g) => g.id === groupId)
      if (group) {
        group.permissions?.forEach((p) => ids.add(p.id))
      }
    })
    return ids
  }, [formData.selectedPermissionGroupIds, allPermissionGroups])

  const createPosition = useCreatePosition()
  const updatePositionMutation = useUpdatePosition()
  const deletePosition = useDeletePosition()

  const filteredPositions = useMemo(() => {
    return positions.filter(p => {
      const matchesSearch = p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.description?.toLowerCase().includes(search.toLowerCase())
      const matchesDept = departmentFilter === "all" || p.departmentId === departmentFilter
      return matchesSearch && matchesDept
    })
  }, [positions, search, departmentFilter])

  const handleOpenSheet = (pos?: Position) => {
    if (pos) {
      setEditingPosition(pos)
      setFormData({
        title: pos.title,
        description: pos.description || "",
        departmentId: pos.departmentId || "none",
        isActive: pos.isActive,
        selectedPermissionIds: new Set(pos.permissions.map(p => p.id)),
        selectedPermissionGroupIds: new Set(pos.permissionGroups?.map(pg => pg.group.id) ?? [])
      })
    } else {
      setEditingPosition(null)
      setFormData({
        title: "",
        description: "",
        departmentId: "none",
        isActive: true,
        selectedPermissionIds: new Set<string>(),
        selectedPermissionGroupIds: new Set<string>()
      })
    }
    setIsSheetOpen(true)
  }

  const handleSubmit = async () => {
    if (!formData.title.trim()) {
      toast.error(t('validation.label_required', { label: t('settings.positions.label.title') }))
      return
    }

    const payload = {
      title: formData.title,
      description: formData.description,
      departmentId: formData.departmentId === "none" ? null : formData.departmentId,
      isActive: formData.isActive,
      permissionIds: Array.from(formData.selectedPermissionIds),
      permissionGroupIds: Array.from(formData.selectedPermissionGroupIds)
    }

    try {
      if (editingPosition) {
        await updatePositionMutation.mutateAsync({ id: editingPosition.id, updates: payload })
      } else {
        await createPosition.mutateAsync(payload)
      }
      setIsSheetOpen(false)
    } catch (err) {
      // onError in the mutation already shows the error toast
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t('settings.positions.title')}</h2>
        <Button onClick={() => handleOpenSheet()}>
          <Plus className="h-4 w-4 mr-2" />
          {t('settings.positions.add_button')}
        </Button>
      </div>

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('settings.positions.search_placeholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
          <SelectTrigger className="h-9 w-full sm:w-52">
            <Filter className="h-3.5 w-3.5 mr-2 text-muted-foreground shrink-0" />
            <SelectValue placeholder={t('settings.positions.filter_department', 'All departments')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('settings.positions.filter_all', 'All departments')}</SelectItem>
            {departments.map(d => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="text-[10px] font-black uppercase tracking-widest w-[35%]">{t('settings.positions.label.title')}</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">{t('settings.positions.label.department')}</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">{t('employees.status', 'Status')}</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest">{t('settings.positions.label.permissions', 'Permissions')}</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-right">{t('employees.actions', 'Actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [1, 2, 3, 4].map(i => (
                <TableRow key={i}>
                  {[1, 2, 3, 4, 5].map(j => (
                    <TableCell key={j}><div className="h-4 bg-muted animate-pulse rounded" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : filteredPositions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-16 text-center text-muted-foreground italic">
                  {t('settings.positions.matrix.no_results')}
                </TableCell>
              </TableRow>
            ) : (
              filteredPositions.map((pos) => (
                <TableRow key={pos.id} className="group hover:bg-muted/30">
                  <TableCell>
                    <div className="flex items-center gap-2 min-w-0">
                      <Briefcase className="h-4 w-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{pos.title}</p>
                        {pos.description && (
                          <p className="text-xs text-muted-foreground truncate max-w-xs">{pos.description}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
                      {departments.find(d => d.id === pos.departmentId)?.name || t('settings.positions.no_department')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={pos.isActive ? "default" : "secondary"} className="text-[10px] font-bold uppercase">
                      {pos.isActive ? t('common.active') : t('common.inactive')}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-bold text-primary">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        {t('settings.positions.permissions_count', { count: pos.permissions?.length || 0 })}
                      </span>
                      {pos.permissionGroups && pos.permissionGroups.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {pos.permissionGroups.map(pg => (
                            <Badge key={pg.group.id} variant="secondary" className="text-[9px] font-bold uppercase bg-violet-500/10 text-violet-600 border border-violet-500/20">
                              {pg.group.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenSheet(pos)}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          if (confirm(t('settings.positions.delete_confirm', { title: pos.title }))) {
                            deletePosition.mutate(pos.id)
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 py-5 border-b">
            <SheetTitle>{editingPosition ? t('settings.positions.edit_title') : t('settings.positions.add_title')}</SheetTitle>
            <SheetDescription>
              {editingPosition ? t('settings.positions.edit_description') : t('settings.positions.add_description')}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label htmlFor="pos-title">{t('settings.positions.label.title')}</Label>
                <Input
                  id="pos-title"
                  value={formData.title}
                  onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                  placeholder={t('settings.positions.placeholder.title')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pos-dept">{t('settings.positions.label.department')}</Label>
                <Select value={formData.departmentId} onValueChange={(v) => setFormData(p => ({ ...p, departmentId: v }))}>
                  <SelectTrigger id="pos-dept">
                    <SelectValue placeholder={t('settings.positions.placeholder.department')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('common.none')}</SelectItem>
                    {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{t('settings.positions.label.status')}</Label>
                <div className="flex items-center gap-3 h-10 px-3 rounded-lg border bg-muted/20">
                  <Switch checked={formData.isActive} onCheckedChange={(v) => setFormData(p => ({ ...p, isActive: v }))} />
                  <span className="text-xs font-bold uppercase">{formData.isActive ? t('common.active') : t('common.inactive')}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pos-desc">{t('settings.positions.label.description')}</Label>
              <Textarea
                id="pos-desc"
                value={formData.description}
                onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                rows={3}
              />
            </div>

            <Separator />

            {allPermissionGroups.length > 0 && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-base font-bold flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    {t('settings.positions.label.permission_groups', 'Permission Groups')}
                  </Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t('settings.positions.groups_help', 'Select one or more permission groups. The position will automatically inherit all permissions contained within the selected groups.')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {allPermissionGroups.map((group: any) => {
                    const isGroupSelected = formData.selectedPermissionGroupIds.has(group.id)
                    return (
                      <div
                        key={group.id}
                        className={cn(
                          "flex items-start space-x-3 p-3 rounded-xl border-2 transition-all cursor-pointer select-none",
                          isGroupSelected 
                            ? "border-primary bg-primary/5 shadow-sm" 
                            : "border-muted hover:border-muted-foreground/30 hover:bg-muted/10"
                        )}
                        onClick={() => {
                          setFormData(prev => {
                            const next = new Set(prev.selectedPermissionGroupIds)
                            if (next.has(group.id)) {
                              next.delete(group.id)
                            } else {
                              next.add(group.id)
                            }
                            return { ...prev, selectedPermissionGroupIds: next }
                          })
                        }}
                      >
                        <Checkbox
                          checked={isGroupSelected}
                          onCheckedChange={() => {}} // Click handled by parent div
                          className="mt-1 pointer-events-none"
                        />
                        <div className="space-y-1 flex-1">
                          <span className="text-xs font-bold block">{group.name}</span>
                          <span className="text-[10px] text-muted-foreground leading-normal block">{group.description || t('settings.positions.no_group_description', 'No description available')}</span>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {group.permissions?.map((p: any) => (
                              <Badge key={p.id} variant="outline" className="text-[8px] px-1 py-0 h-3.5 bg-muted/40 font-semibold max-w-[100px] truncate">
                                {p.label}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <Separator />

            <div className="space-y-4 pb-6">
              <div className="space-y-1">
                <Label className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  {t('settings.positions.label.custom_permissions')}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('settings.positions.permissions_help')}
                </p>
              </div>
              
              <PermissionMatrix
                allPermissions={allPermissions}
                selectedIds={formData.selectedPermissionIds}
                inheritedIds={inheritedPermissionIds}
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
            <Button variant="outline" onClick={() => setIsSheetOpen(false)} disabled={createPosition.isPending || updatePositionMutation.isPending}>{t('common.cancel')}</Button>
            <Button onClick={handleSubmit} disabled={createPosition.isPending || updatePositionMutation.isPending}>
              {(createPosition.isPending || updatePositionMutation.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              {editingPosition ? t('common.save') : t('common.add')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
