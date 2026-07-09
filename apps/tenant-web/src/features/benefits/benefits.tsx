"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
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
  Download,
  UserPlus,
  Check,
  Eye,
  Shield,
  HeartPulse,
  PiggyBank,
  Gift,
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
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useBenefits } from "@/hooks/use-entities";
import type { BenefitPlan } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

const compactMoney = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(n);

const TIER_VARIANT: Record<string, "default" | "info" | "warning"> = {
  basic: "default",
  standard: "info",
  premium: "warning",
};

const TIER_LABEL: Record<string, string> = {
  basic: "Basic",
  standard: "Standard",
  premium: "Premium",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function getTierMeta(t: string) {
  const key = t?.toLowerCase();
  return {
    variant: TIER_VARIANT[key] ?? "default",
    label: TIER_LABEL[key] ?? capitalize(t),
  };
}

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by BenefitPlan CRUD)                    */
/* ------------------------------------------------------------------ */

type EnrollStatus = "Active" | "Pending" | "Waived" | "Cancelled";

interface EnrollmentRow {
  id: string;
  employee: string;
  department: string;
  plan: string;
  category: string;
  status: EnrollStatus;
  enrolledOn: string;
  dependents: number;
  cost: number;
}

const ENROLLMENTS: EnrollmentRow[] = [
  { id: "EN-312", employee: "Sarah Chen", department: "Engineering", plan: "Premium PPO Family", category: "Health", status: "Active", enrolledOn: "Jan 5, 2024", dependents: 3, cost: 680 },
  { id: "EN-311", employee: "Diego Torres", department: "Engineering", plan: "Standard HMO Individual", category: "Health", status: "Active", enrolledOn: "Mar 12, 2024", dependents: 0, cost: 320 },
  { id: "EN-310", employee: "Priya Patel", department: "People", plan: "Life Insurance 3x", category: "Insurance", status: "Active", enrolledOn: "Aug 1, 2023", dependents: 2, cost: 45 },
  { id: "EN-309", employee: "Marcus Reid", department: "Sales", plan: "Premium PPO Individual", category: "Health", status: "Pending", enrolledOn: "Apr 10, 2026", dependents: 0, cost: 420 },
  { id: "EN-308", employee: "Aisha Khan", department: "Design", plan: "401(k) Plus 5% match", category: "Retirement", status: "Active", enrolledOn: "Feb 1, 2024", dependents: 0, cost: 240 },
  { id: "EN-307", employee: "Tom Walsh", department: "Engineering", plan: "Accident Coverage", category: "Insurance", status: "Waived", enrolledOn: "—", dependents: 0, cost: 0 },
  { id: "EN-306", employee: "Lena Müller", department: "Finance", plan: "Wellness Stipend", category: "Wellness", status: "Active", enrolledOn: "Jan 1, 2026", dependents: 0, cost: 50 },
  { id: "EN-305", employee: "Hiroshi Tanaka", department: "Engineering", plan: "Standard HMO Family", category: "Health", status: "Active", enrolledOn: "Jun 14, 2024", dependents: 2, cost: 540 },
  { id: "EN-304", employee: "Maria Santos", department: "Operations", plan: "Premium PPO Family", category: "Health", status: "Active", enrolledOn: "Sep 22, 2023", dependents: 4, cost: 680 },
  { id: "EN-303", employee: "James Okafor", department: "Sales", plan: "Disability — Long Term", category: "Insurance", status: "Active", enrolledOn: "Jul 3, 2023", dependents: 0, cost: 35 },
  { id: "EN-302", employee: "Emma Wilson", department: "Design", plan: "401(k) Plus 5% match", category: "Retirement", status: "Active", enrolledOn: "Oct 11, 2023", dependents: 0, cost: 220 },
  { id: "EN-301", employee: "Raj Sharma", department: "Engineering", plan: "Premium PPO Individual", category: "Health", status: "Cancelled", enrolledOn: "Feb 28, 2026", dependents: 0, cost: 0 },
];

interface Perk {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "primary" | "success" | "warning" | "info" | "destructive";
  value: string;
  description: string;
  enrolled: number;
}

const PERKS: Perk[] = [
  { id: "p1", name: "Gym & Fitness", icon: Dumbbell, tone: "success", value: "$75/mo", description: "Monthly stipend for gym memberships, ClassPass, or fitness apps of choice.", enrolled: 168 },
  { id: "p2", name: "Mental Health", icon: Brain, tone: "info", value: "Free", description: "10 therapy sessions per quarter with licensed clinicians, fully covered.", enrolled: 142 },
  { id: "p3", name: "Learning Budget", icon: BookOpen, tone: "primary", value: "$2,500/yr", description: "Annual budget for courses, books, conferences and certification fees.", enrolled: 196 },
  { id: "p4", name: "Commuter Transit", icon: Bus, tone: "warning", value: "$220/mo", description: "Pre-tax commuter benefits for public transit, rideshare, or parking.", enrolled: 124 },
  { id: "p5", name: "Home Office", icon: PiggyBank, tone: "destructive", value: "$1,000", description: "One-time ergonomic setup allowance plus $50/mo remote stipend.", enrolled: 188 },
  { id: "p6", name: "Recognition Points", icon: Star, tone: "primary", value: "500 pts/qtr", description: "Peer-to-peer recognition points redeemable for gift cards & merch.", enrolled: 198 },
];

interface WellnessProgram {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "success" | "info" | "warning" | "destructive" | "primary";
  cadence: string;
  participants: number;
  satisfaction: number;
  description: string;
}

const WELLNESS_PROGRAMS: WellnessProgram[] = [
  { id: "w1", name: "Mindfulness Series", icon: Brain, tone: "info", cadence: "Weekly", participants: 96, satisfaction: 92, description: "30-min guided meditation sessions every Wednesday, in-person + on Zoom." },
  { id: "w2", name: "Step Challenge", icon: Activity, tone: "success", cadence: "Quarterly", participants: 152, satisfaction: 88, description: "8-week team-based step challenge with leaderboard and prizes for top movers." },
  { id: "w3", name: "Yoga at HQ", icon: Smile, tone: "warning", cadence: "Tue + Thu", participants: 64, satisfaction: 95, description: "Free in-person vinyasa flow classes in the HQ wellness room, twice weekly." },
  { id: "w4", name: "Annual Health Check", icon: HeartPulse, tone: "destructive", cadence: "Annual", participants: 218, satisfaction: 90, description: "On-site biometric screening, bloodwork and lifestyle consult — fully covered." },
];

const ENROLLMENT_BY_TYPE = [
  { name: "Health", value: 198, fill: "oklch(0.55 0.18 255)" },
  { name: "Insurance", value: 186, fill: "oklch(0.62 0.15 150)" },
  { name: "Retirement", value: 154, fill: "oklch(0.74 0.16 75)" },
  { name: "Perks", value: 196, fill: "oklch(0.6 0.14 240)" },
  { name: "Wellness", value: 142, fill: "oklch(0.6 0.14 280)" },
];

const COST_TREND = [
  { m: "Nov", health: 320, retirement: 240, perks: 180 },
  { m: "Dec", health: 325, retirement: 245, perks: 182 },
  { m: "Jan", health: 332, retirement: 252, perks: 188 },
  { m: "Feb", health: 340, retirement: 258, perks: 192 },
  { m: "Mar", health: 352, retirement: 262, perks: 198 },
  { m: "Apr", health: 360, retirement: 268, perks: 204 },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const enrollmentStatusVariant: Record<EnrollStatus, "success" | "warning" | "default" | "destructive"> = {
  Active: "success",
  Pending: "warning",
  Waived: "default",
  Cancelled: "destructive",
};

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function BenefitsModule() {
  const { items: plans, isLoading } = useBenefits();

  const healthPlans = plans.filter((p) => p.type?.toLowerCase() === "health");
  const insurancePlans = plans.filter((p) => ["life", "accident", "disability", "insurance"].includes(p.type?.toLowerCase()));
  const retirementPlans = plans.filter((p) => ["retirement", "401k", "pension", "ira"].includes(p.type?.toLowerCase()));
  const totalEnrolled = plans.reduce((s, p) => s + (p.enrolled || 0), 0);
  const avgCost = plans.length > 0 ? Math.round(plans.reduce((s, p) => s + (p.premium || 0), 0) / plans.length) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Benefits"
        description="Plans, perks and enrollments"
        icon={<HeartHandshake className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Benefits" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("benefits")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("enroll-benefit")}>
              <UserPlus className="h-4 w-4" /> Enroll
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-benefit-plan")}>
              <Plus className="h-4 w-4" /> Add plan
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Plans"
          value={plans.length}
          icon={Shield}
          tone="primary"
          change={2}
          changeLabel="vs last qtr"
          trend={[8, 9, 10, 10, 11, 12]}
        />
        <StatCard
          label="Enrolled"
          value={totalEnrolled.toLocaleString()}
          icon={Users}
          tone="success"
          change={5.2}
          changeLabel="vs last mo"
          trend={[168, 174, 180, 186, 192, 198]}
        />
        <StatCard
          label="Avg Premium / Plan"
          value={avgCost > 0 ? `${money(avgCost)}/mo` : "—"}
          icon={TrendingUp}
          tone="info"
          change={1.4}
          changeLabel="vs last mo"
          trend={[395, 402, 408, 412, 418, 420]}
        />
        <StatCard
          label="Satisfaction"
          value="87%"
          icon={Sparkles}
          tone="warning"
          change={3}
          changeLabel="vs last qtr"
          trend={[80, 82, 83, 84, 86, 87]}
        />
      </div>

      {/* 7 scrollable tabs */}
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
          <Overview plans={plans} />
        </TabsContent>

        <TabsContent value="health" className="space-y-4">
          <HealthTab plans={healthPlans} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="insurance" className="space-y-4">
          <InsuranceTab plans={insurancePlans} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="retirement" className="space-y-4">
          <RetirementTab plans={retirementPlans} isLoading={isLoading} />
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
  const totalEnrolled = ENROLLMENT_BY_TYPE.reduce((s, t) => s + t.value, 0);
  const counts = {
    Health: plans.filter((p) => p.type?.toLowerCase() === "health").length,
    Insurance: plans.filter((p) => ["life", "accident", "disability", "insurance"].includes(p.type?.toLowerCase())).length,
    Retirement: plans.filter((p) => ["retirement", "401k", "pension", "ira"].includes(p.type?.toLowerCase())).length,
    Perks: plans.filter((p) => p.type?.toLowerCase() === "perk").length,
    Wellness: plans.filter((p) => p.type?.toLowerCase() === "wellness").length,
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Donut */}
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Enrollment by Type</CardTitle>
          <CardDescription>{totalEnrolled.toLocaleString()} total enrollments</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ENROLLMENT_BY_TYPE}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={62}
                  outerRadius={92}
                  paddingAngle={3}
                  stroke="var(--card)"
                  strokeWidth={2}
                >
                  {ENROLLMENT_BY_TYPE.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 13,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{totalEnrolled}</span>
              <span className="text-[11px] text-muted-foreground">enrollments</span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3">
            {ENROLLMENT_BY_TYPE.map((t) => (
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

      {/* Cost trend bar */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Cost Trend by Category</CardTitle>
            <CardDescription>Avg per-employee monthly cost ($)</CardDescription>
          </div>
          <Badge variant="info" dot>$420/mo avg</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={COST_TREND} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 13,
                  }}
                />
                <Bar dataKey="health" stackId="a" fill="oklch(0.55 0.18 255)" name="Health" radius={[0, 0, 0, 0]} maxBarSize={44} />
                <Bar dataKey="retirement" stackId="a" fill="oklch(0.62 0.15 150)" name="Retirement" maxBarSize={44} />
                <Bar dataKey="perks" stackId="a" fill="oklch(0.74 0.16 75)" name="Perks" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
            <div>
              <p className="text-[12px] text-muted-foreground">Health avg</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">$360</p>
            </div>
            <div>
              <p className="text-[12px] text-muted-foreground">Retirement avg</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">$268</p>
            </div>
            <div>
              <p className="text-[12px] text-muted-foreground">Perks avg</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">$204</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick category cards */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Plan Categories</CardTitle>
          <CardDescription>Quick links to each benefit category</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { name: "Health", count: counts.Health, icon: HeartPulse, tone: "bg-primary/10 text-primary ring-primary/15" },
              { name: "Insurance", count: counts.Insurance, icon: Shield, tone: "bg-info/10 text-info ring-info/20" },
              { name: "Retirement", count: counts.Retirement, icon: PiggyBank, tone: "bg-success/10 text-success ring-success/20" },
              { name: "Perks", count: counts.Perks, icon: Gift, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25" },
              { name: "Wellness", count: counts.Wellness, icon: Brain, tone: "bg-destructive/10 text-destructive ring-destructive/20" },
            ].map((c) => (
              <button
                key={c.name}
                className="group flex flex-col items-start gap-2 rounded-xl border border-border p-4 text-left transition-all hover:border-primary/30 hover:shadow-sm"
              >
                <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg ring-1", c.tone)}>
                  <c.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-foreground">{c.name}</p>
                  <p className="text-[12px] text-muted-foreground">{c.count} plans</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Health tab                                                          */
/* ------------------------------------------------------------------ */

function HealthTab({ plans, isLoading }: { plans: BenefitPlan[]; isLoading: boolean }) {
  const columns: Column<BenefitPlan>[] = [
    {
      key: "name",
      header: "Plan",
      sticky: true,
      width: "minmax(220px, 1.4fr)",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.carrier ?? r.provider ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "110px",
      sortValue: (r) => r.type ?? "",
      cell: (r) => <Badge variant="secondary" size="sm">{capitalize(r.type ?? "health")}</Badge>,
    },
    {
      key: "tier",
      header: "Tier",
      width: "110px",
      sortValue: (r) => r.tier ?? "standard",
      cell: (r) => {
        const tier = getTierMeta(r.tier ?? "standard");
        return <Badge variant={tier.variant} size="sm">{tier.label}</Badge>;
      },
    },
    {
      key: "carrier",
      header: "Carrier",
      width: "130px",
      sortValue: (r) => r.carrier ?? r.provider ?? "",
      cell: (r) => (
        <span className="text-[13px] text-foreground">{r.carrier ?? r.provider ?? "—"}</span>
      ),
    },
    {
      key: "premium",
      header: "Premium",
      width: "120px",
      align: "right",
      sortValue: (r) => r.premium ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] font-medium text-foreground">
          {r.premium ? money(r.premium) : "Free"}
          {r.premium ? <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">/mo</span> : null}
        </span>
      ),
    },
    {
      key: "deductible",
      header: "Deductible",
      width: "120px",
      align: "right",
      sortValue: (r) => r.deductible ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-muted-foreground">
          {r.deductible ? money(Number(r.deductible)) : "—"}
        </span>
      ),
    },
    {
      key: "copay",
      header: "Copay",
      width: "100px",
      align: "right",
      sortValue: (r) => r.copay ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-muted-foreground">
          {r.copay ? money(Number(r.copay)) : "—"}
        </span>
      ),
    },
    {
      key: "employerContribution",
      header: "Employer $",
      width: "120px",
      align: "right",
      sortValue: (r) => r.employerContribution ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-foreground">
          {r.employerContribution ? money(Number(r.employerContribution)) : "—"}
        </span>
      ),
    },
    {
      key: "employeeCost",
      header: "Employee $",
      width: "120px",
      align: "right",
      sortValue: (r) => r.employeeCost ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-foreground">
          {r.employeeCost ? money(Number(r.employeeCost)) : "—"}
        </span>
      ),
    },
    {
      key: "outOfPocketMax",
      header: "OOP Max",
      width: "120px",
      align: "right",
      sortValue: (r) => r.outOfPocketMax ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-muted-foreground">
          {r.outOfPocketMax ? money(Number(r.outOfPocketMax)) : "—"}
        </span>
      ),
    },
    {
      key: "enrolled",
      header: "Enrolled",
      width: "100px",
      align: "right",
      sortValue: (r) => r.enrolled ?? 0,
      cell: (r) => (
        <Badge variant="secondary" size="sm">{r.enrolled ?? 0}</Badge>
      ),
    },
    {
      key: "description",
      header: "Description",
      width: "minmax(180px, 1.5fr)",
      sortValue: (r) => r.description ?? "",
      cell: (r) => (
        <p className="line-clamp-2 text-[12px] text-muted-foreground">{r.description ?? "—"}</p>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "72px",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="benefits"
            id={r.id}
            name={r.name}
            editActionId="create-benefit-plan"
          />
        </div>
      ),
    },
  ];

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
        icon={HeartPulse}
        title="No health plans"
        description="Add a health benefit plan to start enrolling employees."
        primaryLabel="Add plan"
        primaryAction={() => openActionById("create-benefit-plan")}
      />
    );
  }
  return (
    <DataTable<BenefitPlan>
      columns={columns}
      data={plans}
      getRowId={(r) => r.id}
      searchKeys={["name", "carrier", "provider", "type", "tier", "description"]}
      searchPlaceholder="Search plans by name, carrier, type…"
      pageSize={8}
      defaultSort={{ key: "name", dir: "asc" }}
      bulkActions={[
        { label: "Export", onClick: () => quickExport("benefits") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Insurance tab                                                       */
/* ------------------------------------------------------------------ */

function InsuranceTab({ plans, isLoading }: { plans: BenefitPlan[]; isLoading: boolean }) {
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
        icon={Shield}
        title="No insurance plans"
        description="Add a life, accident, or disability insurance plan."
        primaryLabel="Add plan"
        primaryAction={() => openActionById("create-benefit-plan")}
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {plans.map((p) => (
        <Card key={p.id} interactive>
          <CardHeader className="flex-row items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info ring-1 ring-info/20">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-[15px]">{p.name}</CardTitle>
                <CardDescription className="text-xs">{p.provider}</CardDescription>
              </div>
            </div>
            <Badge variant="info">{capitalize(p.type)}</Badge>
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
              <Badge variant="secondary">{p.enrolled} enrolled</Badge>
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-[11px] text-muted-foreground">Coverage</p>
              <p className="font-medium tabular-nums text-foreground">{money(p.coverage)}</p>
              <p className="mt-1 text-[12px] text-muted-foreground line-clamp-2">{p.description}</p>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Viewing ${p.name} details`)}>
              <Eye className="h-3.5 w-3.5" /> Details
            </Button>
            <EntityRowActions
              entity="benefits"
              id={p.id}
              name={p.name}
              editActionId="create-benefit-plan"
            />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Retirement tab                                                      */
/* ------------------------------------------------------------------ */

function RetirementTab({ plans, isLoading }: { plans: BenefitPlan[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Retirement readiness</p>
              <p className="text-[13px] text-muted-foreground">
                {plans.length} plans · {plans.reduce((s, p) => s + (p.enrolled || 0), 0)} enrolled · total coverage{" "}
                <span className="tabular-nums font-medium text-foreground">{compactMoney(plans.reduce((s, p) => s + (p.coverage || 0), 0))}</span>
              </p>
            </div>
          </div>
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("enroll-benefit")}>
            <UserPlus className="h-4 w-4" /> Enroll
          </Button>
        </CardContent>
      </Card>

      {plans.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No retirement plans"
          description="Add a 401(k), pension, or IRA plan to help employees save."
          primaryLabel="Add plan"
          primaryAction={() => openActionById("create-benefit-plan")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-2">
          {plans.map((p) => (
            <Card key={p.id} interactive>
              <CardHeader className="flex-row items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
                    <PiggyBank className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-[15px]">{p.name}</CardTitle>
                    <CardDescription className="text-xs">{p.provider} · {capitalize(p.type)}</CardDescription>
                  </div>
                </div>
                <Badge variant="success">{p.enrolled} enrolled</Badge>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Premium</p>
                    <p className="text-xl font-semibold tabular-nums text-foreground">{p.premium === 0 ? "Free" : money(p.premium)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Coverage cap</p>
                    <p className="text-xl font-semibold tabular-nums text-foreground">{compactMoney(p.coverage)}</p>
                  </div>
                </div>
                <p className="border-t border-border pt-3 text-[12px] leading-snug text-muted-foreground">{p.description}</p>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Viewing ${p.name} details`)}>
                  <Eye className="h-3.5 w-3.5" /> Details
                </Button>
                <EntityRowActions
                  entity="benefits"
                  id={p.id}
                  name={p.name}
                  editActionId="create-benefit-plan"
                />
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Perks tab                                                           */
/* ------------------------------------------------------------------ */

function PerksTab() {
  const toneMap: Record<Perk["tone"], string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {PERKS.map((p) => (
        <Card key={p.id} interactive>
          <CardHeader className="flex-row items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[p.tone])}>
                <p.icon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-[15px]">{p.name}</CardTitle>
                <CardDescription className="text-xs">{p.enrolled} enrolled</CardDescription>
              </div>
            </div>
            <Badge variant="outline">{p.value}</Badge>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <p className="text-[13px] leading-snug text-muted-foreground">{p.description}</p>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min((p.enrolled / 198) * 100, 100)}%` }}
                />
              </div>
              <span className="tabular-nums text-[12px] font-medium text-foreground">
                {Math.round((p.enrolled / 198) * 100)}%
              </span>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Learning more about ${p.name}`)}>
              Learn more <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success(`${p.name} activated`)}>
              <Check className="h-4 w-4" /> Activate
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Wellness tab                                                        */
/* ------------------------------------------------------------------ */

function WellnessTab() {
  const toneMap: Record<WellnessProgram["tone"], string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smile className="h-4 w-4 text-primary" /> Wellness at OrbitaHR
          </CardTitle>
          <CardDescription>Holistic programs to support physical, mental and emotional wellbeing.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Active programs</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">{WELLNESS_PROGRAMS.length}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Total participants</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                {WELLNESS_PROGRAMS.reduce((s, w) => s + w.participants, 0)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Avg satisfaction</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                {Math.round(WELLNESS_PROGRAMS.reduce((s, w) => s + w.satisfaction, 0) / WELLNESS_PROGRAMS.length)}%
              </p>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <p className="text-[12px] text-primary">Engagement rate</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">71%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-2">
        {WELLNESS_PROGRAMS.map((w) => (
          <Card key={w.id} interactive>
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
              <div className="flex items-center gap-1 rounded-md bg-success/10 px-2 py-0.5 text-success">
                <Star className="h-3 w-3 fill-current" />
                <span className="tabular-nums text-[11px] font-medium">{w.satisfaction}%</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <p className="text-[13px] leading-snug text-muted-foreground">{w.description}</p>
              <div className="flex items-center justify-between border-t border-border pt-3 text-[13px]">
                <span className="text-muted-foreground">Participants</span>
                <span className="tabular-nums font-medium text-foreground">{w.participants} employees</span>
              </div>
            </CardContent>
            <CardFooter className="justify-between">
              <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Viewing ${w.name} schedule`)}>
                View schedule <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success(`Joined ${w.name}`)}>
                <UserPlus className="h-4 w-4" /> Join
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Enrollments table                                                   */
/* ------------------------------------------------------------------ */

function EnrollmentsTable() {
  const columns: Column<EnrollmentRow>[] = [
    {
      key: "employee",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employee,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employee} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{r.employee}</span>
            <span className="truncate text-[11px] text-muted-foreground">{r.department}</span>
          </div>
        </div>
      ),
      width: "minmax(220px, 1fr)",
    },
    {
      key: "plan",
      header: "Plan",
      sortValue: (r) => r.plan,
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-medium text-foreground">{r.plan}</span>
          <span className="text-[11px] text-muted-foreground">{r.category}</span>
        </div>
      ),
      width: "minmax(200px, 1fr)",
    },
    {
      key: "category",
      header: "Category",
      sortValue: (r) => r.category,
      cell: (r) => <Badge variant="secondary">{r.category}</Badge>,
      width: "120px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={enrollmentStatusVariant[r.status]} dot>{r.status}</Badge>,
      width: "120px",
    },
    {
      key: "enrolledOn",
      header: "Enrolled",
      sortValue: (r) => r.enrolledOn,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{r.enrolledOn}</span>,
      width: "130px",
    },
    {
      key: "dependents",
      header: "Dependents",
      align: "right",
      sortValue: (r) => r.dependents,
      cell: (r) => (
        <span className="tabular-nums text-foreground">
          {r.dependents > 0 ? `${r.dependents} ${r.dependents === 1 ? "person" : "people"}` : "—"}
        </span>
      ),
      width: "120px",
    },
    {
      key: "cost",
      header: "Cost / mo",
      align: "right",
      sortValue: (r) => r.cost,
      cell: (r) => (
        <span className="tabular-nums font-semibold text-foreground">
          {r.cost === 0 ? "—" : money(r.cost)}
        </span>
      ),
      width: "120px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="View enrollment" onClick={() => toast.success(`Viewing ${r.employee} enrollment`)}>
            <Eye className="h-4 w-4" />
          </Button>
          <RowActions items={RowActionPresets.generic(r.employee)} />
        </div>
      ),
      width: "88px",
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={ENROLLMENTS}
      getRowId={(r) => r.id}
      searchPlaceholder="Search by employee, plan, category..."
      searchKeys={[(r) => r.employee, (r) => r.plan, (r) => r.category, (r) => r.status, (r) => r.id]}
      defaultSort={{ key: "enrolledOn", dir: "desc" }}
      pageSize={12}
      bulkActions={[
        { label: "Export", icon: Download, variant: "outline", onClick: () => quickExport("benefit-enrollments") },
      ]}
      caption="Benefit enrollments"
    />
  );
}
