"use client"

import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import { toast } from "sonner"
import { Gift, Loader2 } from "lucide-react"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

export const BENEFIT_TYPES = [
  { value: "HEALTH", label: "Health Insurance" },
  { value: "DENTAL", label: "Dental" },
  { value: "VISION", label: "Vision" },
  { value: "PENSION", label: "Pension / Retirement" },
  { value: "LIFE_INSURANCE", label: "Life Insurance" },
  { value: "OTHER", label: "Other" },
] as const

export type BenefitPlanFormPlan = {
  id: string
  name: string
  description: string | null
  type: string
  isActive: boolean
}

type BenefitPlanSheetProps = {
  open: boolean
  onClose: () => void
  mode: "create" | "edit"
  plan?: BenefitPlanFormPlan | null
  onSubmit: (body: {
    name: string
    description?: string
    type: string
    isActive: boolean
  }) => Promise<boolean>
}

const emptyForm = () => ({
  name: "",
  description: "",
  type: "",
  isActive: true,
})

export function BenefitPlanSheet({
  open,
  onClose,
  mode,
  plan,
  onSubmit,
}: BenefitPlanSheetProps) {
  const { t } = useTranslation("benefits")
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)

  const benefitPlanSchema = z.object({
    name: requiredText(t("name"), LIMITS.NAME),
    type: requiredText(t("type_label"), LIMITS.TINY),
    description: optionalLongText(t("description"), LIMITS.LONG),
    isActive: z.boolean(),
  })

  useEffect(() => {
    if (!open) return
    if (mode === "edit" && plan) {
      setForm({
        name: plan.name,
        description: plan.description ?? "",
        type: plan.type,
        isActive: plan.isActive,
      })
    } else {
      setForm(emptyForm())
    }
  }, [open, mode, plan])

  function handleClose() {
    if (busy) return
    setForm(emptyForm())
    onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(benefitPlanSchema, form)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setBusy(true)
    try {
      const ok = await onSubmit({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        type: form.type,
        isActive: form.isActive,
      })
      if (ok) {
        setForm(emptyForm())
        onClose()
      }
    } finally {
      setBusy(false)
    }
  }

  const isCreate = mode === "create"

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Gift className="h-4 w-4" />
            {isCreate ? t("dialogs.create_plan") : t("dialogs.edit_plan")}
          </SheetTitle>
          <SheetDescription>
            {isCreate
              ? t("dialogs.sheet_desc_create")
              : t("dialogs.sheet_desc_edit")}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="plan-name">{t("name")} *</Label>
              <Input
                id="plan-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                disabled={busy}
                placeholder={t("placeholder_name")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-type">{t("type_label")} *</Label>
              <Select
                value={form.type}
                onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}
                disabled={busy}
              >
                <SelectTrigger id="plan-type">
                  <SelectValue placeholder={t("placeholder_type")} />
                </SelectTrigger>
                <SelectContent>
                  {BENEFIT_TYPES.map((bt) => (
                    <SelectItem key={bt.value} value={bt.value}>
                      {t(`type.${bt.value}` as any, { defaultValue: bt.label })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-desc">{t("description")}</Label>
              <Textarea
                id="plan-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                disabled={busy}
                placeholder={t("placeholder_description")}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">{t("active")}</Label>
                <p className="text-sm text-muted-foreground">
                  {t("active_desc")}
                </p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
                disabled={busy}
              />
            </div>
          </div>

          <SheetFooter className="shrink-0 flex-row gap-3 border-t bg-background px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={handleClose}
              disabled={busy}
            >
              {t("common.cancel", { ns: "common", defaultValue: "Cancel" })}
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={busy || !form.name.trim() || !form.type}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isCreate ? t("toast.plan_created") : t("save_changes")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

