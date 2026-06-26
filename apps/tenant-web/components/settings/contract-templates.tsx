"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { FileText, Plus, Edit, Trash2, Save, X, RefreshCw, Clock, Pencil, Eye } from "lucide-react"
import { useContractTemplates, useCreateContractTemplate, useUpdateContractTemplate, useDeleteContractTemplate } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { RichTextEditor } from "@/components/ui/rich-text-editor"
import { useTranslation } from "react-i18next"

// Must match the `type` enum accepted by the tenant-api route validation.
const CONTRACT_TYPES = [
  { value: "EMPLOYMENT_CONTRACT", label: "Employment Contract" },
  { value: "OFFER_LETTER", label: "Offer Letter" },
  { value: "NDA", label: "NDA" },
  { value: "AMENDMENT", label: "Amendment" },
  { value: "PROBATION_CONFIRMATION", label: "Probation Confirmation" },
] as const

const DEFAULT_CONTRACT_TYPE = "EMPLOYMENT_CONTRACT"

export function ContractTemplates() {
  const { t } = useTranslation()
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<any>(null)
  const [showPreview, setShowPreview] = useState(false)

  const { data: templates = [], isLoading } = useContractTemplates()
  const createMutation = useCreateContractTemplate()
  const updateMutation = useUpdateContractTemplate()
  const deleteMutation = useDeleteContractTemplate()

  const [formData, setFormData] = useState({
    name: "",
    content: "",
    category: DEFAULT_CONTRACT_TYPE as string,
  })

  const handleOpenSheet = (template?: any) => {
    if (template) {
      setEditingTemplate(template)
      const type = template.type || template.category
      setFormData({
        name: template.name,
        content: template.body || template.content || "",
        category: CONTRACT_TYPES.some((c) => c.value === type) ? type : DEFAULT_CONTRACT_TYPE,
      })
    } else {
      setEditingTemplate(null)
      setFormData({ name: "", content: "", category: DEFAULT_CONTRACT_TYPE })
    }
    setShowPreview(false)
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim() || !formData.content.trim()) {
      toast.error(t('validation.fix_errors'))
      return
    }

    const payload = {
      name: formData.name,
      body: formData.content,
      type: formData.category,
    }

    try {
      if (editingTemplate) {
        await updateMutation.mutateAsync({ id: editingTemplate.id, updates: payload })
        toast.success(t('profile.update_success'))
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(t('profile.company_saved'))
      }
      setIsSheetOpen(false)
    } catch (err) {}
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">{t('settings.contract_templates_title')}</h2>
          <p className="text-sm text-muted-foreground">{t('settings.contract_templates_desc')}</p>
        </div>
        <Button onClick={() => handleOpenSheet()}>
          <Plus className="h-4 w-4 mr-2" />
          {t('settings.contract_templates.add_button')}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settings.contract_templates.table.name')}</TableHead>
                <TableHead>{t('profile.category')}</TableHead>
                <TableHead>{t('profile.updated')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center"><RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
              ) : templates.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">{t('settings.contract_templates.table.no_results')}</TableCell></TableRow>
              ) : (
                templates.map((tpl: any) => (
                  <TableRow key={tpl.id}>
                    <TableCell className="font-bold">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-blue-500" />
                        {tpl.name}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {CONTRACT_TYPES.find((c) => c.value === (tpl.type || tpl.category))?.label || tpl.type || tpl.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3" />
                        {new Date(tpl.updatedAt).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenSheet(tpl)}><Edit className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteMutation.mutate(tpl.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-4xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 py-5 border-b">
            <SheetTitle>{editingTemplate ? t('settings.contract_templates.edit_title') : t('settings.contract_templates.add_title')}</SheetTitle>
            <SheetDescription>{editingTemplate ? t('settings.contract_templates.edit_desc') : t('settings.contract_templates.add_desc')}</SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="tpl-name">{t('settings.contract_templates.label.name')}</Label>
                  <Input id="tpl-name" value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} required placeholder={t('settings.contract_templates.placeholder.name')} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tpl-cat">{t('profile.category')}</Label>
                  <Select value={formData.category} onValueChange={(val) => setFormData(p => ({ ...p, category: val }))}>
                    <SelectTrigger id="tpl-cat">
                      <SelectValue placeholder={t('settings.contract_templates.placeholder.category')} />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTRACT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t('settings.contract_templates.label.content')}</Label>
                  <div className="inline-flex rounded-md border p-0.5">
                    <Button
                      type="button"
                      variant={showPreview ? "ghost" : "secondary"}
                      size="sm"
                      className="h-7 gap-1.5 px-2.5"
                      onClick={() => setShowPreview(false)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {t('settings.contract_templates.edit_tab', 'Edit')}
                    </Button>
                    <Button
                      type="button"
                      variant={showPreview ? "secondary" : "ghost"}
                      size="sm"
                      className="h-7 gap-1.5 px-2.5"
                      onClick={() => setShowPreview(true)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t('settings.contract_templates.preview_tab', 'Preview')}
                    </Button>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground italic">
                  {t('settings.contract_templates.variables_help')}
                </p>
                {showPreview ? (
                  <div className="h-[380px] overflow-hidden rounded-md border bg-white">
                    {formData.content.trim() ? (
                      <iframe
                        title={t('settings.contract_templates.preview_tab', 'Preview')}
                        srcDoc={formData.content}
                        sandbox=""
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        {t('settings.contract_templates.preview_empty', 'Nothing to preview yet — add some content first.')}
                      </div>
                    )}
                  </div>
                ) : (
                  <RichTextEditor
                    className="contract-editor"
                    value={formData.content}
                    onChange={(val) => setFormData(p => ({ ...p, content: val }))}
                    height="380px"
                  />
                )}
              </div>
            </div>

            <div className="shrink-0 flex justify-end gap-3 px-6 py-4 border-t bg-muted/20">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {(createMutation.isPending || updateMutation.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                {editingTemplate ? t('common.save') : t('common.add')}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
