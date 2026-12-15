"use client";

import type { CountryRequirement, CountryComplianceOverview } from "@/types";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Globe,
  Building2,
  Trash2,
  Filter,
} from "lucide-react";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { exportRowsToCsv } from "@/lib/csv-export";
import { apiRequest } from "@/lib/api/client";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import { useCan } from "@/hooks/use-permission";
import { toast } from "sonner";
import {
  useCompliance,
  useComplianceDocuments,
  useComplianceTrainings,
  useEmployeeCertifications,
  useAuditFindings,
  useComplianceReports,
} from "@/hooks/use-entities";
import type {
  CompliancePolicy,
  ComplianceDocument,
  ComplianceTraining,
  EmployeeCertification,
  AuditFinding,
  ComplianceReport,
} from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const POLICY_CAT_TONE: Record<string, "info" | "warning" | "success" | "destructive" | "secondary" | "default"> = {
  hr: "default",
  security: "info",
  finance: "success",
  privacy: "warning",
  safety: "destructive",
  legal: "warning",
  it: "secondary",
};

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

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

const CERT_TONE: Record<string, "success" | "warning" | "destructive"> = {
  Valid: "success",
  Expiring: "warning",
  Expired: "destructive",
};

const SEVERITY_TONE: Record<string, "secondary" | "info" | "warning" | "destructive"> = {
  Low: "secondary",
  Medium: "info",
  High: "warning",
  Critical: "destructive",
};

const FINDING_STATUS_TONE: Record<string, "destructive" | "warning" | "success"> = {
  Open: "destructive",
  "In Progress": "warning",
  Remediated: "success",
};

const RULE_STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  active: "success",
  draft: "secondary",
  archived: "secondary",
};

const RULE_STATUS_LABEL: Record<string, string> = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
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

const BREAKDOWN_COLORS = ["bg-primary", "bg-info", "bg-warning", "bg-success", "bg-accent", "bg-destructive"];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};
void tooltipStyle;

/* ----------------------------------------------------------------------------
 * Overview data
 * -------------------------------------------------------------------------- */

type ComplianceOverview = {
  /** Null until an active policy needs acknowledging. */
  score: number | null;
  scoreLabel: string;
  lastReport: string | null;
  categoryBreakdown: { key: string; name: string; score: number }[];
  expiringItems: { id: string; name: string; type: string; days: number; severity: "warning" | "destructive" }[];
  stats: { policies: number; acknowledged: number; active: number; overdue: number; openCritical: number };
};

function useComplianceOverview() {
  const workspaceId = useActiveWorkspaceId();
  return useQuery<ComplianceOverview | null>({
    queryKey: ["compliance-overview", workspaceId],
    queryFn: async () => {
      const res = await apiRequest<ComplianceOverview>("/api/compliance/overview");
      return res.data ?? null;
    },
  });
}

/* ----------------------------------------------------------------------------
 * CSV export helpers
 * -------------------------------------------------------------------------- */

function exportPolicies(rows: CompliancePolicy[]) {
  exportRowsToCsv("compliance-policies", [
    { header: "Name", value: (r) => r.name },
    { header: "Category", value: (r) => getCatLabel(r.category ?? "") },
    { header: "Version", value: (r) => r.version ?? "" },
    { header: "Status", value: (r) => RULE_STATUS_LABEL[(r.status ?? "").toLowerCase()] ?? r.status ?? "" },
    { header: "Acknowledged %", value: (r) => r.acknowledged ?? 0 },
    { header: "Frequency", value: (r) => r.frequency ?? "" },
    { header: "Effective date", value: (r) => r.effectiveDate ?? "" },
    { header: "Last checked", value: (r) => r.lastChecked ?? "" },
  ], rows);
  toast.success("Policies exported — check your downloads");
}

function exportTrainings(rows: ComplianceTraining[]) {
  exportRowsToCsv("compliance-trainings", [
    { header: "Training", value: (r) => r.name },
    { header: "Category", value: (r) => r.category ?? "" },
    { header: "Mandatory", value: (r) => (r.mandatory ? "Yes" : "No") },
    { header: "Assigned", value: (r) => r.assigned },
    { header: "Completed", value: (r) => r.completed },
    { header: "Due", value: (r) => r.due ?? "" },
  ], rows);
  toast.success("Trainings exported — check your downloads");
}

function exportCerts(rows: EmployeeCertification[]) {
  exportRowsToCsv("compliance-certifications", [
    { header: "Employee", value: (r) => r.employee },
    { header: "Certification", value: (r) => r.certification },
    { header: "Issuer", value: (r) => r.issuer ?? "" },
    { header: "Issued", value: (r) => r.issued ?? "" },
    { header: "Expiry", value: (r) => r.expiry ?? "" },
    { header: "Status", value: (r) => r.status },
  ], rows);
  toast.success("Certifications exported — check your downloads");
}

function exportFindings(rows: AuditFinding[]) {
  exportRowsToCsv("compliance-audit-findings", [
    { header: "Finding", value: (r) => r.title },
    { header: "Category", value: (r) => r.category ?? "" },
    { header: "Severity", value: (r) => r.severity },
    { header: "Status", value: (r) => r.status },
    { header: "Owner", value: (r) => r.owner ?? "" },
    { header: "Due", value: (r) => r.due ?? "" },
  ], rows);
  toast.success("Findings exported — check your downloads");
}

function exportDocuments(rows: ComplianceDocument[]) {
  exportRowsToCsv("compliance-documents", [
    { header: "Name", value: (r) => r.name },
    { header: "Type", value: (r) => r.type },
    { header: "Size", value: (r) => r.size ?? "" },
    { header: "Status", value: (r) => r.status },
    { header: "Expires", value: (r) => r.expires ?? "" },
  ], rows);
  toast.success("Documents exported — check your downloads");
}

function exportReports(rows: ComplianceReport[]) {
  exportRowsToCsv("compliance-reports", [
    { header: "Title", value: (r) => r.title },
    { header: "Period", value: (r) => r.period ?? "" },
    { header: "Findings", value: (r) => r.findings },
    { header: "Status", value: (r) => r.status },
    { header: "Generated", value: (r) => r.date ?? "" },
  ], rows);
  toast.success("Report exported — check your downloads");
}

/* ----------------------------------------------------------------------------
 * Columns
 * -------------------------------------------------------------------------- */

const policyColumns: Column<CompliancePolicy>[] = [
  {
    key: "name",
    header: "Policy",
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
    sortValue: (r) => r.frequency ?? "",
    cell: (r) => {
      const freq = (r.frequency ?? "").toLowerCase();
      return freq ? (
        <Badge variant={FREQ_TONE[freq] ?? "secondary"} size="sm">
          {RULE_FREQ_LABEL[freq] ?? r.frequency}
        </Badge>
      ) : <span className="text-[12px] text-muted-foreground">—</span>;
    },
  },
  {
    key: "acknowledged",
    header: "Acknowledged",
    width: "150px",
    align: "right",
    sortValue: (r) => r.acknowledged ?? 0,
    cell: (r) => {
      const pct = Math.round(r.acknowledged ?? 0);
      const tone = pct >= 90 ? "bg-success" : pct >= 75 ? "bg-warning" : "bg-destructive";
      return (
        <div className="flex items-center justify-end gap-2">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
            <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
          </div>
          <span className="w-9 text-right tabular-nums text-[13px] font-medium">{pct}%</span>
        </div>
      );
    },
  },
  {
    key: "lastChecked",
    header: "Last checked",
    width: "130px",
    sortValue: (r) => r.lastChecked ?? "",
    cell: (r) => (
      <span className="text-[13px] tabular-nums text-muted-foreground">
        {fmtDate(r.lastChecked)}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    width: "130px",
    sortValue: (r) => (r.status ?? "") as string,
    cell: (r) => {
      const s = (r.status ?? "").toLowerCase();
      return (
        <Badge variant={RULE_STATUS_TONE[s] ?? "secondary"} dot>
          {RULE_STATUS_LABEL[s] ?? capitalize(s || "—")}
        </Badge>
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
          entity="compliance" module="compliance"
          id={r.id}
          name={r.name}
          editActionId="create-policy"
        />
      </div>
    ),
  },
];

const trainingColumns: Column<ComplianceTraining>[] = [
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
    sortValue: (r) => (r.assigned ? (r.completed / r.assigned) * 100 : 0),
    cell: (r) => {
      const pct = r.assigned ? Math.round((r.completed / r.assigned) * 100) : 0;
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
    sortValue: (r) => r.due ?? "",
    cell: (r) => (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <CalendarClock className="h-3.5 w-3.5" />
        {fmtDate(r.due)}
      </span>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <EntityRowActions entity="complianceTrainings" module="compliance" id={r.id} name={r.name} editActionId="create-training" />
      </div>
    ),
  },
];

const certColumns: Column<EmployeeCertification>[] = [
  {
    key: "employee",
    header: "Employee",
    sortValue: (r) => r.employee,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <EmployeeAvatar name={r.employee} size="sm" />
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
    sortValue: (r) => r.issuer ?? "",
    cell: (r) => <span className="text-[13px] text-muted-foreground">{r.issuer ?? "—"}</span>,
  },
  {
    key: "issued",
    header: "Issued",
    sortValue: (r) => r.issued ?? "",
    cell: (r) => <span className="tabular-nums text-[13px]">{fmtDate(r.issued)}</span>,
  },
  {
    key: "expiry",
    header: "Expiry",
    sortValue: (r) => r.expiry ?? "",
    cell: (r) => <span className="tabular-nums text-[13px]">{fmtDate(r.expiry)}</span>,
  },
  {
    key: "status",
    header: "Status",
    sortValue: (r) => r.status,
    cell: (r) => <Badge variant={CERT_TONE[r.status] ?? "secondary"} dot>{r.status}</Badge>,
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <EntityRowActions entity="employeeCertifications" module="compliance" id={r.id} name={r.certification} editActionId="create-certification" />
      </div>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Multi-Country & Location Compliance View Component
 * -------------------------------------------------------------------------- */

const COUNTRY_FLAGS: Record<string, { flag: string; label: string }> = {
  UK: { flag: "🇬🇧", label: "United Kingdom" },
  AE: { flag: "🇦🇪", label: "Dubai / UAE" },
  SA: { flag: "🇸🇦", label: "Saudi Arabia" },
  PK: { flag: "🇵🇰", label: "Pakistan" },
};

export function CountryComplianceView() {
  const workspaceId = useActiveWorkspaceId();
  const canDelete = useCan("compliance", "delete");
  const canCreate = useCan("compliance", "create");
  const [selectedCountry, setSelectedCountry] = React.useState<string>("ALL");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // New requirement form state
  const [reqCountry, setReqCountry] = React.useState("UK");
  const [reqName, setReqName] = React.useState("");
  const [reqCategory, setReqCategory] = React.useState("IDENTITY");
  const [reqDescription, setReqDescription] = React.useState("");
  const [reqMandatory, setReqMandatory] = React.useState(true);
  const [reqExpatOnly, setReqExpatOnly] = React.useState(false);
  const [reqRequiresExpiry, setReqRequiresExpiry] = React.useState(true);
  const [reqNoticeDays, setReqNoticeDays] = React.useState(60);

  // Fetch requirements
  const { data: requirements = [], refetch } = useQuery<CountryRequirement[]>({
    queryKey: ["country-requirements", workspaceId, selectedCountry],
    queryFn: async () => {
      const url =
        selectedCountry === "ALL"
          ? "/api/country-compliance/requirements"
          : `/api/country-compliance/requirements?countryCode=${selectedCountry}`;
      const res = await apiRequest<CountryRequirement[]>(url);
      return res.data ?? [];
    },
  });

  // Fetch overview stats
  const { data: overview } = useQuery<CountryComplianceOverview | null>({
    queryKey: ["country-compliance-overview", workspaceId, selectedCountry],
    queryFn: async () => {
      const url =
        selectedCountry === "ALL"
          ? "/api/country-compliance/overview"
          : `/api/country-compliance/overview?countryCode=${selectedCountry}`;
      const res = await apiRequest<CountryComplianceOverview>(url);
      return res.data ?? null;
    },
  });

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim()) {
      toast.error("Document requirement name is required");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("/api/country-compliance/requirements", {
        method: "POST",
        body: JSON.stringify({
          countryCode: reqCountry,
          name: reqName,
          category: reqCategory,
          description: reqDescription,
          isMandatory: reqMandatory,
          isExpatOnly: reqExpatOnly,
          requiresExpiry: reqRequiresExpiry,
          expiryNoticeDays: Number(reqNoticeDays),
        }),
      });
      toast.success(`Custom document requirement added for ${COUNTRY_FLAGS[reqCountry]?.label || reqCountry}`);
      setDialogOpen(false);
      setReqName("");
      setReqDescription("");
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create requirement");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRequirement = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete custom rule "${name}"?`)) return;
    try {
      await apiRequest(`/api/country-compliance/requirements/${id}`, { method: "DELETE" });
      toast.success("Requirement deleted");
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete requirement");
    }
  };

  return (
    <div className="space-y-6">
      {/* Location Filter Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card
          className={cn(
            "cursor-pointer transition-all hover:border-primary/50",
            selectedCountry === "ALL" ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "",
          )}
          onClick={() => setSelectedCountry("ALL")}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xl">🌐</span>
              <Badge variant="outline" size="sm">Global</Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-foreground">All Offices</p>
            <p className="text-[12px] text-muted-foreground">UK, UAE, KSA, PK</p>
          </CardContent>
        </Card>

        {Object.entries(COUNTRY_FLAGS).map(([code, meta]) => (
          <Card
            key={code}
            className={cn(
              "cursor-pointer transition-all hover:border-primary/50",
              selectedCountry === code ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "",
            )}
            onClick={() => setSelectedCountry(code)}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-2xl">{meta.flag}</span>
                <Badge variant="secondary" size="sm">{code}</Badge>
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">{meta.label}</p>
              <p className="text-[12px] font-medium text-primary">Active Rules</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Overview Stats Bar */}
      {overview && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Compliance Rate"
            value={`${overview.complianceRate ?? 100}%`}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label="Employees Monitored"
            value={overview.totalEmployees ?? 0}
            icon={Building2}
            tone="primary"
          />
          <StatCard
            label="Pending Verification"
            value={overview.pendingVerificationCount ?? 0}
            icon={ShieldAlert}
            tone="warning"
          />
          <StatCard
            label="Expired Items"
            value={overview.expiredDocsCount ?? 0}
            icon={AlertTriangle}
            tone="destructive"
          />
        </div>
      )}

      {/* Header bar for requirements table */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            Country Document Requirements ({selectedCountry === "ALL" ? "Global" : COUNTRY_FLAGS[selectedCountry]?.label})
          </h3>
          <p className="text-[13px] text-muted-foreground">
            Standard regulatory requirements pre-configured by location + custom admin rules.
          </p>
        </div>

        {canCreate && <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5">
              <Plus className="h-4 w-4" /> Add Custom Requirement
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <form onSubmit={handleAddRequirement}>
              <DialogHeader>
                <DialogTitle>Add Custom Document Requirement</DialogTitle>
                <DialogDescription>
                  Specify a new mandatory or optional required document for employees based on country/office.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reqCountry">Target Country / Jurisdiction</Label>
                  <select
                    id="reqCountry"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={reqCountry}
                    onChange={(e) => setReqCountry(e.target.value)}
                  >
                    <option value="UK">🇬🇧 United Kingdom</option>
                    <option value="AE">🇦🇪 Dubai / UAE</option>
                    <option value="SA">🇸🇦 Saudi Arabia</option>
                    <option value="PK">🇵🇰 Pakistan</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reqName">Document Name *</Label>
                  <Input
                    id="reqName"
                    placeholder="e.g. Health Clearance, DPA Consent, Tax Form"
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="reqCategory">Category</Label>
                    <select
                      id="reqCategory"
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                      value={reqCategory}
                      onChange={(e) => setReqCategory(e.target.value)}
                    >
                      <option value="IDENTITY">Identity</option>
                      <option value="VISA">Visa / Residency</option>
                      <option value="WORK_PERMIT">Work Permit</option>
                      <option value="TAX">Tax & Financial</option>
                      <option value="MEDICAL">Medical</option>
                      <option value="QUALIFICATION">Education / Degree</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reqNotice">Expiry Warning (Days)</Label>
                    <Input
                      id="reqNotice"
                      type="number"
                      value={reqNoticeDays}
                      onChange={(e) => setReqNoticeDays(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reqDescription">Instructions / Details</Label>
                  <Input
                    id="reqDescription"
                    placeholder="Brief description for HR & employees"
                    value={reqDescription}
                    onChange={(e) => setReqDescription(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={reqMandatory}
                      onChange={(e) => setReqMandatory(e.target.checked)}
                      className="rounded border-input text-primary focus:ring-primary"
                    />
                    <span>Mandatory document (Required for 100% compliance)</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={reqExpatOnly}
                      onChange={(e) => setReqExpatOnly(e.target.checked)}
                      className="rounded border-input text-primary focus:ring-primary"
                    />
                    <span>Applies to Expats / Foreign Nationals only</span>
                  </label>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Add Requirement"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>}
      </div>

      {/* Requirements List Cards */}
      {requirements.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="No document rules found"
          description={canCreate ? "Click 'Add Custom Requirement' above to create custom document rules for this location." : "There are no document rules for this location."}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {requirements.map((req) => (
            <Card key={req.id} className="relative transition-all hover:shadow-md">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{COUNTRY_FLAGS[req.countryCode]?.flag || "🌐"}</span>
                    <div>
                      <CardTitle className="text-sm font-semibold">{req.name}</CardTitle>
                      <CardDescription className="text-[11px]">{req.category}</CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {req.isMandatory ? (
                      <Badge variant="destructive" size="sm">Mandatory</Badge>
                    ) : (
                      <Badge variant="secondary" size="sm">Optional</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-2 text-[12px] space-y-2">
                {req.description && <p className="text-muted-foreground line-clamp-2">{req.description}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {req.isExpatOnly && <Badge variant="warning" size="sm">Expat Only</Badge>}
                  {req.requiresExpiry && (
                    <Badge variant="outline" size="sm" className="text-[11px]">
                      Notice: {req.expiryNoticeDays}d
                    </Badge>
                  )}
                  {req.isCustomByAdmin ? (
                    <Badge variant="info" size="sm">Custom Rule</Badge>
                  ) : (
                    <Badge variant="outline" size="sm">System Preset</Badge>
                  )}
                </div>

                {req.isCustomByAdmin && canDelete && (
                  <div className="pt-2 flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDeleteRequirement(req.id, req.name)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function ComplianceModule() {
  const { items: policies, isLoading: policiesLoading, error: complianceError, refetch: refetchCompliance } = useCompliance();
  const { items: documents, isLoading: docsLoading } = useComplianceDocuments();
  const { items: trainings } = useComplianceTrainings();
  const { items: certifications } = useEmployeeCertifications();
  const { items: findings } = useAuditFindings();
  const { items: reports } = useComplianceReports();
  const { data: overview } = useComplianceOverview();
  const canExport = useCan("compliance", "export");
  const canDelete = useCan("compliance", "delete");
  const canCreate = useCan("compliance", "create");

  const [tab, setTab] = React.useState("overview");

  const avgAck = overview?.stats.acknowledged
    ?? (policies.length > 0 ? Math.round(policies.reduce((s, p) => s + (p.acknowledged || 0), 0) / policies.length) : 0);
  const activeCount = overview?.stats.active ?? policies.filter((p) => p.status === "active").length;
  const overdue = overview?.stats.overdue ?? 0;
  const score = overview?.score ?? 0;
  const scoreFill = score >= 85 ? "oklch(0.62 0.15 150)" : score >= 70 ? "oklch(0.75 0.15 75)" : "oklch(0.62 0.2 25)";

  return (
    <ModuleScaffold>
      <PageHeader
        title="Compliance"
        description="Policies and regulatory tracking"
        icon={<ShieldCheck className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compliance" }]}
        actions={
          <React.Fragment>
            {canCreate && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-policy")}>
                <Plus className="h-4 w-4" /> New policy
              </Button>
            )}
            {canCreate && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-finding")}>
                <ClipboardCheck className="h-4 w-4" /> Audit
              </Button>
            )}
            {canExport && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => exportPolicies(policies)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Policies" value={policies.length} icon={FileCheck2} tone="primary" />
        <StatCard label="Acknowledged" value={`${avgAck}%`} icon={CheckCircle2} tone="success" />
        <StatCard
          label="Active"
          value={activeCount}
          icon={ShieldCheck}
          tone="info"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">In effect</span>
              <button className="font-medium text-primary hover:underline" onClick={() => setTab("policies")}>Review →</button>
            </div>
          }
        />
        <StatCard
          label="Overdue"
          value={overdue}
          icon={ShieldAlert}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Critical findings</span>
              <button className="font-medium text-destructive hover:underline" onClick={() => setTab("audits")}>{canCreate ? "Resolve →" : "Review →"}</button>
            </div>
          }
        />
      </div>

      {/* Scrollable tabs */}
      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview"><ShieldCheck className="h-3.5 w-3.5" /> Overview</TabsTrigger>
          <TabsTrigger value="country-compliance"><Globe className="h-3.5 w-3.5" /> Location & Visas</TabsTrigger>
          <TabsTrigger value="policies"><FileText className="h-3.5 w-3.5" /> Policies</TabsTrigger>
          <TabsTrigger value="documents"><BookOpen className="h-3.5 w-3.5" /> Documents</TabsTrigger>
          <TabsTrigger value="trainings"><GraduationCap className="h-3.5 w-3.5" /> Trainings</TabsTrigger>
          <TabsTrigger value="certifications"><Award className="h-3.5 w-3.5" /> Certifications</TabsTrigger>
          <TabsTrigger value="audits"><ClipboardCheck className="h-3.5 w-3.5" /> Audits</TabsTrigger>
          <TabsTrigger value="reports"><FileBarChart className="h-3.5 w-3.5" /> Reports</TabsTrigger>
        </TabsList>

        {/* COUNTRY COMPLIANCE & VISAS */}
        <TabsContent value="country-compliance" className="space-y-6">
          <CountryComplianceView />
        </TabsContent>

        {/* OVERVIEW */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Compliance score gauge */}
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Compliance Score</CardTitle>
                <CardDescription>Average acknowledgement across policy categories</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative mx-auto h-[200px] w-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      innerRadius="68%"
                      outerRadius="100%"
                      data={[{ value: score, fill: scoreFill }]}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                      <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-semibold tabular-nums text-foreground">{overview?.score ?? "—"}</span>
                    <span className="max-w-[110px] text-center text-[12px] text-muted-foreground">{overview?.score == null ? overview?.scoreLabel : `/ 100 · ${overview.scoreLabel}`}</span>
                  </div>
                </div>
                <div className="mt-4 border-t border-border pt-4 text-center">
                  <p className="text-[12px] text-muted-foreground">Last final report</p>
                  <p className="mt-0.5 text-sm font-semibold">{overview?.lastReport ? fmtDate(overview.lastReport) : "None yet"}</p>
                </div>
              </CardContent>
            </Card>

            {/* Category breakdown */}
            <Card className="lg:col-span-2 min-w-0">
              <CardHeader>
                <CardTitle>Category Breakdown</CardTitle>
                <CardDescription>Share of staff who acknowledged the policies in each category</CardDescription>
              </CardHeader>
              <CardContent>
                {(overview?.categoryBreakdown?.length ?? 0) === 0 ? (
                  <p className="py-8 text-center text-[13px] text-muted-foreground">No category data yet.</p>
                ) : (
                  <div className="space-y-4">
                    {overview!.categoryBreakdown.map((c, i) => (
                      <div key={c.key}>
                        <div className="mb-1.5 flex items-center justify-between text-[13px]">
                          <span className="text-foreground">{c.name}</span>
                          <span className="tabular-nums font-medium text-foreground">{c.score}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn("h-full rounded-full", BREAKDOWN_COLORS[i % BREAKDOWN_COLORS.length])}
                            style={{ width: `${c.score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTab("audits")}>
                <CalendarClock className="h-4 w-4" /> View findings
              </Button>
            </CardHeader>
            <CardContent>
              {(overview?.expiringItems?.length ?? 0) === 0 ? (
                <p className="py-8 text-center text-[13px] text-muted-foreground">Nothing expiring soon. 🎉</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {overview!.expiringItems.map((item) => (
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
                      <Badge variant={item.severity === "destructive" ? "destructive" : "warning"} size="sm" dot>
                        {item.days < 0 ? `${Math.abs(item.days)}d overdue` : `${item.days}d`}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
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
              {policiesLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : policies.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No policies"
                  description="Create your first compliance policy to start tracking acknowledgements."
                  primaryLabel={canCreate ? "New policy" : undefined}
                  primaryAction={() => openActionById("create-policy")}
                />
              ) : (
                <DataTable<CompliancePolicy>
                  columns={policyColumns}
                  data={policies}
                  isError={!!complianceError}
                  onRetry={refetchCompliance}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "category", "status"]}
                  searchPlaceholder="Search policies..."
                  pageSize={10}
                  defaultSort={{ key: "name", dir: "asc" }}
                  bulkActions={[
                    ...(canExport ? [{ label: "Export", onClick: (sel: CompliancePolicy[]) => exportPolicies(sel) }] : []),
                    ...(canDelete ? [{
                      label: "Archive",
                      onClick: async (sel: CompliancePolicy[]) => {
                        await performBulkDelete("compliance", sel.map((r) => r.id));
                        toast.success(`Archived ${sel.length} policies`);
                      },
                      variant: "destructive" as const,
                    }] : []),
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DOCUMENTS */}
        <TabsContent value="documents" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Compliance Documents</h3>
              <p className="text-[12px] text-muted-foreground">Certificates, reports & agreements tracked for expiry</p>
            </div>
            <div className="flex gap-2">
              {canExport && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportDocuments(documents)}>
                  <Download className="h-4 w-4" /> Export
                </Button>
              )}
              {canCreate && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("upload-compliance-doc")}>
                  <Plus className="h-4 w-4" /> Add document
                </Button>
              )}
            </div>
          </div>
          {docsLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : documents.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No documents"
              description="Add compliance documents like ISO certificates or SOC 2 reports to track their expiry."
              primaryLabel={canCreate ? "Add document" : undefined}
              primaryAction={() => openActionById("upload-compliance-doc")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {documents.map((doc) => {
                const tone = doc.status === "Expired" ? "destructive" : doc.status === "Expiring" ? "warning" : "success";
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
                        <p className="truncate text-sm font-semibold text-foreground" title={doc.name}>{doc.name}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">{doc.type} · {doc.size ?? "—"}</p>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-3 text-[12px]">
                        <span className="text-muted-foreground">
                          {doc.expires ? `Expires ${fmtDate(doc.expires)}` : "No expiry"}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Download"
                          onClick={() => {
                            if (doc.fileUrl) window.open(doc.fileUrl, "_blank");
                            else exportDocuments([doc]);
                          }}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TRAININGS */}
        <TabsContent value="trainings">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Mandatory Trainings</CardTitle>
                <CardDescription>Compliance training completion across the org</CardDescription>
              </div>
              {canCreate && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-training")}>
                  <Plus className="h-4 w-4" /> New training
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {trainings.length === 0 ? (
                <EmptyState
                  icon={GraduationCap}
                  title="No trainings"
                  description="Add a compliance training to track completion across the organization."
                  primaryLabel={canCreate ? "New training" : undefined}
                  primaryAction={() => openActionById("create-training")}
                />
              ) : (
                <DataTable<ComplianceTraining>
                  columns={trainingColumns}
                  data={trainings}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "category"]}
                  searchPlaceholder="Search trainings..."
                  pageSize={8}
                  defaultSort={{ key: "completed", dir: "asc" }}
                  bulkActions={[
                    ...(canExport ? [{ label: "Export", onClick: (sel: ComplianceTraining[]) => exportTrainings(sel) }] : []),
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* CERTIFICATIONS */}
        <TabsContent value="certifications">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Certifications</CardTitle>
                <CardDescription>Employee professional certifications & expiry tracking</CardDescription>
              </div>
              {canCreate && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-certification")}>
                  <Plus className="h-4 w-4" /> Add certification
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {certifications.length === 0 ? (
                <EmptyState
                  icon={Award}
                  title="No certifications"
                  description="Record employee certifications to track renewals and expiry."
                  primaryLabel={canCreate ? "Add certification" : undefined}
                  primaryAction={() => openActionById("create-certification")}
                />
              ) : (
                <DataTable<EmployeeCertification>
                  columns={certColumns}
                  data={certifications}
                  getRowId={(r) => r.id}
                  searchKeys={["employee", "certification", "issuer"]}
                  searchPlaceholder="Search certifications..."
                  pageSize={10}
                  defaultSort={{ key: "expiry", dir: "asc" }}
                  bulkActions={[
                    ...(canExport ? [{ label: "Export", onClick: (sel: EmployeeCertification[]) => exportCerts(sel) }] : []),
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* AUDITS */}
        <TabsContent value="audits">
          <Card>
            <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
              <div>
                <CardTitle>Audit Findings</CardTitle>
                <CardDescription>Open and remediated findings from internal audits</CardDescription>
              </div>
              <div className="flex max-sm:flex-wrap gap-2">
                {canExport && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportFindings(findings)}>
                    <Download className="h-4 w-4" /> Export
                  </Button>
                )}
                {canCreate && (
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-finding")}>
                    <Plus className="h-4 w-4" /> Log finding
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {findings.length === 0 ? (
                <EmptyState
                  icon={ClipboardCheck}
                  title="No findings"
                  description="Log audit findings to track remediation and ownership."
                  primaryLabel={canCreate ? "Log finding" : undefined}
                  primaryAction={() => openActionById("create-finding")}
                />
              ) : (
                <div className="space-y-3">
                  {findings.map((f) => (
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
                            {f.category ?? "—"} · Owner {f.owner ?? "—"} · Due {fmtDate(f.due)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Badge variant={SEVERITY_TONE[f.severity] ?? "secondary"} size="sm">{f.severity}</Badge>
                        <Badge variant={FINDING_STATUS_TONE[f.status] ?? "secondary"} size="sm" dot>{f.status}</Badge>
                        <EntityRowActions entity="auditFindings" module="compliance" id={f.id} name={f.title} editActionId="create-finding" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPORTS */}
        <TabsContent value="reports" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Compliance Reports</h3>
              <p className="text-[12px] text-muted-foreground">Generated snapshots & audit reports</p>
            </div>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportReports(reports)}>
                <Download className="h-4 w-4" /> Export all
              </Button>
            )}
          </div>
          {reports.length === 0 ? (
            <EmptyState
              icon={FileBarChart}
              title="No reports"
              description="Compliance reports will appear here once generated."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reports.map((report) => (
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
                        {report.findings} {report.findings === 1 ? "finding" : "findings"}
                      </span>
                      <span>Generated {fmtDate(report.date)}</span>
                    </div>
                  </CardContent>
                  <CardFooter className="gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 flex-1"
                      onClick={() => {
                        if (report.fileUrl) window.open(report.fileUrl, "_blank");
                        else toast.info(`${report.title} — no attached file yet`);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </Button>
                    {canExport && (
                      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => exportReports([report])}>
                        <Download className="h-3.5 w-3.5" /> Export
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}
