"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { ShieldCheck, Search, Edit, Users, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react"
import { useRoles, useUpdateRole } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export function RolesManagement() {
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const [editingRole, setEditingRole] = useState<any>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [formData, setFormData] = useState({ label: "" })

  const { data: roles = [], isLoading } = useRoles()
  const updateMutation = useUpdateRole()

  const filteredRoles = useMemo(() => {
    return roles.filter((r: any) => 
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.label.toLowerCase().includes(search.toLowerCase())
    )
  }, [roles, search])

  const handleEdit = (role: any) => {
    setEditingRole(role)
    setFormData({ label: role.label })
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.label.trim()) return

    try {
      await updateMutation.mutateAsync({ id: editingRole.id, label: formData.label })
      toast.success(t('settings.roles.toast.updated') || "Role updated")
      setIsSheetOpen(false)
    } catch (err) {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t('settings.roles_permissions')}</h2>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('settings.roles.search_placeholder') || "Search roles..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 sm:w-64"
            />
          </div>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <p className="text-sm text-blue-800 leading-relaxed">
          {t('settings.roles.system_roles_note')}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('employees.role')}</TableHead>
                <TableHead>{t('settings.roles.table.permissions')}</TableHead>
                <TableHead>{t('settings.roles.table.assigned_users')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center"><RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
              ) : filteredRoles.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">{t('common.none')}</TableCell></TableRow>
              ) : (
                filteredRoles.map((role: any) => (
                  <TableRow key={role.id}>
                    <TableCell>
                      <div className="space-y-1">
                        <p className="font-bold">{role.label}</p>
                        <Badge variant="outline" className="text-[10px] font-mono uppercase tracking-tighter h-4 px-1">{role.name}</Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {role.permissions?.length || 0} {t('settings.positions.label.custom_permissions')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Users className="h-3.5 w-3.5" />
                        {role._count?.users || 0} {t('common.employees')}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="h-8 gap-2" onClick={() => handleEdit(role)}>
                        <Edit className="h-3.5 w-3.5" />
                        {t('settings.roles.manage_role')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t('settings.roles.edit_title', { name: editingRole?.name })}</SheetTitle>
            <SheetDescription>{t('settings.roles.edit_description')}</SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="space-y-6 pt-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="role-label">{t('settings.roles.label.display_label')}</Label>
                <Input
                  id="role-label"
                  value={formData.label}
                  onChange={(e) => setFormData({ label: e.target.value })}
                  required
                />
                <p className="text-[10px] text-muted-foreground italic">
                  {t('settings.roles.label.display_label_help')}
                </p>
              </div>

              <Separator />

              <div className="space-y-3">
                <Label className="text-sm font-bold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  {t('settings.roles.label.granted_permissions')}
                </Label>
                <div className="p-3 bg-muted/40 rounded-lg border border-dashed text-xs text-muted-foreground leading-relaxed">
                  {t('settings.roles.granted_permissions_help')}
                </div>

                <div className="max-h-[300px] overflow-y-auto border rounded-md p-2 space-y-1">
                  {editingRole?.permissions?.map((p: any) => (
                    <div key={p.id} className="flex items-center gap-2 p-1.5 hover:bg-muted/50 rounded transition-colors">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold truncate leading-none">{p.label}</p>
                        <p className="text-[9px] text-muted-foreground font-mono mt-0.5">{p.key}</p>
                      </div>
                    </div>
                  ))}
                  {(!editingRole?.permissions || editingRole.permissions.length === 0) && (
                    <p className="text-[11px] text-muted-foreground italic py-4 text-center">{t('settings.roles.matrix.no_results')}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                {t('common.save_changes')}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
