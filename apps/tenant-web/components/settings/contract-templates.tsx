"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Plus, Edit, Trash2, RefreshCw, FileText } from "lucide-react"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { z } from "zod"
import { requiredText, validateForm, LIMITS } from "@/lib/validation/limits"

const templateSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  type: requiredText("Type", LIMITS.TINY),
  body: requiredText("Body", LIMITS.BODY),
})

const CONTRACT_TYPES = [
  { value: "OFFER_LETTER", label: "Offer Letter" },
  { value: "EMPLOYMENT_CONTRACT", label: "Employment Contract" },
  { value: "NDA", label: "NDA" },
  { value: "AMENDMENT", label: "Amendment" },
  { value: "PROBATION_CONFIRMATION", label: "Probation Confirmation" },
]

const TYPE_BADGE_COLORS: Record<string, string> = {
  OFFER_LETTER: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  EMPLOYMENT_CONTRACT: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  NDA: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  AMENDMENT: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  PROBATION_CONFIRMATION: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
}

const VARIABLE_HINT =
  "Available variables: {{employeeName}}, {{firstName}}, {{lastName}}, {{email}}, {{position}}, {{department}}, {{salary}}, {{role}}, {{startDate}}, {{today}}"

interface Template {
  id: string
  name: string
  type: string
  body: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const emptyForm = { name: "", type: "", body: "", isActive: true }

export function ContractTemplates() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadTemplates = async () => {
    setLoading(true)
    try {
      const res = await apiClient.getContractTemplates()
      if (res.success) setTemplates(res.data ?? [])
      else toast.error(res.message || "Failed to load templates")
    } catch {
      toast.error("Failed to load contract templates")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTemplates()
  }, [])

  const openCreate = () => {
    setEditingTemplate(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  const openEdit = (t: Template) => {
    setEditingTemplate(t)
    setForm({ name: t.name, type: t.type, body: t.body, isActive: t.isActive })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    const validation = validateForm(templateSchema, form)
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }

    setSaving(true)
    try {
      let res
      if (editingTemplate) {
        res = await apiClient.updateContractTemplate(editingTemplate.id, form)
      } else {
        res = await apiClient.createContractTemplate(form)
      }
      if (res.success) {
        toast.success(editingTemplate ? "Template updated" : "Template created")
        setDialogOpen(false)
        loadTemplates()
      } else {
        toast.error(res.message || "Failed to save template")
      }
    } catch {
      toast.error("Failed to save template")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      const res = await apiClient.deleteContractTemplate(deleteId)
      if (res.success) {
        toast.success("Template deleted")
        setDeleteId(null)
        loadTemplates()
      } else {
        toast.error(res.message || "Failed to delete template")
      }
    } catch {
      toast.error("Failed to delete template")
    } finally {
      setDeleting(false)
    }
  }

  const getTypeLabel = (value: string) =>
    CONTRACT_TYPES.find((t) => t.value === value)?.label ?? value

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Contract Templates
            </CardTitle>
            <CardDescription>
              Manage reusable contract and offer letter templates with dynamic variables
            </CardDescription>
          </div>
          <Button onClick={openCreate} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Template
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p>No contract templates yet.</p>
              <p className="text-sm mt-1">Create your first template to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border p-4 gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{t.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_BADGE_COLORS[t.type] ?? "bg-muted text-muted-foreground"}`}
                        >
                          {getTypeLabel(t.type)}
                        </span>
                        <Badge
                          variant={t.isActive ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {t.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => openEdit(t)}>
                      <Edit className="h-3.5 w-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleteId(t.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit sheet */}
      <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{editingTemplate ? "Edit Template" : "New Contract Template"}</SheetTitle>
            <SheetDescription>
              {editingTemplate ? "Update template name, type, or body." : "Create a reusable contract template with merge variables."}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="ct-name">Name</Label>
                <Input
                  id="ct-name"
                  placeholder="e.g. Standard Offer Letter"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-type">Type</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}>
                  <SelectTrigger id="ct-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTRACT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ct-body">Body</Label>
                <Textarea
                  id="ct-body"
                  placeholder={"Dear {{employeeName}},\n\nWe are pleased to offer you the position of {{position}}..."}
                  rows={10}
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  className="font-mono text-sm resize-y"
                />
                <p className="text-xs text-muted-foreground">{VARIABLE_HINT}</p>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  id="ct-active"
                  checked={form.isActive}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
                />
                <Label htmlFor="ct-active">Active</Label>
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => setDialogOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={handleSave} disabled={saving}>
                {saving && <RefreshCw className="mr-2 h-4 w-4 animate-spin" />}
                {editingTemplate ? "Save changes" : "Create template"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Template</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this contract template? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting && <RefreshCw className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
