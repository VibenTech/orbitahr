"use client"

import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import { toast } from "sonner"
import { Gift, Loader2 } from "lucide-react"
import { LIMITS, requiredText, optionalText, optionalLongText, optionalMoneyString, validateForm } from "@/lib/validation/limits"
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
  { value: "HSA", label: "HSA (Health Savings Account)" },
  { value: "FSA", label: "FSA (Flexible Spending Account)" },
  { value: "RETIREMENT_401K", label: "401(k) Plan" },
  { value: "COBRA", label: "COBRA continuation" },
  { value: "OTHER", label: "Other" },
] as const

export type BenefitPlanFormPlan = {
  id: string
  name: string
  description: string | null
  type: string
  isActive: boolean
  carrier?: string | null
  deductible?: any
  copay?: any
  coinsurance?: number | null
  outOfPocketMax?: any
  employerContribution?: any
  employeeCost?: any
  coverageDetails?: any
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
    carrier?: string
    deductible?: number
    copay?: number
    coinsurance?: number
    outOfPocketMax?: number
    employerContribution?: number
    employeeCost?: number
    coverageDetails?: any
  }) => Promise<boolean>
}

const emptyForm = () => ({
  name: "",
  description: "",
  type: "",
  isActive: true,
  carrier: "",
  deductible: "",
  copay: "",
  coinsurance: "",
  outOfPocketMax: "",
  employerContribution: "",
  employeeCost: "",
  vestingSchedule: "IMMEDIATE",
  employerMatchPercent: "",
  employerMatchMax: "",
  providerNetworkUrl: "",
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
    carrier: optionalText("Carrier", LIMITS.SHORT),
    deductible: optionalMoneyString("Deductible"),
    copay: optionalMoneyString("Copay"),
    coinsurance: z.string().optional().refine(
      (v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100),
      "Coinsurance must be a percentage between 0 and 100"
    ),
    outOfPocketMax: optionalMoneyString("Out of pocket max"),
    employerContribution: optionalMoneyString("Employer contribution"),
    employeeCost: optionalMoneyString("Employee cost"),
    vestingSchedule: z.string().optional(),
    employerMatchPercent: z.string().optional().refine(
      (v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100),
      "Employer match percentage must be between 0 and 100"
    ),
    employerMatchMax: z.string().optional().refine(
      (v) => !v || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100),
      "Employer match limit must be between 0 and 100"
    ),
    providerNetworkUrl: z.string().optional(),
  })

  useEffect(() => {
    if (!open) return
    if (mode === "edit" && plan) {
      setForm({
        name: plan.name,
        description: plan.description ?? "",
        type: plan.type,
        isActive: plan.isActive,
        carrier: plan.carrier ?? "",
        deductible: plan.deductible != null ? String(plan.deductible) : "",
        copay: plan.copay != null ? String(plan.copay) : "",
        coinsurance: plan.coinsurance != null ? String(Math.round(plan.coinsurance * 100)) : "",
        outOfPocketMax: plan.outOfPocketMax != null ? String(plan.outOfPocketMax) : "",
        employerContribution: plan.employerContribution != null ? String(plan.employerContribution) : "",
        employeeCost: plan.employeeCost != null ? String(plan.employeeCost) : "",
        vestingSchedule: plan.coverageDetails?.vestingSchedule ?? "IMMEDIATE",
        employerMatchPercent: plan.coverageDetails?.employerMatchPercent != null ? String(plan.coverageDetails.employerMatchPercent) : "",
        employerMatchMax: plan.coverageDetails?.employerMatchMax != null ? String(plan.coverageDetails.employerMatchMax) : "",
        providerNetworkUrl: plan.coverageDetails?.providerNetworkUrl ?? "",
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
      const details: any = {}
      if (form.type === "RETIREMENT_401K") {
        details.vestingSchedule = form.vestingSchedule
        details.employerMatchPercent = form.employerMatchPercent ? Number(form.employerMatchPercent) : 0
        details.employerMatchMax = form.employerMatchMax ? Number(form.employerMatchMax) : 0
      } else if (form.type === "HEALTH" || form.type === "DENTAL" || form.type === "VISION") {
        details.providerNetworkUrl = form.providerNetworkUrl
      }

      const ok = await onSubmit({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        type: form.type,
        isActive: form.isActive,
        carrier: form.carrier.trim() || undefined,
        deductible: form.deductible ? Number(form.deductible) : undefined,
        copay: form.copay ? Number(form.copay) : undefined,
        coinsurance: form.coinsurance ? Number(form.coinsurance) / 100 : undefined,
        outOfPocketMax: form.outOfPocketMax ? Number(form.outOfPocketMax) : undefined,
        employerContribution: form.employerContribution ? Number(form.employerContribution) : undefined,
        employeeCost: form.employeeCost ? Number(form.employeeCost) : undefined,
        coverageDetails: details,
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

            {/* Carrier Name */}
            {form.type && (
              <div className="space-y-2">
                <Label htmlFor="plan-carrier">Carrier / Provider</Label>
                <Input
                  id="plan-carrier"
                  value={form.carrier}
                  onChange={(e) => setForm((f) => ({ ...f, carrier: e.target.value }))}
                  disabled={busy}
                  placeholder="e.g. Aetna, Fidelity, Blue Cross"
                />
              </div>
            )}

            {/* Health / Dental / Vision Coverage details */}
            {(form.type === "HEALTH" || form.type === "DENTAL" || form.type === "VISION") && (
              <div className="border border-border/60 rounded-lg p-4 bg-muted/30 space-y-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Coverage & Cost Details</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="plan-deductible">Deductible ($)</Label>
                    <Input
                      id="plan-deductible"
                      type="number"
                      value={form.deductible}
                      onChange={(e) => setForm((f) => ({ ...f, deductible: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 1500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-copay">Copay ($)</Label>
                    <Input
                      id="plan-copay"
                      type="number"
                      value={form.copay}
                      onChange={(e) => setForm((f) => ({ ...f, copay: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 25"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="plan-coinsurance">Coinsurance (%)</Label>
                    <Input
                      id="plan-coinsurance"
                      type="number"
                      min="0"
                      max="100"
                      value={form.coinsurance}
                      onChange={(e) => setForm((f) => ({ ...f, coinsurance: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 20"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-oop">Out of Pocket Max ($)</Label>
                    <Input
                      id="plan-oop"
                      type="number"
                      value={form.outOfPocketMax}
                      onChange={(e) => setForm((f) => ({ ...f, outOfPocketMax: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 5000"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-network">Provider Network Link</Label>
                  <Input
                    id="plan-network"
                    value={form.providerNetworkUrl}
                    onChange={(e) => setForm((f) => ({ ...f, providerNetworkUrl: e.target.value }))}
                    disabled={busy}
                    placeholder="e.g. https://provider.aetna.com/search"
                  />
                </div>
              </div>
            )}

            {/* 401(k) Retirement configuration */}
            {form.type === "RETIREMENT_401K" && (
              <div className="border border-border/60 rounded-lg p-4 bg-muted/30 space-y-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">401(k) Matching & Vesting</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="plan-match-pct">Employer Match (%)</Label>
                    <Input
                      id="plan-match-pct"
                      type="number"
                      min="0"
                      max="100"
                      value={form.employerMatchPercent}
                      onChange={(e) => setForm((f) => ({ ...f, employerMatchPercent: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 100"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-match-max">Matching Limit (%)</Label>
                    <Input
                      id="plan-match-max"
                      type="number"
                      min="0"
                      max="100"
                      value={form.employerMatchMax}
                      onChange={(e) => setForm((f) => ({ ...f, employerMatchMax: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 4"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-vesting">Vesting Schedule</Label>
                  <Select
                    value={form.vestingSchedule}
                    onValueChange={(v) => setForm((f) => ({ ...f, vestingSchedule: v }))}
                    disabled={busy}
                  >
                    <SelectTrigger id="plan-vesting">
                      <SelectValue placeholder="Vesting Schedule" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IMMEDIATE">Immediate (100% vested)</SelectItem>
                      <SelectItem value="CLIFF_3_YEAR">3-Year Cliff (100% after 3 yrs)</SelectItem>
                      <SelectItem value="GRADED_5_YEAR">5-Year Graded (20% per year)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* General Premium / Contribution details */}
            {form.type && (
              <div className="border border-border/60 rounded-lg p-4 bg-muted/30 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Premium & Funding Structure</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="plan-employee-cost">Employee Cost ($/mo)</Label>
                    <Input
                      id="plan-employee-cost"
                      type="number"
                      value={form.employeeCost}
                      onChange={(e) => setForm((f) => ({ ...f, employeeCost: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 120"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan-employer-contrib">Employer Contribution ($/mo)</Label>
                    <Input
                      id="plan-employer-contrib"
                      type="number"
                      value={form.employerContribution}
                      onChange={(e) => setForm((f) => ({ ...f, employerContribution: e.target.value }))}
                      disabled={busy}
                      placeholder="e.g. 400"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Description */}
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
