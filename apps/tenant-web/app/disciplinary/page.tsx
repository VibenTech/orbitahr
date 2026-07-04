"use client"

import { useState, useEffect, useCallback } from "react"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"

const disciplinarySchema = z.object({
  userId: requiredText("Employee", LIMITS.SHORT),
  type: requiredText("Type", LIMITS.TINY),
  description: requiredText("Description", LIMITS.LONG),
  actionDate: requiredText("Action date", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

const disciplinaryDetailSchema = z.object({
  status: requiredText("Status", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TableSkeleton } from "@/components/ui/skeletons"
import { ShieldAlert, Plus, Trash2, Eye, CheckCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

const DISCIPLINARY_TYPES = [
  { value: "VERBAL_WARNING", label: "Verbal Warning" },
  { value: "WRITTEN_WARNING", label: "Written Warning" },
  { value: "FINAL_WARNING", label: "Final Warning" },
  { value: "SUSPENSION", label: "Suspension" },
  { value: "PIP", label: "PIP" },
  { value: "TERMINATION", label: "Termination" },
]

const DISCIPLINARY_STATUSES = [
  { value: "ACTIVE", label: "Active" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "APPEALED", label: "Appealed" },
  { value: "WITHDRAWN", label: "Withdrawn" },
]

function getTypeBadgeClass(type: string): string {
  switch (type) {
    case "VERBAL_WARNING": return "bg-yellow-100 text-yellow-800 border-yellow-200"
    case "WRITTEN_WARNING": return "bg-orange-100 text-orange-800 border-orange-200"
    case "FINAL_WARNING": return "bg-red-100 text-red-800 border-red-200"
    case "SUSPENSION": return "bg-red-100 text-red-800 border-red-200"
    case "PIP": return "bg-blue-100 text-blue-800 border-blue-200"
    case "TERMINATION": return "bg-destructive/10 text-destructive border-destructive/20"
    default: return "bg-muted text-muted-foreground"
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE": return "bg-destructive/10 text-destructive border-destructive/20"
    case "RESOLVED": return "bg-green-100 text-green-800 border-green-200"
    case "APPEALED": return "bg-yellow-100 text-yellow-800 border-yellow-200"
    case "WITHDRAWN": return "bg-muted text-muted-foreground border-border"
    default: return "bg-muted text-muted-foreground"
  }
}

function getTypeLabel(type: string): string {
  return DISCIPLINARY_TYPES.find((t) => t.value === type)?.label ?? type
}

function getStatusLabel(status: string): string {
  return DISCIPLINARY_STATUSES.find((s) => s.value === status)?.label ?? status
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export default function DisciplinaryPage() {
  const { t } = useTranslation()
  const currentUser = useUser()
  const hasPermission = useHasPermission()
  const isAdminOrHR = hasPermission("disciplinary:view")
  const isAdmin = hasPermission("disciplinary:delete")

  const [actions, setActions] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const [filterUserId, setFilterUserId] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterType, setFilterType] = useState("all")
  const [searchName, setSearchName] = useState("")

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [createForm, setCreateForm] = useState({
    userId: "",
    type: "",
    description: "",
    actionDate: "",
    notes: "",
  })
  const [createLoading, setCreateLoading] = useState(false)

  const [detailAction, setDetailAction] = useState<any>(null)
  const [detailForm, setDetailForm] = useState({ status: "", notes: "" })
  const [detailLoading, setDetailLoading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const filters: { userId?: string; status?: string; type?: string } = {}
      if (filterUserId) filters.userId = filterUserId
      if (filterStatus !== "all") filters.status = filterStatus
      if (filterType !== "all") filters.type = filterType

      const [actionsRes, employeesRes] = await Promise.all([
        apiClient.getDisciplinaryActions(filters),
        apiClient.getEmployees({ limit: 500, isActive: true }),
      ])

      if (actionsRes.success) setActions(actionsRes.data ?? [])
      if (employeesRes.success) setEmployees(employeesRes.data ?? [])
    } catch {
      toast.error(t("common.unexpected_error"))
    } finally {
      setLoading(false)
    }
  }, [filterUserId, filterStatus, filterType, t])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!showCreateDialog) {
      setCreateForm({ userId: "", type: "", description: "", actionDate: "", notes: "" })
    }
  }, [showCreateDialog])

  const filteredActions = searchName
    ? actions.filter((a) => {
        const name = `${a.user?.firstName ?? ""} ${a.user?.lastName ?? ""}`.toLowerCase()
        return name.includes(searchName.toLowerCase())
      })
    : actions

  const handleCreate = async () => {
    const validation = validateForm(disciplinarySchema, createForm)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setCreateLoading(true)
    try {
      const res = await apiClient.createDisciplinaryAction({
        userId: createForm.userId,
        type: createForm.type,
        description: createForm.description,
        actionDate: createForm.actionDate,
        notes: createForm.notes || undefined,
      })
      if (res.success) {
        toast.success(t("disciplinary.toast.logged"))
        setShowCreateDialog(false)
        loadData()
      } else {
        toast.error(res.message ?? t("disciplinary.toast.failed_log"))
      }
    } catch (e: any) {
      toast.error(e.message ?? t("disciplinary.toast.failed_log"))
    } finally {
      setCreateLoading(false)
    }
  }

  const handleOpenDetail = (action: any) => {
    setDetailAction(action)
    setDetailForm({ status: action.status, notes: action.notes ?? "" })
  }

  const handleSaveDetail = async () => {
    if (!detailAction) return
    const validation = validateForm(disciplinaryDetailSchema, detailForm)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setDetailLoading(true)
    try {
      const res = await apiClient.updateDisciplinaryAction(detailAction.id, {
        status: detailForm.status,
        notes: detailForm.notes || undefined,
        resolvedAt: detailForm.status === "RESOLVED" ? new Date().toISOString() : undefined,
      })
      if (res.success) {
        toast.success(t("disciplinary.toast.updated"))
        setDetailAction(null)
        loadData()
      } else {
        toast.error(res.message ?? t("disciplinary.toast.failed_update"))
      }
    } catch (e: any) {
      toast.error(e.message ?? t("disciplinary.toast.failed_update"))
    } finally {
      setDetailLoading(false)
    }
  }

  const handleResolve = async (id: string) => {
    try {
      const res = await apiClient.updateDisciplinaryAction(id, {
        status: "RESOLVED",
        resolvedAt: new Date().toISOString(),
      })
      if (res.success) {
        toast.success(t("disciplinary.toast.resolved"))
        loadData()
      } else {
        toast.error(res.message ?? t("disciplinary.toast.failed_resolve"))
      }
    } catch (e: any) {
      toast.error(e.message ?? t("disciplinary.toast.failed_resolve"))
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const res = await apiClient.deleteDisciplinaryAction(id)
      if (res.success) {
        toast.success(t("disciplinary.toast.deleted"))
        loadData()
      } else {
        toast.error(res.message ?? t("disciplinary.toast.failed_delete"))
      }
    } catch (e: any) {
      toast.error(e.message ?? t("disciplinary.toast.failed_delete"))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-7 w-7 text-destructive" />
          <div>
            <h1 className="text-2xl font-bold">{t("disciplinary.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("disciplinary.subtitle")}</p>
          </div>
        </div>
        {isAdminOrHR && (
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t("disciplinary.log_action")}
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("disciplinary.filters")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">{t("disciplinary.search_employee")}</Label>
              <Input
                placeholder="Name..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("disciplinary.employee_id")}</Label>
              <Select value={filterUserId || "all"} onValueChange={(v) => setFilterUserId(v === "all" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder={t("disciplinary.all_employees")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("disciplinary.all_employees")}</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("disciplinary.status")}</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("disciplinary.all_statuses")}</SelectItem>
                  {DISCIPLINARY_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("disciplinary.type")}</Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("disciplinary.all_types")}</SelectItem>
                  {DISCIPLINARY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : filteredActions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <ShieldAlert className="h-10 w-10" />
              <p className="text-sm">{t("disciplinary.no_actions")}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("disciplinary.table.employee")}</TableHead>
                  <TableHead>{t("disciplinary.table.type")}</TableHead>
                  <TableHead>{t("disciplinary.table.date")}</TableHead>
                  <TableHead>{t("disciplinary.table.status")}</TableHead>
                  <TableHead>{t("disciplinary.table.issued_by")}</TableHead>
                  <TableHead className="text-right">{t("disciplinary.table.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredActions.map((action) => (
                  <TableRow key={action.id}>
                    <TableCell className="font-medium">
                      {action.user?.firstName} {action.user?.lastName}
                      <div className="text-xs text-muted-foreground">{action.user?.email}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs border ${getTypeBadgeClass(action.type)}`} variant="outline">
                        {getTypeLabel(action.type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(action.actionDate)}
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs border ${getStatusBadgeClass(action.status)}`} variant="outline">
                        {getStatusLabel(action.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {action.issuedBy?.firstName} {action.issuedBy?.lastName}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isAdminOrHR && action.status === "ACTIVE" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResolve(action.id)}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {t("disciplinary.resolve")}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenDetail(action)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleDelete(action.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("disciplinary.dialogs.log_title")}</SheetTitle>
            <SheetDescription>{t("disciplinary.dialogs.log_desc")}</SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label>{t("disciplinary.dialogs.employee")}</Label>
              <Select value={createForm.userId} onValueChange={(v) => setCreateForm((p) => ({ ...p, userId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder={t("disciplinary.dialogs.select_employee")} />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("disciplinary.dialogs.type")}</Label>
              <Select value={createForm.type} onValueChange={(v) => setCreateForm((p) => ({ ...p, type: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder={t("disciplinary.dialogs.select_type")} />
                </SelectTrigger>
                <SelectContent>
                  {DISCIPLINARY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("disciplinary.dialogs.action_date")}</Label>
              <Input
                type="date"
                value={createForm.actionDate}
                onChange={(e) => setCreateForm((p) => ({ ...p, actionDate: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("disciplinary.dialogs.description")}</Label>
              <Textarea
                rows={3}
                placeholder={t("disciplinary.dialogs.desc_placeholder")}
                value={createForm.description}
                onChange={(e) => setCreateForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("disciplinary.dialogs.notes")}</Label>
              <Textarea
                rows={2}
                placeholder={t("disciplinary.dialogs.notes_placeholder")}
                value={createForm.notes}
                onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>
          <SheetFooter className="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} disabled={createLoading}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleCreate} disabled={createLoading}>
              {createLoading ? t("disciplinary.dialogs.logging") : t("disciplinary.dialogs.log_button")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet open={!!detailAction} onOpenChange={(open) => { if (!open) setDetailAction(null) }}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("disciplinary.dialogs.detail_title")}</SheetTitle>
            <SheetDescription>{t("disciplinary.dialogs.detail_desc")}</SheetDescription>
          </SheetHeader>
          {detailAction && (
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs">{t("disciplinary.table.employee")}</span>
                  <span className="font-medium">{detailAction.user?.firstName} {detailAction.user?.lastName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">{t("disciplinary.dialogs.issued_by")}</span>
                  <span className="font-medium">{detailAction.issuedBy?.firstName} {detailAction.issuedBy?.lastName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">{t("disciplinary.table.type")}</span>
                  <Badge className={`text-xs border mt-1 ${getTypeBadgeClass(detailAction.type)}`} variant="outline">
                    {getTypeLabel(detailAction.type)}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs">{t("disciplinary.table.date")}</span>
                  <span>{formatDate(detailAction.actionDate)}</span>
                </div>
                {detailAction.resolvedAt && (
                  <div>
                    <span className="text-muted-foreground block text-xs">{t("disciplinary.dialogs.resolved_at")}</span>
                    <span>{formatDate(detailAction.resolvedAt)}</span>
                  </div>
                )}
              </div>
              <div>
                <span className="text-muted-foreground block text-xs mb-1">{t("common.description")}</span>
                <p className="text-sm bg-muted/40 rounded p-2">{detailAction.description}</p>
              </div>
              {isAdminOrHR && (
                <>
                  <div className="space-y-2">
                    <Label>{t("disciplinary.dialogs.status")}</Label>
                    <Select
                      value={detailForm.status}
                      onValueChange={(v) => setDetailForm((p) => ({ ...p, status: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DISCIPLINARY_STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("common.notes")}</Label>
                    <Textarea
                      rows={3}
                      value={detailForm.notes}
                      onChange={(e) => setDetailForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder={t("disciplinary.dialogs.add_notes")}
                    />
                  </div>
                </>
              )}
              {!isAdminOrHR && detailAction.notes && (
                <div>
                  <span className="text-muted-foreground block text-xs mb-1">{t("common.notes")}</span>
                  <p className="text-sm bg-muted/40 rounded p-2">{detailAction.notes}</p>
                </div>
              )}
            </div>
          )}
          <SheetFooter className="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4">
            <Button variant="outline" onClick={() => setDetailAction(null)} disabled={detailLoading}>
              {t("common.close")}
            </Button>
            {isAdminOrHR && (
              <Button onClick={handleSaveDetail} disabled={detailLoading}>
                {detailLoading ? t("disciplinary.dialogs.saving") : t("disciplinary.dialogs.save")}
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
