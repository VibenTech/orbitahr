"use client"

import { useState, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { TableSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { Gift, Plus, Edit, Trash2, CheckCircle2, XCircle, Clock } from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { BenefitPlanSheet, BENEFIT_TYPES } from "@/components/benefits/benefit-plan-sheet"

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

const TYPE_COLORS: Record<string, string> = {
  HEALTH: "bg-green-100 text-green-800 border-green-200",
  DENTAL: "bg-blue-100 text-blue-800 border-blue-200",
  VISION: "bg-purple-100 text-purple-800 border-purple-200",
  PENSION: "bg-amber-100 text-amber-800 border-amber-200",
  LIFE_INSURANCE: "bg-rose-100 text-rose-800 border-rose-200",
  OTHER: "bg-muted text-muted-foreground border-border",
}

function useEnrollmentMeta() {
  const { t } = useTranslation("benefits")
  return {
    ACTIVE:    { label: t("enrolled"),  icon: <CheckCircle2 className="h-3.5 w-3.5" />, cls: "bg-green-100 text-green-800 border-green-200" },
    WAIVED:    { label: t("waived"),    icon: <XCircle className="h-3.5 w-3.5" />,      cls: "bg-muted text-muted-foreground border-border" },
    PENDING:   { label: t("pending"),   icon: <Clock className="h-3.5 w-3.5" />,         cls: "bg-amber-100 text-amber-800 border-amber-200" },
    CANCELLED: { label: t("cancelled"), icon: <XCircle className="h-3.5 w-3.5" />,      cls: "bg-destructive/10 text-destructive border-destructive/20" },
  } as Record<string, { label: string; icon: React.ReactNode; cls: string }>
}

function useTypeMeta() {
  const { t } = useTranslation("benefits")
  return (type: string) => {
    const key = `type.${type}`
    return t(key as any) !== key ? t(key as any) : (BENEFIT_TYPES.find((bt) => bt.value === type)?.label ?? type)
  }
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// ── Plan card (employee view) ──────────────────────────────────────────────────

function PlanCard({ plan, onEnroll }: { plan: BenefitPlan; onEnroll: (planId: string, status: string) => void }) {
  const { t } = useTranslation("benefits")
  const typeMeta = useTypeMeta()
  const statusMetaMap = useEnrollmentMeta()
  const statusMeta = plan.enrollment ? statusMetaMap[plan.enrollment.status] : null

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
                {t("waive")}
              </Button>
            ) : (
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onEnroll(plan.id, "ACTIVE")}>
                {t("enroll")}
              </Button>
            )}
          </div>
        ) : (
          <Button size="sm" className="w-full h-8 text-xs" onClick={() => onEnroll(plan.id, "ACTIVE")}>
            {t("enroll")}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

function BenefitsContent() {
  const { t } = useTranslation("benefits")
  const typeMeta = useTypeMeta()
  const statusMetaMap = useEnrollmentMeta()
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

  const [planSheetOpen, setPlanSheetOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<BenefitPlan | null>(null)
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
        toast.success(status === "ACTIVE" ? t("toast.enrolled") : t("toast.waived"))
        await loadMyPlans()
      } else {
        toast.error(r.message || t("toast.failed_enroll"))
      }
    } catch {
      toast.error(t("toast.failed_enroll"))
    }
  }

  function openNewPlan() {
    setEditingPlan(null)
    setPlanSheetOpen(true)
  }

  function openEditPlan(plan: BenefitPlan) {
    setEditingPlan(plan)
    setPlanSheetOpen(true)
  }

  async function handlePlanSubmit(body: {
    name: string
    description?: string
    type: string
    isActive: boolean
  }): Promise<boolean> {
    try {
      const r = editingPlan
        ? await apiClient.updateBenefitPlan(editingPlan.id, body)
        : await apiClient.createBenefitPlan(body)
      if (r.success) {
        toast.success(editingPlan ? t("toast.plan_updated") : t("toast.plan_created"))
        await loadAllPlans()
        await loadMyPlans()
        return true
      }
      toast.error(r.message || t("toast.failed_save"))
      return false
    } catch {
      toast.error(t("toast.failed_save"))
      return false
    }
  }

  async function handleDeletePlan() {
    if (!deletePlan) return
    setDeleting(true)
    try {
      const r = await apiClient.deleteBenefitPlan(deletePlan.id)
      if (r.success) {
        toast.success(t("toast.plan_deleted"))
        setDeletePlan(null)
        await loadAllPlans()
      } else {
        toast.error(r.message || t("toast.failed_delete"))
      }
    } catch {
      toast.error(t("toast.failed_delete"))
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
            <h1 className="text-xl font-semibold">{t("title")}</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isHrAdmin ? t("subtitle_admin") : t("subtitle_employee")}
          </p>
        </div>
        {isHrAdmin && (
          <Button onClick={openNewPlan}>
            <Plus className="h-4 w-4 mr-2" />
            {t("manage_plans")}
          </Button>
        )}
      </div>

      {isHrAdmin ? (
        <Tabs defaultValue="plans">
          <TabsList>
            <TabsTrigger value="plans">{t("tabs.all_plans")} ({allPlans.length})</TabsTrigger>
            <TabsTrigger value="enrollments">{t("tabs.enrollments")} ({enrollments.length})</TabsTrigger>
            <TabsTrigger value="my-enrollment">{t("tabs.my_plans")}</TabsTrigger>
          </TabsList>

          {/* All plans */}
          <TabsContent value="plans" className="mt-4">
            {allPlansLoading ? (
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm">
                <TableSkeleton rows={6} cols={4} />
              </div>
            ) : allPlans.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center gap-3">
                <Gift className="h-10 w-10 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">{t("no_plans")}</p>
                <Button size="sm" onClick={openNewPlan}>
                  <Plus className="h-4 w-4 mr-2" />
                  {t("manage_plans")}
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("name")}</TableHead>
                      <TableHead>{t("type_label")}</TableHead>
                      <TableHead>{t("common.status", { ns: "common" })}</TableHead>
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
                            {plan.isActive ? t("active") : t("common.inactive", { ns: "common" })}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t("aria_edit_plan") || "Edit plan"} onClick={() => openEditPlan(plan)}>
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label={t("aria_delete_plan") || "Delete plan"} onClick={() => setDeletePlan(plan)}>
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
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm">
                <TableSkeleton rows={6} cols={5} />
              </div>
            ) : enrollments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
                <p className="text-sm text-muted-foreground">{t("no_enrollments")}</p>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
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
                      const meta = statusMetaMap[enr.status]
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
              <CardGridSkeleton count={3} />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {myPlans.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8">{t("no_plans")}</p>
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
            <CardGridSkeleton count={6} />
          ) : myPlans.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Gift className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">{t("no_plans")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("no_plans_desc")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myPlans.map((plan) => <PlanCard key={plan.id} plan={plan} onEnroll={handleEnroll} />)}
            </div>
          )}
        </div>
      )}

      <BenefitPlanSheet
        open={planSheetOpen}
        onClose={() => {
          setPlanSheetOpen(false)
          setEditingPlan(null)
        }}
        mode={editingPlan ? "edit" : "create"}
        plan={editingPlan}
        onSubmit={handlePlanSubmit}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!deletePlan} onOpenChange={(v) => { if (!v) setDeletePlan(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dialogs.delete_plan")}</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deletePlan?.name}</strong> {t("dialogs.delete_desc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("common.cancel", { ns: "common" })}</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={handleDeletePlan} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {t("common.delete", { ns: "common" })}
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
