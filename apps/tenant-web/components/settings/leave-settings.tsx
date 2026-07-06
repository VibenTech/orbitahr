"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Calendar, Plus, Edit, Trash2, RefreshCw, Save, ShieldCheck, AlertTriangle } from "lucide-react"
import { useLeaveTypes, useCreateLeaveType, useUpdateLeaveType, useDeleteLeaveType, useUpdateLeaveApprovalPolicy } from "@/lib/hooks/use-settings"
import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export function LeaveSettings() {
  const { t } = useTranslation()
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingType, setEditingType] = useState<any>(null)

  const { data: leaveTypes = [], isLoading: typesLoading } = useLeaveTypes()
  const { data: approvalPolicy } = useQuery({
    queryKey: ["leave-approval-policy"],
    queryFn: async () => {
      const res = await apiClient.getLeaveApprovalPolicy()
      return res.success && res.data ? res.data : null
    },
  })

  const createType = useCreateLeaveType()
  const updateType = useUpdateLeaveType()
  const deleteType = useDeleteLeaveType()
  const updatePolicy = useUpdateLeaveApprovalPolicy()

  const [formData, setFormData] = useState({
    name: "",
    allowance: 0,
    isActive: true,
  })

  const [policyData, setPolicyData] = useState({
    requireManagerLeaveApproval: true,
    requireHrLeaveApproval: true,
    requireAdminLeaveApproval: false,
  })

  // Sync policy data when loaded
  useState(() => {
    if (approvalPolicy) {
      setPolicyData({
        requireManagerLeaveApproval: approvalPolicy.requireManagerLeaveApproval,
        requireHrLeaveApproval: approvalPolicy.requireHrLeaveApproval,
        requireAdminLeaveApproval: approvalPolicy.requireAdminLeaveApproval,
      })
    }
  })

  const handleOpenSheet = (type?: any) => {
    if (type) {
      setEditingType(type)
      setFormData({
        name: type.name,
        allowance: type.allowance,
        isActive: type.isActive,
      })
    } else {
      setEditingType(null)
      setFormData({ name: "", allowance: 12, isActive: true })
    }
    setIsSheetOpen(true)
  }

  const handleSubmitType = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingType) {
        await updateType.mutateAsync({ id: editingType.id, updates: formData })
        toast.success(t('profile.update_success'))
      } else {
        await createType.mutateAsync(formData)
        toast.success(t('profile.company_saved'))
      }
      setIsSheetOpen(false)
    } catch (err) {}
  }

  const handleSavePolicy = async () => {
    try {
      await updatePolicy.mutateAsync(policyData)
      toast.success(t('profile.update_success'))
    } catch (err) {}
  }

  return (
    <div className="space-y-8">
      {/* Leave Types Management */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">{t('settings.leave_types_title')}</h2>
            <p className="text-sm text-muted-foreground">{t('settings.leave_types_desc')}</p>
          </div>
          <Button onClick={() => handleOpenSheet()}>
            <Plus className="h-4 w-4 mr-2" />
            {t('settings.leave_types.add_button')}
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('settings.leave_types.table.name')}</TableHead>
                  <TableHead>{t('settings.leave_types.table.allowance')}</TableHead>
                  <TableHead>{t('settings.leave_types.table.status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typesLoading ? (
                  <TableRow><TableCell colSpan={4} className="h-24 text-center"><RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
                ) : leaveTypes.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">{t('settings.leave_types.table.no_results')}</TableCell></TableRow>
                ) : (
                  leaveTypes.map((type: any) => (
                    <TableRow key={type.id}>
                      <TableCell className="font-bold">{type.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{t('team.days', { count: type.allowance })}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={type.isActive ? "default" : "secondary"}>{type.isActive ? t('common.active') : t('common.inactive')}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenSheet(type)}><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteType.mutate(type.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Approval Policy Management */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">{t('settings.leave_types.approval_policy')}</h2>
            <p className="text-sm text-muted-foreground">{t('settings.leave_types.approval_policy_desc')}</p>
          </div>
          <Button onClick={handleSavePolicy} disabled={updatePolicy.isPending}>
            {updatePolicy.isPending ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            {t('common.save_changes')}
          </Button>
        </div>

        <Card className="border-primary/5">
          <CardHeader className="bg-muted/20 border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              {t('settings.leave_types.workflow')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/10 transition-colors">
                <div className="space-y-0.5">
                  <Label className="text-sm font-bold">{t('settings.leave_types.require_manager')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.leave_types.require_manager_desc')}</p>
                </div>
                <Switch 
                  checked={policyData.requireManagerLeaveApproval} 
                  onCheckedChange={(v) => setPolicyData(p => ({ ...p, requireManagerLeaveApproval: v }))} 
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/10 transition-colors">
                <div className="space-y-0.5">
                  <Label className="text-sm font-bold">{t('settings.leave_types.require_hr')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.leave_types.require_hr_desc')}</p>
                </div>
                <Switch 
                  checked={policyData.requireHrLeaveApproval} 
                  onCheckedChange={(v) => setPolicyData(p => ({ ...p, requireHrLeaveApproval: v }))} 
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/10 transition-colors">
                <div className="space-y-0.5">
                  <Label className="text-sm font-bold">{t('settings.leave_types.require_admin')}</Label>
                  <p className="text-xs text-muted-foreground">{t('settings.leave_types.require_admin_desc')}</p>
                </div>
                <Switch 
                  checked={policyData.requireAdminLeaveApproval} 
                  onCheckedChange={(v) => setPolicyData(p => ({ ...p, requireAdminLeaveApproval: v }))} 
                />
              </div>
            </div>

            {!policyData.requireManagerLeaveApproval && !policyData.requireHrLeaveApproval && !policyData.requireAdminLeaveApproval && (
              <div className="flex items-center gap-2 p-4 rounded-lg bg-amber-50 border border-amber-100 text-amber-800 text-xs font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {t('settings.leave_types.auto_approval_warning')}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-md flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 py-5 border-b shrink-0">
            <SheetTitle>{editingType ? t('settings.leave_types.edit_title') : t('settings.leave_types.add_title')}</SheetTitle>
            <SheetDescription>{editingType ? t('settings.leave_types.edit_desc') : t('settings.leave_types.add_desc')}</SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmitType} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="type-name">{t('settings.leave_types.label.name')}</Label>
                <Input id="type-name" value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="type-allowance">{t('settings.leave_types.label.allowance')}</Label>
                <Input id="type-allowance" type="number" value={formData.allowance} onChange={(e) => setFormData(p => ({ ...p, allowance: parseInt(e.target.value) }))} required />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Switch id="type-active" checked={formData.isActive} onCheckedChange={(v) => setFormData(p => ({ ...p, isActive: v }))} />
                <Label htmlFor="type-active">{t('common.active')}</Label>
              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t shrink-0">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={createType.isPending || updateType.isPending}>
                {(createType.isPending || updateType.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                {editingType ? t('common.save') : t('common.add')}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
