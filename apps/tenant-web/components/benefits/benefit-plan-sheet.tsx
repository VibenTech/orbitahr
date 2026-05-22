"use client"

import { useEffect, useState } from "react"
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

const benefitPlanSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  type: requiredText("Type", LIMITS.TINY),
  description: optionalLongText("Description", LIMITS.LONG),
  isActive: z.boolean(),
})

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
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)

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
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Gift className="h-4 w-4" />
            {isCreate ? "Create Benefit Plan" : "Edit Benefit Plan"}
          </SheetTitle>
          <SheetDescription>
            {isCreate
              ? "Add a benefit plan employees can enroll in."
              : "Update plan details and visibility."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="plan-name">Name *</Label>
              <Input
                id="plan-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                disabled={busy}
                placeholder="e.g. Comprehensive Health"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-type">Type *</Label>
              <Select
                value={form.type}
                onValueChange={(v) => setForm((f) => ({ ...f, type: v }))}
                disabled={busy}
              >
                <SelectTrigger id="plan-type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {BENEFIT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-desc">Description</Label>
              <Textarea
                id="plan-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                disabled={busy}
                placeholder="What this plan covers…"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base font-medium">Active</Label>
                <p className="text-sm text-muted-foreground">
                  Visible to employees for enrollment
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
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={busy || !form.name.trim() || !form.type}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isCreate ? "Create plan" : "Save changes"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
