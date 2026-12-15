"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  HeartHandshake,
  Plus,
  Gift,
  Trash2,
  Download,
  UserPlus,
  X,
  Eye,
  Shield,
  HeartPulse,
  PiggyBank,
  Sparkles,
  Dumbbell,
  Brain,
  BookOpen,
  Bus,
  Smile,
  Star,
  Users,
  TrendingUp,
  Activity,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useBenefits, useBenefitEnrollments, usePerks } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { useActiveWorkspaceId, useAuthStore } from "@/lib/stores/auth-store";
import { usePermission } from "@/hooks/use-permission";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { benefitsApi, type BenefitCostAnalytics } from "@/lib/api/benefits";
import type { BenefitPlan, BenefitEnrollment } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

const compactMoney = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(n);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const TIER_VARIANT: Record<string, "default" | "info" | "warning"> = {
  basic: "default",
  standard: "info",
  premium: "warning",
};
const TIER_LABEL: Record<string, string> = { basic: "Basic", standard: "Standard", premium: "Premium" };
const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function getTierMeta(t: string) {
  const key = t?.toLowerCase();
  return { variant: TIER_VARIANT[key] ?? "default", label: TIER_LABEL[key] ?? capitalize(t) };
}

const enrollmentStatusVariant: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  active: "success",
  pending: "warning",
  cancelled: "destructive",
};

/* ------------------------------------------------------------------ */
/*  Reference data — Perks/Wellness have no schema model in this pass  */
/*  (out of scope: see BenefitPlan/BenefitEnrollment-only reduction).  */
/* ------------------------------------------------------------------ */


interface WellnessProgramCard {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "success" | "info" | "warning" | "destructive" | "primary";
  cadence: string;
  description: string;
}

const WELLNESS_PROGRAMS: WellnessProgramCard[] = [
  { id: "w1", name: "Mindfulness Series", icon: Brain, tone: "info", cadence: "Weekly", description: "30-min guided meditation sessions every Wednesday, in-person + on Zoom." },
  { id: "w2", name: "Step Challenge", icon: Activity, tone: "success", cadence: "Quarterly", description: "8-week team-based step challenge with leaderboard and prizes for top movers." },
  { id: "w3", name: "Yoga at HQ", icon: Smile, tone: "warning", cadence: "Tue + Thu", description: "Free in-person vinyasa flow classes in the HQ wellness room, twice weekly." },
  { id: "w4", name: "Annual Health Check", icon: HeartPulse, tone: "destructive", cadence: "Annual", description: "On-site biometric screening, bloodwork and lifestyle consult — fully covered." },
];

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

const HEALTH_TYPES = ["health", "dental", "vision"];
const INSURANCE_TYPES = ["life", "life_insurance", "accident", "disability", "insurance", "cobra"];
const RETIREMENT_TYPES = ["retirement", "retirement_401k", "401k", "pension", "ira"];

export function BenefitsModule() {
  const { items: plans, isLoading } = useBenefits();
  // Plans and enrollments are set up by HR: both need benefits:create on the API.
  const canManagePlans = useCan("benefits", "create");

  const healthPlans = (plans as BenefitPlan[]).filter((p) => HEALTH_TYPES.includes(p.type?.toLowerCase()));
  const insurancePlans = (plans as BenefitPlan[]).filter((p) => INSURANCE_TYPES.includes(p.type?.toLowerCase()));
  const retirementPlans = (plans as BenefitPlan[]).filter((p) => RETIREMENT_TYPES.includes(p.type?.toLowerCase()));
  const totalEnrolled = (plans as BenefitPlan[]).reduce((s, p) => s + (p.enrolledCount || 0), 0);
  const avgCost = plans.length > 0 ? Math.round((plans as BenefitPlan[]).reduce((s, p) => s + (p.premium || 0), 0) / plans.length) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Benefits"
        description="Plans, perks and enrollments"
        icon={<HeartHandshake className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Benefits" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("benefits", plans)}>
              <Download className="h-4 w-4" /> Export
            </Button>
            {canManagePlans && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("enroll-benefit")}>
                <UserPlus className="h-4 w-4" /> Enroll
              </Button>
            )}
            {canManagePlans && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-benefit-plan")}>
                <Plus className="h-4 w-4" /> Add plan
              </Button>
            )}
          </React.Fragment>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Plans" value={plans.length} icon={Shield} tone="primary" />
        <StatCard label="Enrolled" value={totalEnrolled.toLocaleString()} icon={Users} tone="success" />
        <StatCard label="Avg Premium / Plan" value={avgCost > 0 ? `${money(avgCost)}/mo` : "—"} icon={TrendingUp} tone="info" />
        <StatCard label="Categories" value={new Set((plans as BenefitPlan[]).map((p) => p.type)).size} icon={Sparkles} tone="warning" />
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="health">Health</TabsTrigger>
          <TabsTrigger value="insurance">Insurance</TabsTrigger>
          <TabsTrigger value="retirement">Retirement</TabsTrigger>
          <TabsTrigger value="perks">Perks</TabsTrigger>
          <TabsTrigger value="wellness">Wellness</TabsTrigger>
          <TabsTrigger value="enrollments">Enrollments</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Overview plans={plans as BenefitPlan[]} />
        </TabsContent>
        <TabsContent value="health" className="space-y-4">
          <PlanGrid plans={healthPlans} isLoading={isLoading} icon={HeartPulse} emptyLabel="health" />
        </TabsContent>
        <TabsContent value="insurance" className="space-y-4">
          <PlanGrid plans={insurancePlans} isLoading={isLoading} icon={Shield} emptyLabel="insurance" />
        </TabsContent>
        <TabsContent value="retirement" className="space-y-4">
          <PlanGrid plans={retirementPlans} isLoading={isLoading} icon={PiggyBank} emptyLabel="retirement" />
        </TabsContent>
        <TabsContent value="perks" className="space-y-4">
          <PerksTab />
        </TabsContent>
        <TabsContent value="wellness" className="space-y-4">
          <WellnessTab />
        </TabsContent>
        <TabsContent value="enrollments" className="space-y-4">
          <EnrollmentsTable />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Overview                                                            */
/* ------------------------------------------------------------------ */

function Overview({ plans }: { plans: BenefitPlan[] }) {
  const workspaceId = useActiveWorkspaceId();
  const { data: analytics = null } = useQuery<BenefitCostAnalytics>({
    queryKey: ["benefit-cost-analytics", workspaceId],
    queryFn: async () => {
      const response = await benefitsApi.costAnalytics();
      if (!response.success || !response.data) {
        throw new Error(response.error || response.message || "Failed to load benefit cost analytics");
      }
      return response.data;
    },
    enabled: Boolean(workspaceId),
  });

  const byType = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const p of plans) map.set(p.type, (map.get(p.type) ?? 0) + (p.enrolledCount || 0));
    const fills = ["oklch(0.55 0.18 255)", "oklch(0.62 0.15 150)", "oklch(0.74 0.16 75)", "oklch(0.6 0.14 240)", "oklch(0.6 0.14 280)"];
    return Array.from(map.entries()).map(([name, value], i) => ({ name: capitalize(name), value, fill: fills[i % fills.length] }));
  }, [plans]);
  const totalEnrolled = byType.reduce((s, t) => s + t.value, 0);

  const costByType = React.useMemo(() => {
    if (analytics?.costByType && analytics.costByType.length > 0) {
      return analytics.costByType.map((c) => ({ name: capitalize(c.type), value: c.amount }));
    }
    const map = new Map<string, number>();
    for (const p of plans) map.set(p.type, (map.get(p.type) ?? 0) + p.premium);
    return Array.from(map.entries()).map(([name, value]) => ({ name: capitalize(name), value }));
  }, [plans, analytics]);

  const costByDept = React.useMemo(() => {
    if (!analytics?.costByDepartment) return [];
    return analytics.costByDepartment.map((d) => ({ name: d.department, value: d.amount }));
  }, [analytics]);

  if (plans.length === 0) {
    return <EmptyState icon={Shield} title="No benefit plans yet" description="Add a plan to start tracking enrollment and cost." primaryLabel="Add plan" primaryAction={() => openActionById("create-benefit-plan")} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Enrollment by Type</CardTitle>
            <CardDescription>{totalEnrolled.toLocaleString()} total enrollments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byType} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="var(--card)" strokeWidth={2}>
                    {byType.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tabular-nums text-foreground">{totalEnrolled}</span>
                <span className="text-[11px] text-muted-foreground">enrollments</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3">
              {byType.map((t) => (
                <div key={t.name} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.fill }} />
                    <span className="text-muted-foreground">{t.name}</span>
                  </span>
                  <span className="tabular-nums font-medium text-foreground">{t.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Cost by Category</CardTitle>
            <CardDescription>Expenditure distribution per benefit plan type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costByType} margin={{ left: -16, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                    formatter={(v: number) => [money(v), "Monthly Cost"]}
                  />
                  <Bar dataKey="value" fill="oklch(0.55 0.18 255)" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {costByDept.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Monthly Cost by Department</CardTitle>
            <CardDescription>Departmental benefit expense allocation</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costByDept} margin={{ left: -16, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                    formatter={(v: number) => [money(v), "Department Expense"]}
                  />
                  <Bar dataKey="value" fill="oklch(0.62 0.15 150)" radius={[6, 6, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PlanDetailModal({ plan, onClose }: { plan: BenefitPlan | null; onClose: () => void }) {
  if (!plan) return null;
  const tier = getTierMeta(plan.tier ?? "standard");

  return (
    <OrbitaSheet open={Boolean(plan)} onOpenChange={(o) => !o && onClose()}>
      <OrbitaSheetContent size="lg">
        <OrbitaSheetHeader
          title={plan.name}
          description={`${capitalize(plan.type)} Plan — ${plan.provider ?? "Internal"}`}
          icon={<Shield className="h-5 w-5" />}
        />
        <OrbitaSheetBody className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Monthly Premium</span>
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {plan.premium === 0 ? "Free" : money(plan.premium)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Coverage Limit</span>
              <p className="text-2xl font-semibold tabular-nums text-foreground">{money(plan.coverage)}</p>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Plan Tier</span>
              <Badge variant={tier.variant}>{tier.label}</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Provider</span>
              <span className="font-medium text-foreground">{plan.provider || "—"}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Category</span>
              <span className="font-medium text-foreground">{capitalize(plan.type)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Active Enrollments</span>
              <Badge variant="secondary">{plan.enrolledCount ?? 0} employees</Badge>
            </div>
          </div>

          {plan.description && (
            <div className="space-y-1 border-t border-border pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</h4>
              <p className="text-sm leading-relaxed text-foreground">{plan.description}</p>
            </div>
          )}
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button
            variant="gradient"
            className="gap-1.5"
            onClick={() => {
              onClose();
              openActionById("enroll-benefit", { initialValues: { benefitPlanId: plan.id } });
            }}
          >
            <UserPlus className="h-4 w-4" /> Enroll Employee
          </Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

function PlanGrid({ plans, isLoading, icon: Icon, emptyLabel }: { plans: BenefitPlan[]; isLoading: boolean; icon: LucideIcon; emptyLabel: string }) {
  const [selectedPlan, setSelectedPlan] = React.useState<BenefitPlan | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (plans.length === 0) {
    return (
      <EmptyState
        icon={Icon}
        title={`No ${emptyLabel} plans`}
        description={`Add a ${emptyLabel} benefit plan to start enrolling employees.`}
        primaryLabel="Add plan"
        primaryAction={() => openActionById("create-benefit-plan")}
      />
    );
  }
  return (
    <React.Fragment>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => {
          const tier = getTierMeta(p.tier ?? "standard");
          return (
            <Card key={p.id} interactive>
              <CardHeader className="flex-row items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-[15px]">{p.name}</CardTitle>
                    <CardDescription className="text-xs">{p.provider ?? "—"}</CardDescription>
                  </div>
                </div>
                <Badge variant={tier.variant}>{tier.label}</Badge>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Premium</p>
                    <p className="text-2xl font-semibold tabular-nums text-foreground">
                      {p.premium === 0 ? "Free" : money(p.premium)}
                      {p.premium > 0 && <span className="ml-1 text-[12px] font-normal text-muted-foreground">/mo</span>}
                    </p>
                  </div>
                  <Badge variant="secondary">{p.enrolledCount ?? 0} enrolled</Badge>
                </div>
                <div className="border-t border-border pt-3">
                  <p className="text-[11px] text-muted-foreground">Coverage</p>
                  <p className="font-medium tabular-nums text-foreground">{money(p.coverage)}</p>
                  {p.description && <p className="mt-1 text-[12px] text-muted-foreground line-clamp-2">{p.description}</p>}
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => setSelectedPlan(p)}>
                  <Eye className="h-3.5 w-3.5" /> Details
                </Button>
                <EntityRowActions entity="benefits" module="benefits" id={p.id} name={p.name} editActionId="create-benefit-plan" />
              </CardFooter>
            </Card>
          );
        })}
      </div>
      <PlanDetailModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} />
    </React.Fragment>
  );
}

/* ------------------------------------------------------------------ */
/*  Perks tab — informational, no schema model in this pass            */
/* ------------------------------------------------------------------ */

function PerksTab() {
  const { items: perks, isLoading } = usePerks();
  const canCreate = useCan("benefits", "create");
  const canDelete = useCan("benefits", "delete");
  const toneMap: Record<string, string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Loading perks…</div>;
  }
  if (perks.length === 0) {
    return (
      <EmptyState
        icon={Gift}
        title="No perks yet"
        description="Add the perks your team enjoys — stipends, memberships, learning budgets, and more."
        primaryLabel={canCreate ? "Add perk" : undefined}
        primaryAction={canCreate ? () => openActionById("create-perk") : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {canCreate && (
        <div className="flex justify-end">
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-perk")}>
            <Plus className="h-4 w-4" /> Add perk
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {perks.map((p) => (
          <Card key={p.id} className="group relative">
            <CardHeader className="flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[p.tone] ?? toneMap.primary)}>
                  <Gift className="h-5 w-5" />
                </div>
                <CardTitle className="text-[15px]">{p.name}</CardTitle>
              </div>
              {p.value && <Badge variant="outline">{p.value}</Badge>}
            </CardHeader>
            <CardContent className="pt-0">
              {p.description && <p className="text-[13px] leading-snug text-muted-foreground">{p.description}</p>}
            </CardContent>
            {canDelete && (
              <button
                onClick={() =>
                  openConfirm({
                    title: `Delete "${p.name}"?`,
                    tone: "destructive",
                    onConfirm: async () => {
                      await performBulkDelete("perks", [p.id]);
                      toast.success("Perk removed");
                    },
                  })
                }
                className="absolute right-2 top-2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                aria-label="Delete perk"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Wellness tab — informational, no schema model in this pass         */
/* ------------------------------------------------------------------ */

function WellnessTab() {
  const toneMap: Record<WellnessProgramCard["tone"], string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-2">
      {WELLNESS_PROGRAMS.map((w) => (
        <Card key={w.id}>
          <CardHeader className="flex-row items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[w.tone])}>
                <w.icon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-[15px]">{w.name}</CardTitle>
                <CardDescription className="text-xs">{w.cadence}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-[13px] leading-snug text-muted-foreground">{w.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Enrollments table — real BenefitEnrollment data                    */
/* ------------------------------------------------------------------ */

function EnrollmentsTable() {
  const user = useAuthStore((s) => s.user);
  const editPerm = usePermission("benefits", "edit");
  const { items: enrollments, isLoading, update, error: enrollError, refetch: refetchEnroll } = useBenefitEnrollments();
  const rows = enrollments as BenefitEnrollment[];

  const cancel = async (id: string) => {
    try {
      await update(id, { status: "CANCELLED" } as never);
      toast.success("Enrollment cancelled");
    } catch {
      toast.error("Could not cancel enrollment");
    }
  };

  const columns: Column<BenefitEnrollment>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <span className="truncate font-medium text-foreground">{r.employeeName}</span>
        </div>
      ),
      width: "minmax(200px, 1fr)",
    },
    {
      key: "planName",
      header: "Plan",
      sortValue: (r) => r.planName,
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-medium text-foreground">{r.planName}</span>
          <span className="text-[11px] text-muted-foreground">{capitalize(r.planType)}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={enrollmentStatusVariant[r.status] ?? "secondary"} dot>{capitalize(r.status)}</Badge>,
      width: "110px",
    },
    {
      key: "effectiveDate",
      header: "Effective",
      sortValue: (r) => r.effectiveDate,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.effectiveDate)}</span>,
      width: "130px",
    },
    {
      key: "dependents",
      header: "Dependents",
      align: "right",
      sortValue: (r) => r.dependents,
      cell: (r) => <span className="tabular-nums text-foreground">{r.dependents > 0 ? r.dependents : "—"}</span>,
      width: "110px",
    },
    {
      key: "premium",
      header: "Cost / mo",
      align: "right",
      sortValue: (r) => r.premium,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{r.premium === 0 ? "—" : money(r.premium)}</span>,
      width: "120px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => {
        const scopeStr = editPerm.scope as string;
        const canCancel =
          r.status === "active" &&
          (user?.isSuperAdmin ||
            r.employeeId === user?.employeeId ||
            (editPerm.allowed &&
              (scopeStr === "all" ||
                (scopeStr === "department" && r.departmentId === user?.departmentId) ||
                scopeStr === "team")));

        return (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {canCancel && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Cancel enrollment"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() =>
                  openConfirm({
                    title: "Cancel this enrollment?",
                    description: `${r.employeeName} will be unenrolled from ${r.planName}.`,
                    tone: "destructive",
                    confirmLabel: "Cancel enrollment",
                    onConfirm: () => cancel(r.id),
                  })
                }
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      },
      width: "80px",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={UserPlus}
        title="No enrollments yet"
        description="When employees enroll in a benefit plan, their enrollment will appear here."
        primaryLabel="Enroll"
        primaryAction={() => openActionById("enroll-benefit")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={rows}
      isError={!!enrollError}
      onRetry={refetchEnroll}
      getRowId={(r) => r.id}
      searchPlaceholder="Search by employee, plan..."
      searchKeys={["employeeName", "planName", "status"]}
      defaultSort={{ key: "effectiveDate", dir: "desc" }}
      pageSize={12}
      bulkActions={[{ label: "Export", icon: Download, variant: "outline", onClick: (sel) => quickExport("benefit-enrollments", sel) }]}
      caption="Benefit enrollments"
    />
  );
}
