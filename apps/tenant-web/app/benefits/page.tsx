"use client"

import { useState, useEffect, useCallback } from "react"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"

const benefitPlanSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  type: requiredText("Type", LIMITS.TINY),
  description: optionalLongText("Description", LIMITS.LONG),
  isActive: z.boolean(),
})
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { Gift, Plus, Edit, Trash2, CheckCircle2, XCircle, Clock } from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"

// ── Types ──────────────────────────────────────────────────────────────────────

interface BenefitPlan {
  id: string
  name: string
  description: string | null
  type: string
  isActive: boolean
  createdAt: string
  enrollment?: {
    id: string
    status: string
    enrolledAt: string
  } | null
}

interface Enrollment {
  id: string
  status: string
  enrolledAt: string
  plan: BenefitPlan
  user: { id: string; firstName: string; lastName: string; email: string }
}

// ── Constants ──────────────────────────────────────────────────────────────────

const BENEFIT_TYPES = [
  { value: "HEALTH", label: "Health Insurance" },
  { value: "DENTAL", label: "Dental" },
  { value: "VISION", label: "Vision" },
  { value: "PENSION", label: "Pension / Retirement" },
  { value: "LIFE_INSURANCE", label: "Life Insurance" },
  { value: "OTHER", label: "Other" },
]

const TYPE_COLORS: Record<string, string> = {
  HEALTH: "bg-green-100 text-green-800 border-green-200",
  DENTAL: "bg-blue-100 text-blue-800 border-blue-200",
  VISION: "bg-purple-100 text-purple-800 border-purple-200",
  PENSION: "bg-amber-100 text-amber-800 border-amber-200",
  LIFE_INSURANCE: "bg-rose-100 text-rose-800 border-rose-200",
  OTHER: "bg-muted text-muted-foreground border-border",
}

const ENROLLMENT_STATUS_META: Record<string, { label: string; icon: React.ReactNode; cls: string }> = {
  ACTIVE:    { label: "Enrolled",  icon: <CheckCircle2 className="h-3.5 w-3.5" />, cls: "bg-green-100 text-green-800 border-green-200" },
  WAIVED:    { label: "Waived",    icon: <XCircle className="h-3.5 w-3.5" />,      cls: "bg-muted text-muted-foreground border-border" },
  PENDING:   { label: "Pending",   icon: <Clock className="h-3.5 w-3.5" />,         cls: "bg-amber-100 text-amber-800 border-amber-200" },
  CANCELLED: { label: "Cancelled", icon: <XCircle className="h-3.5 w-3.5" />,      cls: "bg-destructive/10 text-destructive border-destructive/20" },
}

function typeMeta(type: string) {
  return BENEFIT_TYPES.find((t) => t.value === type)?.label ?? type
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// ── Plan card (employee view) ──────────────────────────────────────────────────

function PlanCard({ plan, onEnroll }: { plan: BenefitPlan; onEnroll: (planId: string, status: string) => void }) {
  const statusMeta = plan.enrollment ? ENROLLMENT_STATUS_META[plan.enrollment.status] : null
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base">{plan.name}</CardTitle>
            {plan.description && <CardDescription className="mt-1 line-clamp-2">{plan.description}</CardDescription>}
          </div>
          <Badge className={`border text-xs shrink-0 ${TYPE_COLORS[plan.type] ?? TYPE_COLORS.OTHER}`}>
            {typeMeta(plan.type)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {statusMeta ? (
          <div className="flex items-center justify-between">
            <Badge className={`border flex items-center gap-1 text-xs ${statusMeta.cls}`}>
              {statusMeta.icon}
              {statusMeta.label}
            </Badge>
            {plan.enrollment?.status === "ACTIVE" ? (
              <Button size="sm" variant="ghost" className="text-muted-foreground h-7 text-xs" onClick={() => onEnroll(plan.id, "WAIVED")}>
                Waive
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onEnroll(plan.id, "ACTIVE")}>
                Enroll
              </Button>
            )}
          </div>
        ) : (
          <Button size="sm" className="w-full h-8 text-xs" onClick={() => onEnroll(plan.id, "ACTIVE")}>
            Enroll
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

function BenefitsContent() {
  const user = useUser()
  const isHrAdmin = user?.role === "ADMIN" || user?.role === "HR"

  // Employee state
  const [myPlans, setMyPlans] = useState<BenefitPlan[]>([])
  const [myPlansLoading, setMyPlansLoading] = useState(true)

  // HR admin state
  const [allPlans, setAllPlans] = useState<BenefitPlan[]>([])
  const [allPlansLoading, setAllPlansLoading] = useState(false)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false)

  // Plan dialog
  const [planDialog, setPlanDialog] = useState<"new" | BenefitPlan | null>(null)
  const [planForm, setPlanForm] = useState({ name: "", description: "", type: "", isActive: true })
  const [planSubmitting, setPlanSubmitting] = useState(false)
  const [deletePlan, setDeletePlan] = useState<BenefitPlan | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadMyPlans = useCallback(async () => {
    setMyPlansLoading(true)
    try {
      const r = await apiClient.listBenefitPlansWithEnrollment()
      if (r.success) setMyPlans(Array.isArray(r.data) ? r.data as BenefitPlan[] : [])
    } catch { /* ignore */ }
    finally { setMyPlansLoading(false) }
  }, [])

  const loadAllPlans = useCallback(async () => {
    setAllPlansLoading(true)
    try {
      const r = await apiClient.listBenefitPlans()
      if (r.success) setAllPlans(Array.isArray(r.data) ? r.data as BenefitPlan[] : [])
    } catch { /* ignore */ }
    finally { setAllPlansLoading(false) }
  }, [])

  const loadEnrollments = useCallback(async () => {
    setEnrollmentsLoading(true)
    try {
      const r = await apiClient.listBenefitEnrollments()
      if (r.success) setEnrollments(Array.isArray(r.data) ? r.data as Enrollment[] : [])
    } catch { /* ignore */ }
    finally { setEnrollmentsLoading(false) }
  }, [])

  useEffect(() => { void loadMyPlans() }, [loadMyPlans])
  useEffect(() => {
    if (isHrAdmin) {
      void loadAllPlans()
      void loadEnrollments()
    }
  }, [isHrAdmin, loadAllPlans, loadEnrollments])

  async function handleEnroll(planId: string, status: string) {
    try {
      const r = await apiClient.enrollBenefit({ planId, status })
      if (r.success) {
        toast.success(status === "ACTIVE" ? "Enrolled successfully" : "Enrollment waived")
        await loadMyPlans()
      } else {
        toast.error(r.message || "Failed to update enrollment")
      }
    } catch {
      toast.error("Failed to update enrollment")
    }
  }

  function openNewPlan() {
    setPlanForm({ name: "", description: "", type: "", isActive: true })
    setPlanDialog("new")
  }

  function openEditPlan(plan: BenefitPlan) {
    setPlanForm({ name: plan.name, description: plan.description ?? "", type: plan.type, isActive: plan.isActive })
    setPlanDialog(plan)
  }

  async function handlePlanSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(benefitPlanSchema, planForm)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setPlanSubmitting(true)
    try {
      const body = { name: planForm.name, description: planForm.description || undefined, type: planForm.type, isActive: planForm.isActive }
      const r = planDialog === "new"
        ? await apiClient.createBenefitPlan(body)
        : await apiClient.updateBenefitPlan((planDialog as BenefitPlan).id, body)
      if (r.success) {
        toast.success(planDialog === "new" ? "Plan created" : "Plan updated")
        setPlanDialog(null)
        await loadAllPlans()
        await loadMyPlans()
      } else {
        toast.error(r.message || "Failed to save plan")
      }
    } catch {
      toast.error("Failed to save plan")
    } finally {
      setPlanSubmitting(false)
    }
  }

  async function handleDeletePlan() {
    if (!deletePlan) return
    setDeleting(true)
    try {
      const r = await apiClient.deleteBenefitPlan(deletePlan.id)
      if (r.success) {
        toast.success("Plan deleted")
        setDeletePlan(null)
        await loadAllPlans()
      } else {
        toast.error(r.message || "Failed to delete plan")
      }
    } catch {
      toast.error("Failed to delete plan")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">Benefits</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isHrAdmin ? "Manage benefit plans and employee enrollments." : "View and enroll in available benefit plans."}
          </p>
        </div>
        {isHrAdmin && (
          <Button onClick={openNewPlan}>
            <Plus className="h-4 w-4 mr-2" />
            New plan
          </Button>
        )}
      </div>

      {isHrAdmin ? (
        <Tabs defaultValue="plans">
          <TabsList>
            <TabsTrigger value="plans">Plans ({allPlans.length})</TabsTrigger>
            <TabsTrigger value="enrollments">Enrollments ({enrollments.length})</TabsTrigger>
            <TabsTrigger value="my-enrollment">My Enrollment</TabsTrigger>
          </TabsList>

          {/* All plans */}
          <TabsContent value="plans" className="mt-4">
            {allPlansLoading ? (
              <div className="flex items-center justify-center py-16"><BrandSpinner /></div>
            ) : allPlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl text-center">
                <Gift className="h-10 w-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No benefit plans yet. Create one to get started.</p>
              </div>
            ) : (
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-24" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allPlans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell>
                          <p className="font-medium text-sm">{plan.name}</p>
                          {plan.description && <p className="text-xs text-muted-foreground line-clamp-1">{plan.description}</p>}
                        </TableCell>
                        <TableCell>
                          <Badge className={`border text-xs ${TYPE_COLORS[plan.type] ?? TYPE_COLORS.OTHER}`}>
                            {typeMeta(plan.type)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={plan.isActive ? "default" : "secondary"} className="text-xs">
                            {plan.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Edit plan" onClick={() => openEditPlan(plan)}>
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label="Delete plan" onClick={() => setDeletePlan(plan)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* All enrollments */}
          <TabsContent value="enrollments" className="mt-4">
            {enrollmentsLoading ? (
              <div className="flex items-center justify-center py-16"><BrandSpinner /></div>
            ) : enrollments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl text-center">
                <p className="text-sm text-muted-foreground">No enrollments yet</p>
              </div>
            ) : (
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Enrolled</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {enrollments.map((enr) => {
                      const meta = ENROLLMENT_STATUS_META[enr.status]
                      return (
                        <TableRow key={enr.id}>
                          <TableCell>
                            <p className="text-sm font-medium">{enr.user.firstName} {enr.user.lastName}</p>
                            <p className="text-xs text-muted-foreground">{enr.user.email}</p>
                          </TableCell>
                          <TableCell className="text-sm">{enr.plan.name}</TableCell>
                          <TableCell>
                            <Badge className={`border text-xs ${TYPE_COLORS[enr.plan.type] ?? TYPE_COLORS.OTHER}`}>
                              {typeMeta(enr.plan.type)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {meta && (
                              <Badge className={`border flex items-center gap-1 text-xs w-fit ${meta.cls}`}>
                                {meta.icon}
                                {meta.label}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{fmtDate(enr.enrolledAt)}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* HR's own enrollment */}
          <TabsContent value="my-enrollment" className="mt-4">
            {myPlansLoading ? (
              <div className="flex items-center justify-center py-16"><BrandSpinner /></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {myPlans.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8">No active benefit plans available</p>
                ) : (
                  myPlans.map((plan) => <PlanCard key={plan.id} plan={plan} onEnroll={handleEnroll} />)
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      ) : (
        /* Employee view */
        <div>
          {myPlansLoading ? (
            <div className="flex items-center justify-center py-16"><BrandSpinner /></div>
          ) : myPlans.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border rounded-xl text-center">
              <Gift className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No benefit plans available</p>
              <p className="text-xs text-muted-foreground mt-1">Check back later or contact HR.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myPlans.map((plan) => <PlanCard key={plan.id} plan={plan} onEnroll={handleEnroll} />)}
            </div>
          )}
        </div>
      )}

      {/* Plan sheet */}
      <Sheet open={!!planDialog} onOpenChange={(v) => { if (!v) setPlanDialog(null) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Gift className="h-4 w-4" />
              {planDialog === "new" ? "Create Benefit Plan" : "Edit Benefit Plan"}
            </SheetTitle>
            <SheetDescription>
              {planDialog === "new"
                ? "Add a benefit plan employees can enroll in."
                : "Update plan details and visibility."}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handlePlanSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="plan-name">Name *</Label>
                <Input
                  id="plan-name"
                  value={planForm.name}
                  onChange={(e) => setPlanForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  placeholder="e.g. Comprehensive Health"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-type">Type *</Label>
                <Select value={planForm.type} onValueChange={(v) => setPlanForm((f) => ({ ...f, type: v }))}>
                  <SelectTrigger id="plan-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {BENEFIT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-desc">Description</Label>
                <Textarea
                  id="plan-desc"
                  rows={4}
                  value={planForm.description}
                  onChange={(e) => setPlanForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="What this plan covers…"
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">Active</Label>
                  <p className="text-sm text-muted-foreground">Visible to employees for enrollment</p>
                </div>
                <Switch
                  checked={planForm.isActive}
                  onCheckedChange={(v) => setPlanForm((f) => ({ ...f, isActive: v }))}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setPlanDialog(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={planSubmitting || !planForm.name || !planForm.type}
              >
                {planSubmitting ? "Saving…" : planDialog === "new" ? "Create plan" : "Save changes"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete confirm */}
      <AlertDialog open={!!deletePlan} onOpenChange={(v) => { if (!v) setDeletePlan(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete plan?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deletePlan?.name}</strong> and all associated enrollments will be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={handleDeletePlan} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function BenefitsPage() {
  return (
    <ProtectedRoute>
      <BenefitsContent />
    </ProtectedRoute>
  )
}
