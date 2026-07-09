"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  CalendarClock,
  AlertTriangle,
  Plus,
  Download,
  ClipboardCheck,
  BookOpen,
  GraduationCap,
  Award,
  ScrollText,
  FileBarChart,
  CheckCircle2,
  Eye,
  FileText,
} from "lucide-react";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useCompliance } from "@/hooks/use-entities";
import type { CompliancePolicy } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const POLICY_CAT_TONE: Record<string, "primary" | "info" | "warning" | "success" | "destructive" | "secondary"> = {
  hr: "primary",
  security: "info",
  finance: "success",
  privacy: "warning",
  safety: "destructive",
  legal: "warning",
  it: "secondary",
};

const STATUS_TONE: Record<string, "success" | "warning" | "secondary"> = {
  active: "success",
  draft: "warning",
  archived: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ----------------------------------------------------------------------------
 * Reference data (not backed by CompliancePolicy CRUD)
 * -------------------------------------------------------------------------- */

type PolicyStatus = "Active" | "Draft" | "Archived";

type Training = {
  id: string;
  name: string;
  category: string;
  mandatory: boolean;
  assigned: number;
  completed: number;
  due: string;
};

const TRAININGS: Training[] = [
  { id: "t1", name: "Anti-Harassment", category: "HR", mandatory: true, assigned: 248, completed: 232, due: "Apr 30, 2025" },
  { id: "t2", name: "Security Awareness", category: "Security", mandatory: true, assigned: 248, completed: 211, due: "May 15, 2025" },
  { id: "t3", name: "GDPR Fundamentals", category: "Privacy", mandatory: true, assigned: 124, completed: 98, due: "May 30, 2025" },
  { id: "t4", name: "First Aid & CPR", category: "Safety", mandatory: false, assigned: 32, completed: 28, due: "Jun 12, 2025" },
  { id: "t5", name: "Phishing Defense", category: "Security", mandatory: true, assigned: 248, completed: 207, due: "May 20, 2025" },
  { id: "t6", name: "Code of Conduct", category: "HR", mandatory: true, assigned: 248, completed: 244, due: "Apr 18, 2025" },
  { id: "t7", name: "Data Handling", category: "Privacy", mandatory: true, assigned: 124, completed: 76, due: "Jun 01, 2025" },
  { id: "t8", name: "Fire Safety", category: "Safety", mandatory: false, assigned: 48, completed: 41, due: "Jul 02, 2025" },
];

type CertStatus = "Valid" | "Expiring" | "Expired";

type Cert = {
  id: string;
  employee: string;
  certification: string;
  issuer: string;
  issued: string;
  expiry: string;
  status: CertStatus;
};

const CERTS: Cert[] = [
  { id: "c1", employee: "Sarah Chen", certification: "AWS Solutions Architect", issuer: "Amazon", issued: "Mar 10, 2023", expiry: "Mar 10, 2026", status: "Valid" },
  { id: "c2", employee: "Diego Torres", certification: "Certified Kubernetes Admin", issuer: "CNCF", issued: "Feb 04, 2023", expiry: "May 02, 2025", status: "Expiring" },
  { id: "c3", employee: "Priya Patel", certification: "SHRM-CP", issuer: "SHRM", issued: "Jun 18, 2022", expiry: "Jun 18, 2025", status: "Expiring" },
  { id: "c4", employee: "Marcus Reid", certification: "PMP", issuer: "PMI", issued: "Apr 22, 2021", expiry: "Apr 22, 2024", status: "Expired" },
  { id: "c5", employee: "Aisha Khan", certification: "Certified Scrum Master", issuer: "Scrum Alliance", issued: "Sep 12, 2023", expiry: "Sep 12, 2025", status: "Valid" },
  { id: "c6", employee: "Felipe Costa", certification: "CPA", issuer: "AICPA", issued: "Jan 30, 2024", expiry: "Jan 30, 2026", status: "Valid" },
  { id: "c7", employee: "Hana Yamamoto", certification: "Adobe Certified Expert", issuer: "Adobe", issued: "Jul 08, 2022", expiry: "Jul 08, 2025", status: "Expiring" },
  { id: "c8", employee: "Tom Walsh", certification: "HubSpot Sales", issuer: "HubSpot", issued: "May 14, 2024", expiry: "May 14, 2026", status: "Valid" },
  { id: "c9", employee: "Lila Park", certification: "Figma Professional", issuer: "Figma", issued: "Oct 02, 2021", expiry: "Oct 02, 2024", status: "Expired" },
  { id: "c10", employee: "Omar Haddad", certification: "OSHA 30", issuer: "OSHA", issued: "Nov 20, 2023", expiry: "Nov 20, 2028", status: "Valid" },
];

type Finding = {
  id: string;
  title: string;
  category: string;
  severity: "Low" | "Medium" | "High" | "Critical";
  status: "Open" | "In Progress" | "Remediated";
  owner: string;
  due: string;
};

const FINDINGS: Finding[] = [
  { id: "f1", title: "Quarterly access review overdue", category: "Access Control", severity: "High", status: "Open", owner: "Diego Torres", due: "Apr 22, 2025" },
  { id: "f2", title: "3 PII access logs missing retention tag", category: "Data Privacy", severity: "Medium", status: "In Progress", owner: "Felipe Costa", due: "May 02, 2025" },
  { id: "f3", title: "MFA not enforced for 4 admin accounts", category: "Authentication", severity: "Critical", status: "Open", owner: "Diego Torres", due: "Apr 18, 2025" },
  { id: "f4", title: "Vendor BAA missing for new subprocessor", category: "Vendor Mgmt", severity: "High", status: "In Progress", owner: "Noah Bennett", due: "Apr 25, 2025" },
  { id: "f5", title: "Security training completion < 85%", category: "Training", severity: "Medium", status: "Open", owner: "Noah Bennett", due: "May 15, 2025" },
  { id: "f6", title: "Unencrypted backup snapshot found", category: "Data Security", severity: "Critical", status: "Remediated", owner: "Diego Torres", due: "Apr 10, 2025" },
  { id: "f7", title: "Outdated retention policy docs", category: "Records", severity: "Low", status: "Remediated", owner: "Felipe Costa", due: "Apr 05, 2025" },
];

const EXPIRING_ITEMS = [
  { id: "e1", name: "GDPR Data Protection", type: "Policy", days: 18, severity: "warning" as const },
  { id: "e2", name: "Diego Torres — CKA", type: "Certification", days: 22, severity: "warning" as const },
  { id: "e3", name: "Marcus Reid — PMP", type: "Certification", days: -3, severity: "destructive" as const },
  { id: "e4", name: "MFA enforcement finding", type: "Audit", days: 4, severity: "destructive" as const },
  { id: "e5", name: "Phishing Defense training", type: "Training", days: 35, severity: "warning" as const },
  { id: "e6", name: "Hana Yamamoto — ACE", type: "Certification", days: 48, severity: "warning" as const },
];

const CATEGORY_BREAKDOWN = [
  { name: "HR Policies", score: 96, color: "bg-primary" },
  { name: "Security", score: 88, color: "bg-info" },
  { name: "Privacy / GDPR", score: 79, color: "bg-warning" },
  { name: "Finance", score: 92, color: "bg-success" },
  { name: "Safety", score: 84, color: "bg-accent" },
  { name: "IT Acceptable Use", score: 94, color: "bg-accent" },
];

const REPORTS = [
  { id: "r1", title: "Q1 Compliance Snapshot", period: "Jan – Mar 2025", date: "Apr 05, 2025", findings: 12, status: "Final" as const },
  { id: "r2", title: "GDPR Readiness Audit", period: "Q1 2025", date: "Mar 22, 2025", findings: 7, status: "Final" as const },
  { id: "r3", title: "Security Posture Review", period: "Mar 2025", date: "Mar 14, 2025", findings: 5, status: "Final" as const },
  { id: "r4", title: "Annual Harassment Training", period: "FY 2024", date: "Feb 28, 2025", findings: 0, status: "Final" as const },
  { id: "r5", title: "Vendor Risk Assessment", period: "Q1 2025", date: "Mar 30, 2025", findings: 9, status: "Draft" as const },
  { id: "r6", title: "Data Retention Review", period: "Q1 2025", date: "Apr 02, 2025", findings: 4, status: "Final" as const },
];

const COMPLIANCE_DOCS = [
  { id: "d1", name: "ISO 27001 Certificate", type: "PDF", size: "412 KB", expires: "Dec 12, 2025", status: "Active" as const },
  { id: "d2", name: "SOC 2 Type II Report", type: "PDF", size: "2.4 MB", expires: "Jun 30, 2025", status: "Active" as const },
  { id: "d3", name: "DPA — Vendor X", type: "DOCX", size: "182 KB", expires: "May 18, 2025", status: "Expiring" as const },
  { id: "d4", name: "BAA — Cloud Provider", type: "PDF", size: "320 KB", expires: "Sep 04, 2025", status: "Active" as const },
  { id: "d5", name: "Insurance Certificate", type: "PDF", size: "1.1 MB", expires: "Mar 28, 2025", status: "Expired" as const },
  { id: "d6", name: "Penetration Test Report", type: "PDF", size: "3.8 MB", expires: "Aug 22, 2025", status: "Active" as const },
  { id: "d7", name: "Business Continuity Plan", type: "DOCX", size: "640 KB", expires: "—", status: "Active" as const },
  { id: "d8", name: "Incident Response Plan", type: "PDF", size: "528 KB", expires: "—", status: "Active" as const },
];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};

/* ----------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------- */

const POLICY_CAT_LABEL: Record<string, string> = {
  hr: "HR",
  security: "Security",
  finance: "Finance",
  privacy: "Privacy",
  safety: "Safety",
  legal: "Legal",
  it: "IT",
};

function getCatLabel(c: string) {
  return POLICY_CAT_LABEL[c?.toLowerCase()] ?? capitalize(c);
}

function getCatTone(c: string) {
  return POLICY_CAT_TONE[c?.toLowerCase()] ?? "secondary";
}

const CERT_TONE: Record<CertStatus, "success" | "warning" | "destructive"> = {
  Valid: "success",
  Expiring: "warning",
  Expired: "destructive",
};

const SEVERITY_TONE: Record<Finding["severity"], "secondary" | "info" | "warning" | "destructive"> = {
  Low: "secondary",
  Medium: "info",
  High: "warning",
  Critical: "destructive",
};

const FINDING_STATUS_TONE: Record<Finding["status"], "destructive" | "warning" | "success"> = {
  Open: "destructive",
  "In Progress": "warning",
  Remediated: "success",
};

/* ----------------------------------------------------------------------------
 * Columns
 * -------------------------------------------------------------------------- */

const RULE_STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  compliant: "success",
  active: "success",
  passing: "success",
  "in-progress": "warning",
  pending: "warning",
  pending_review: "warning",
  non_compliant: "destructive",
  "non-compliant": "destructive",
  failed: "destructive",
  archived: "secondary",
  draft: "secondary",
};

const RULE_STATUS_LABEL: Record<string, string> = {
  compliant: "Compliant",
  active: "Active",
  passing: "Passing",
  "in-progress": "In progress",
  pending: "Pending",
  pending_review: "Pending review",
  non_compliant: "Non-compliant",
  "non-compliant": "Non-compliant",
  failed: "Failed",
  archived: "Archived",
  draft: "Draft",
};

const RULE_FREQ_LABEL: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  semiannual: "Semi-annual",
  annual: "Annual",
  annually: "Annual",
  continuous: "Continuous",
  adhoc: "Ad hoc",
};

const FREQ_TONE: Record<string, "secondary" | "info" | "warning" | "success"> = {
  daily: "info",
  weekly: "info",
  monthly: "secondary",
  quarterly: "warning",
  semiannual: "warning",
  annual: "warning",
  annually: "warning",
  continuous: "success",
  adhoc: "secondary",
};

const policyColumns: Column<CompliancePolicy>[] = [
  {
    key: "name",
    header: "Rule",
    sortValue: (r) => r.name,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          <FileText className="h-4 w-4" />
        </div>
        <span className="font-medium text-foreground">{r.name}</span>
      </div>
    ),
  },
  {
    key: "category",
    header: "Category",
    width: "130px",
    sortValue: (r) => r.category ?? "",
    cell: (r) => <Badge variant={getCatTone(r.category ?? "")} size="sm">{getCatLabel(r.category ?? "—")}</Badge>,
  },
  {
    key: "frequency",
    header: "Frequency",
    width: "130px",
    sortValue: (r) => (r as any).frequency ?? "",
    cell: (r) => {
      const freq = ((r as any).frequency ?? "").toLowerCase();
      return freq ? (
        <Badge variant={FREQ_TONE[freq] ?? "secondary"} size="sm">
          {RULE_FREQ_LABEL[freq] ?? (r as any).frequency}
        </Badge>
      ) : <span className="text-[12px] text-muted-foreground">—</span>;
    },
  },
  {
    key: "lastChecked",
    header: "Last checked",
    width: "130px",
    sortValue: (r) => (r as any).lastChecked ?? "",
    cell: (r) => (
      <span className="text-[13px] tabular-nums text-muted-foreground">
        {(r as any).lastChecked ? fmtDate((r as any).lastChecked) : "—"}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    width: "140px",
    sortValue: (r) => r.status ?? (r as any).status ?? "",
    cell: (r) => {
      const s = (r.status ?? (r as any).status ?? "").toLowerCase();
      return (
        <Badge variant={RULE_STATUS_TONE[s] ?? "secondary"} dot>
          {RULE_STATUS_LABEL[s] ?? r.status ?? capitalize(s || "—")}
        </Badge>
      );
    },
  },
  {
    key: "description",
    header: "Description",
    width: "minmax(180px, 1.2fr)",
    sortValue: (r) => (r as any).description ?? "",
    cell: (r) => (
      <p className="line-clamp-2 text-[12px] text-muted-foreground">
        {(r as any).description ?? "—"}
      </p>
    ),
  },
  {
    key: "requirements",
    header: "Requirements",
    width: "minmax(200px, 1.4fr)",
    sortValue: (r) => (r as any).requirements ?? "",
    cell: (r) => {
      const req = (r as any).requirements ?? "";
      if (!req) return <span className="text-[12px] text-muted-foreground">—</span>;
      const text = typeof req === "string" ? req : JSON.stringify(req);
      return (
        <p className="line-clamp-2 text-[12px] text-muted-foreground" title={text}>
          {text}
        </p>
      );
    },
  },
  {
    key: "actions",
    header: "Actions",
    width: "90px",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <EntityRowActions
          entity="compliance"
          id={r.id}
          name={r.name}
          editActionId="create-policy"
        />
      </div>
    ),
  },
];

const trainingColumns: Column<Training>[] = [
  {
    key: "name",
    header: "Training",
    sortValue: (r) => r.name,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-info/10 text-info ring-1 ring-info/20">
          <GraduationCap className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{r.name}</p>
          <p className="text-[11px] text-muted-foreground">{r.category}</p>
        </div>
      </div>
    ),
  },
  {
    key: "mandatory",
    header: "Type",
    sortValue: (r) => (r.mandatory ? 1 : 0),
    cell: (r) => (
      <Badge variant={r.mandatory ? "destructive" : "secondary"} size="sm">
        {r.mandatory ? "Mandatory" : "Optional"}
      </Badge>
    ),
  },
  {
    key: "assigned",
    header: "Assigned",
    align: "right",
    sortValue: (r) => r.assigned,
    cell: (r) => <span className="tabular-nums">{r.assigned}</span>,
  },
  {
    key: "completed",
    header: "Completion",
    align: "right",
    sortValue: (r) => (r.completed / r.assigned) * 100,
    cell: (r) => {
      const pct = Math.round((r.completed / r.assigned) * 100);
      const tone = pct >= 90 ? "bg-success" : pct >= 75 ? "bg-warning" : "bg-destructive";
      return (
        <div className="flex items-center justify-end gap-2">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
          </div>
          <span className="w-14 text-right tabular-nums text-[13px] font-medium">
            {r.completed}/{r.assigned}
          </span>
        </div>
      );
    },
  },
  {
    key: "due",
    header: "Due",
    sortValue: (r) => r.due,
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <CalendarClock className="h-3.5 w-3.5" />
        {r.due}
      </span>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success(`Viewing ${r.name} training`)}>
        <Eye className="h-3.5 w-3.5" /> View
      </Button>
    ),
  },
];

const certColumns: Column<Cert>[] = [
  {
    key: "employee",
    header: "Employee",
    sortValue: (r) => r.employee,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={r.employee} size="sm" />
        <span className="font-medium text-foreground">{r.employee}</span>
      </div>
    ),
  },
  {
    key: "certification",
    header: "Certification",
    sortValue: (r) => r.certification,
    cell: (r) => (
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-accent-foreground/70" />
        <span className="text-[13px]">{r.certification}</span>
      </div>
    ),
  },
  {
    key: "issuer",
    header: "Issuer",
    sortValue: (r) => r.issuer,
    cell: (r) => <span className="text-[13px] text-muted-foreground">{r.issuer}</span>,
  },
  {
    key: "issued",
    header: "Issued",
    sortValue: (r) => r.issued,
    cell: (r) => <span className="tabular-nums text-[13px]">{r.issued}</span>,
  },
  {
    key: "expiry",
    header: "Expiry",
    sortValue: (r) => r.expiry,
    cell: (r) => <span className="tabular-nums text-[13px]">{r.expiry}</span>,
  },
  {
    key: "status",
    header: "Status",
    sortValue: (r) => r.status,
    cell: (r) => <Badge variant={CERT_TONE[r.status]} dot>{r.status}</Badge>,
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <Button variant="ghost" size="icon-sm" aria-label="View certificate" onClick={() => toast.success(`Viewing ${r.employee} certification`)}>
        <Eye className="h-4 w-4" />
      </Button>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function ComplianceModule() {
  const { items: policies, isLoading } = useCompliance();

  const avgAck = policies.length > 0 ? Math.round(policies.reduce((s, p) => s + (p.acknowledged || 0), 0) / policies.length) : 0;
  const activeCount = policies.filter((p) => p.status === "active").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Compliance"
        description="Policies and regulatory tracking"
        icon={<ShieldCheck className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compliance" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-policy")}>
              <Plus className="h-4 w-4" /> New policy
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Audit — opened")}>
              <ClipboardCheck className="h-4 w-4" /> Audit
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => quickExport("compliance")}>
              <Download className="h-4 w-4" /> Export
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Policies" value={policies.length} change={3} changeLabel="vs last qtr" icon={FileCheck2} tone="primary" />
        <StatCard label="Acknowledged" value={`${avgAck}%`} change={2} changeLabel="vs last month" icon={CheckCircle2} tone="success" />
        <StatCard
          label="Active"
          value={activeCount}
          icon={ShieldCheck}
          tone="info"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">In effect</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Overdue"
          value="2"
          icon={ShieldAlert}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Critical findings</span>
              <button className="font-medium text-destructive hover:underline">Resolve →</button>
            </div>
          }
        />
      </div>

      {/* Scrollable tabs */}
      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview"><ShieldCheck className="h-3.5 w-3.5" /> Overview</TabsTrigger>
          <TabsTrigger value="policies"><FileText className="h-3.5 w-3.5" /> Policies</TabsTrigger>
          <TabsTrigger value="documents"><BookOpen className="h-3.5 w-3.5" /> Documents</TabsTrigger>
          <TabsTrigger value="trainings"><GraduationCap className="h-3.5 w-3.5" /> Trainings</TabsTrigger>
          <TabsTrigger value="certifications"><Award className="h-3.5 w-3.5" /> Certifications</TabsTrigger>
          <TabsTrigger value="audits"><ClipboardCheck className="h-3.5 w-3.5" /> Audits</TabsTrigger>
          <TabsTrigger value="reports"><FileBarChart className="h-3.5 w-3.5" /> Reports</TabsTrigger>
        </TabsList>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Compliance score gauge */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Compliance Score</CardTitle>
                <CardDescription>Weighted across all categories</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative mx-auto h-[200px] w-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      innerRadius="68%"
                      outerRadius="100%"
                      data={[{ value: 89, fill: "oklch(0.62 0.15 150)" }]}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                      <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-semibold tabular-nums text-foreground">89</span>
                    <span className="text-[12px] text-muted-foreground">/ 100 · Healthy</span>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-center">
                  <div>
                    <p className="text-[12px] text-muted-foreground">Last audit</p>
                    <p className="mt-0.5 text-sm font-semibold">Mar 14, 2025</p>
                  </div>
                  <div>
                    <p className="text-[12px] text-muted-foreground">Next audit</p>
                    <p className="mt-0.5 text-sm font-semibold">Jun 14, 2025</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Category breakdown */}
            <Card className="lg:col-span-2 min-w-0">
              <CardHeader>
                <CardTitle>Category Breakdown</CardTitle>
                <CardDescription>Compliance score per category</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {CATEGORY_BREAKDOWN.map((c) => (
                    <div key={c.name}>
                      <div className="mb-1.5 flex items-center justify-between text-[13px]">
                        <span className="text-foreground">{c.name}</span>
                        <span className="tabular-nums font-medium text-foreground">{c.score}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full", c.color)}
                          style={{ width: `${c.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Expiring items */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Expiring Items</CardTitle>
                <CardDescription>Policies, certifications & findings needing action</CardDescription>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Calendar — opened")}>
                <CalendarClock className="h-4 w-4" /> View calendar
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {EXPIRING_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "flex items-center justify-between rounded-xl border bg-card p-4",
                      item.severity === "destructive" ? "border-destructive/30" : "border-border",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{item.name}</p>
                      <p className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">{item.type}</p>
                    </div>
                    <Badge
                      variant={item.severity === "destructive" ? "destructive" : "warning"}
                      size="sm"
                      dot
                    >
                      {item.days < 0 ? `${Math.abs(item.days)}d overdue` : `${item.days}d`}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* POLICIES */}
        <TabsContent value="policies">
          <Card>
            <CardHeader>
              <CardTitle>Policies</CardTitle>
              <CardDescription>Company-wide policy library</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : policies.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No policies"
                  description="Create your first compliance policy to start tracking acknowledgements."
                  primaryLabel="New policy"
                  primaryAction={() => openActionById("create-policy")}
                />
              ) : (
                <DataTable<CompliancePolicy>
                  columns={policyColumns}
                  data={policies}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "owner", "category", "status"]}
                  searchPlaceholder="Search policies..."
                  pageSize={10}
                  defaultSort={{ key: "name", dir: "asc" }}
                  bulkActions={[
                    { label: "Request acknowledgement", onClick: (sel) => toast.success(`Acknowledgement requested for ${sel.length} policies`) },
                    { label: "Export", onClick: () => quickExport("policies") },
                    {
                      label: "Archive",
                      onClick: async (sel) => {
                        await performBulkDelete("compliance", sel.map((r) => r.id));
                      },
                      variant: "destructive" as const,
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DOCUMENTS */}
        <TabsContent value="documents">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {COMPLIANCE_DOCS.map((doc) => {
              const tone =
                doc.status === "Expired" ? "destructive" : doc.status === "Expiring" ? "warning" : "success";
              return (
                <Card key={doc.id} interactive>
                  <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
                        <FileText className="h-5 w-5" />
                      </div>
                      <Badge variant={tone} size="sm" dot>{doc.status}</Badge>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground" title={doc.name}>
                        {doc.name}
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">{doc.type} · {doc.size}</p>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-3 text-[12px]">
                      <span className="text-muted-foreground">
                        {doc.expires === "—" ? "No expiry" : `Expires ${doc.expires}`}
                      </span>
                      <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={() => quickExport("compliance-doc")}>
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* TRAININGS */}
        <TabsContent value="trainings">
          <Card>
            <CardHeader>
              <CardTitle>Mandatory Trainings</CardTitle>
              <CardDescription>Compliance training completion across the org</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable<Training>
                columns={trainingColumns}
                data={TRAININGS}
                getRowId={(r) => r.id}
                searchKeys={["name", "category"]}
                searchPlaceholder="Search trainings..."
                pageSize={8}
                defaultSort={{ key: "completed", dir: "asc" }}
                bulkActions={[
                  { label: "Send reminder", onClick: (sel) => toast.success(`Reminders sent for ${sel.length} trainings`) },
                  { label: "Export", onClick: () => quickExport("trainings") },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* CERTIFICATIONS */}
        <TabsContent value="certifications">
          <Card>
            <CardHeader>
              <CardTitle>Certifications</CardTitle>
              <CardDescription>Employee professional certifications & expiry tracking</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable<Cert>
                columns={certColumns}
                data={CERTS}
                getRowId={(r) => r.id}
                searchKeys={["employee", "certification", "issuer"]}
                searchPlaceholder="Search certifications..."
                pageSize={10}
                defaultSort={{ key: "expiry", dir: "asc" }}
                bulkActions={[
                  { label: "Notify employee", onClick: (sel) => toast.success(`Notified ${sel.length} employees`) },
                  { label: "Export", onClick: () => quickExport("certifications") },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* AUDITS */}
        <TabsContent value="audits">
          <Card>
            <CardHeader>
              <CardTitle>Audit Findings</CardTitle>
              <CardDescription>Open and remediated findings from internal audits</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {FINDINGS.map((f) => (
                  <div
                    key={f.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between",
                      f.severity === "Critical" && f.status === "Open" ? "border-destructive/30" : "border-border",
                    )}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1",
                          f.severity === "Critical" && "bg-destructive/10 text-destructive ring-destructive/20",
                          f.severity === "High" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
                          f.severity === "Medium" && "bg-info/10 text-info ring-info/20",
                          f.severity === "Low" && "bg-secondary text-foreground ring-border",
                        )}
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-foreground">{f.title}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">
                          {f.category} · Owner {f.owner} · Due {f.due}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={SEVERITY_TONE[f.severity]} size="sm">{f.severity}</Badge>
                      <Badge variant={FINDING_STATUS_TONE[f.status]} size="sm" dot>{f.status}</Badge>
                      <Button variant="ghost" size="icon-sm" aria-label="Open finding" onClick={() => toast.success(`Viewing finding: ${f.title}`)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPORTS */}
        <TabsContent value="reports">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {REPORTS.map((report) => (
              <Card key={report.id} interactive>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                      <FileBarChart className="h-5 w-5" />
                    </div>
                    <Badge variant={report.status === "Final" ? "success" : "warning"} size="sm">
                      {report.status}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2">{report.title}</CardTitle>
                  <CardDescription>{report.period}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center justify-between border-t border-border pt-3 text-[12px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <ScrollText className="h-3.5 w-3.5" />
                      {report.findings} findings
                    </span>
                    <span>Generated {report.date}</span>
                  </div>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5 flex-1" onClick={() => toast.success(`Viewing ${report.title}`)}>
                    <Eye className="h-3.5 w-3.5" /> View
                  </Button>
                  <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => quickExport(`report-${report.id}`)}>
                    <Download className="h-3.5 w-3.5" /> Export
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}
