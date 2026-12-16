"use client";

import * as React from "react";
import { OrbitaSheet, OrbitaSheetContent } from "@/components/ui/orbita-sheet";
import { Avatar } from "@/components/ui/avatar";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  Building2,
  UserCircle,
  DollarSign,
  Clock,
  FileText,
  TrendingUp,
  Activity,
  X,
  Pencil,
  Cake,
  Linkedin,
  Github,
  Globe,
  KeyRound,
  Eye,
  EyeOff,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { openEditSheet, openActionById } from "@/lib/orbita/action-registry";
import { useEmployees, useSalaryRevisions, useEmployeeDocuments, useAuditLogs, usePerformance } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { usePermission, useCan, usePlanFeatures } from "@/hooks/use-permission";
import { moduleInPlan } from "@/lib/orbita/feature-gate";
import { formatCurrency } from "@/lib/format-currency";
import { employeesApi } from "@/lib/api/employees";
import { formatDateOnly } from "@/lib/date-only";
import type { SalaryRevision, EmployeeDocument, AuditLog, PerformanceReview } from "@/types";

export type EmployeeProfile = {
  id: string;
  name: string;
  email: string;
  department: string;
  role: string | null;
  status: string;
  location?: string | null;
  manager?: string | null;
  managerId?: string | null;
  startDate: string;
  salary?: number | null;
  currency?: string | null;
  currencySymbol?: string | null;
  birthday?: string | null;
  avatar?: string;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  websiteUrl?: string | null;
  employeeNumber?: string | null;
  employmentType?: string | null;
  workingHours?: number | null;
};

const STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  active: "success",
  "on-leave": "warning",
  notice: "destructive",
  onboarding: "info",
  offboarding: "destructive",
  terminated: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  "on-leave": "On Leave",
  notice: "On Notice",
  onboarding: "Onboarding",
  offboarding: "Offboarding",
  terminated: "Terminated",
};

// Shared profile store — set a profile then open the sheet
import { create } from "zustand";

type ProfileState = {
  open: boolean;
  profile: EmployeeProfile | null;
  openProfile: (p: EmployeeProfile) => void;
  close: () => void;
};

export const useProfileStore = create<ProfileState>((set) => ({
  open: false,
  profile: null,
  openProfile: (p) => set({ open: true, profile: p }),
  close: () => set({ open: false, profile: null }),
}));

export function openEmployeeProfile(p: EmployeeProfile) {
  useProfileStore.getState().openProfile(p);
}

function formatEmploymentType(t?: string | null): string {
  if (!t) return "—";
  return t.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function EmployeeProfileSheet() {
  const { open, profile, close } = useProfileStore();
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
  const baseCurrency = useBaseCurrency();
  // Field-level read gating (Phase 7, Task 2): the backend already strips
  // fields this user can't read, but we must HIDE the row rather than render a
  // label next to a dash. visibleFields holds the catalog field ids allowed.
  const { visibleFields: employeeFields } = usePermission("employee", "view");
  const canSee = React.useCallback((field: string) => employeeFields.includes(field), [employeeFields]);
  // The backend rejects an unpermitted edit anyway; hiding the affordance stops
  // a viewer from filling out the whole wizard only to be 403'd at submit.
  const canEdit = useCan("employee", "edit");
  const planFeatures = usePlanFeatures();
  // Direct reports — computed from the already-fetched employee list rather
  // than a bespoke endpoint; also feeds the "Manager & Team" card.
  const { items: allEmployees } = useEmployees();
  const directReports = React.useMemo(
    () => (profile ? allEmployees.filter((e) => e.managerId === profile.id) : []),
    [allEmployees, profile],
  );

  if (!profile) return null;

  const tenure = calcTenure(profile.startDate);
  const annualSalary =
    profile.salary != null
      ? formatCurrency(profile.salary, profile.currencySymbol ?? baseCurrency.symbol)
      : null;

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
      <OrbitaSheetContent side="right" size="xl" className="flex flex-col p-0">
        {/* Header banner */}
        <div className="relative shrink-0">
          <div className="h-24 gradient-primary" />
          <button
            onClick={close}
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="px-6 pb-5">
            <div className="flex items-start gap-4">
              <Avatar
                name={profile.name}
                src={profile.avatar ?? profile.avatarUrl ?? undefined}
                size="xl"
                className="-mt-10 shrink-0 ring-4 ring-card shadow-lg"
              />
              <div className="min-w-0 flex-1 pt-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">
                    {profile.name}
                  </h2>
                  <Badge variant={STATUS_TONE[profile.status]} dot>
                    {STATUS_LABEL[profile.status]}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {profile.role} · {profile.department}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => window.open(`mailto:${profile.email}`, "_self")}
              >
                <Mail className="h-4 w-4" /> Email
              </Button>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    close();
                    openEditSheet("create-employee", profile.id, "employees", { title: `Edit ${profile.name}` });
                  }}
                >
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => openActionById("create-one-on-one", { initialValues: { attendeeId: profile.id } })}
              >
                <Calendar className="h-4 w-4" /> Schedule 1:1
              </Button>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setPasswordDialogOpen(true)}
                >
                  <KeyRound className="h-4 w-4" /> Set Password
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Tabs + scrollable body */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border px-6">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="h-12 bg-transparent p-0 gap-6 rounded-none border-0 shadow-none">
                <TabsTrigger value="overview" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Overview</TabsTrigger>
                <TabsTrigger value="employment" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Employment</TabsTrigger>
                {moduleInPlan("performance", planFeatures) && (
                  <TabsTrigger value="performance" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Performance</TabsTrigger>
                )}
                {moduleInPlan("document", planFeatures) && (
                  <TabsTrigger value="documents" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Documents</TabsTrigger>
                )}
                <TabsTrigger value="activity" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Activity</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {canSee("email") && <InfoRow icon={Mail} label="Email" value={profile.email} />}
                  {canSee("phone") && <InfoRow icon={Phone} label="Phone" value={profile.phone ?? "—"} />}
                  {canSee("location") && <InfoRow icon={MapPin} label="Location" value={profile.location ?? "—"} />}
                  {canSee("department") && <InfoRow icon={Building2} label="Department" value={profile.department} />}
                  {canSee("role") && <InfoRow icon={Briefcase} label="Role" value={profile.role ?? "—"} />}
                  {canSee("manager") && <InfoRow icon={UserCircle} label="Reports to" value={profile.manager ?? "—"} />}
                  {canSee("start_date") && <InfoRow icon={Calendar} label="Start date" value={formatDate(profile.startDate)} />}
                  <InfoRow icon={Clock} label="Tenure" value={tenure} />
                  {canSee("birthday") && profile.birthday && <InfoRow icon={Cake} label="Birthday" value={formatDate(profile.birthday)} />}
                  {canSee("salary") && <InfoRow icon={DollarSign} label="Annual salary" value={annualSalary ?? "—"} />}
                </div>

                {profile.bio && (
                  <div className="mt-6">
                    <h4 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">About</h4>
                    <p className="text-sm leading-relaxed text-foreground">{profile.bio}</p>
                  </div>
                )}

                {/* Social links */}
                <div className="mt-6 flex items-center gap-2">
                  {profile.linkedinUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.linkedinUrl!, "_blank", "noopener,noreferrer")}>
                      <Linkedin className="h-4 w-4" />
                    </Button>
                  )}
                  {profile.githubUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.githubUrl!, "_blank", "noopener,noreferrer")}>
                      <Github className="h-4 w-4" />
                    </Button>
                  )}
                  {profile.websiteUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.websiteUrl!, "_blank", "noopener,noreferrer")}>
                      <Globe className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Quick stats */}
                <div className="mt-6 grid grid-cols-3 gap-3">
                  <MiniStat icon={Briefcase} label="Employment" value={formatEmploymentType(profile.employmentType)} tone="text-info" />
                  <MiniStat icon={Clock} label="Weekly hours" value={profile.workingHours != null ? `${profile.workingHours}h` : "—"} tone="text-primary" />
                  <MiniStat icon={UserCircle} label="Direct reports" value={String(directReports.length)} tone="text-success" />
                </div>
              </TabsContent>

              <TabsContent value="employment" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="space-y-4">
                  <Card>
                    <CardHeader><CardTitle className="text-sm">Employment</CardTitle></CardHeader>
                    <CardContent className="space-y-3 pt-0">
                      <TimelineItem date={formatDate(profile.startDate)} title={`Joined as ${profile.role}`} org={profile.department} current />
                    </CardContent>
                  </Card>
                  {canSee("salary") && (
                    <Card>
                      <CardHeader><CardTitle className="text-sm">Compensation</CardTitle></CardHeader>
                      <CardContent className="space-y-2 pt-0">
                        <CompensationCard profile={profile} annualSalary={annualSalary} />
                      </CardContent>
                    </Card>
                  )}
                  <Card>
                    <CardHeader><CardTitle className="text-sm">Manager & Team</CardTitle></CardHeader>
                    <CardContent className="space-y-3 pt-0">
                      {profile.manager ? (
                        <div className="flex items-center gap-3">
                          <EmployeeAvatar name={profile.manager} size="sm" />
                          <div>
                            <p className="text-sm font-medium">{profile.manager}</p>
                            <p className="text-xs text-muted-foreground">Manager</p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No manager assigned</p>
                      )}
                      {directReports.length > 0 && (
                        <div className="border-t border-border pt-3">
                          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            Direct reports · {directReports.length}
                          </p>
                          <div className="space-y-2">
                            {directReports.map((r) => (
                              <div key={r.id} className="flex items-center gap-3">
                                <EmployeeAvatar name={r.name} size="sm" />
                                <div>
                                  <p className="text-sm font-medium">{r.name}</p>
                                  <p className="text-xs text-muted-foreground">{r.role}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="performance" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <PerformanceTab employeeId={profile.id} open={open} />
              </TabsContent>

              <TabsContent value="documents" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <DocumentsTab employeeId={profile.id} open={open} />
              </TabsContent>

              <TabsContent value="activity" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <ActivityTab employeeId={profile.id} open={open} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </OrbitaSheetContent>
      <SetPasswordDialog
        open={passwordDialogOpen}
        onOpenChange={setPasswordDialogOpen}
        employeeId={profile.id}
        employeeName={profile.name}
      />
    </OrbitaSheet>
  );
}

const PASSWORD_MIN_LENGTH = 8;

function SetPasswordDialog({
  open,
  onOpenChange,
  employeeId,
  employeeName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  employeeName: string;
}) {
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const reset = () => {
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setSaving(false);
  };

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const error =
    password.length > 0 && password.length < PASSWORD_MIN_LENGTH
      ? `Password must be at least ${PASSWORD_MIN_LENGTH} characters`
      : confirmPassword.length > 0 && confirmPassword !== password
        ? "Passwords don't match"
        : null;

  const canSubmit = password.length >= PASSWORD_MIN_LENGTH && password === confirmPassword && !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const res = await employeesApi.setPassword(employeeId, password);
      if (!res.success) throw new Error(res.message || "Failed to set password");
      toast.success(`Password updated for ${employeeName}`);
      handleOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to set password");
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Password</DialogTitle>
          <DialogDescription>
            Set a new login password for {employeeName}. They'll be signed out of all active sessions.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-password-new">New password</Label>
            <div className="relative">
              <Input
                id="set-password-new"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
                autoComplete="new-password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-password-confirm">Confirm password</Label>
            <Input
              id="set-password-confirm"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          {error && <p className="text-[13px] text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {saving ? "Saving..." : "Set Password"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- tabs backed by real APIs ---------- */

function TabSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

/** Files uploaded for this employee (GET /api/employee-documents?employeeId=…).
 *  Only fetched while the sheet is open — the sheet stays mounted app-wide. */
function DocumentsTab({ employeeId, open }: { employeeId: string; open: boolean }) {
  const { items, isLoading } = useEmployeeDocuments({ employeeId }, { enabled: open });
  const docs = items as EmployeeDocument[];

  if (isLoading) return <TabSpinner />;
  if (docs.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents yet"
        description="Contracts, offer letters, and other files uploaded for this employee will appear here."
      />
    );
  }

  return (
    <div className="space-y-2">
      {docs.map((d) => (
        <a
          key={d.id}
          href={d.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{d.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {d.category}
              {d.expiryDate ? ` · expires ${formatDate(d.expiryDate)}` : ""}
            </p>
          </div>
          {d.isVerified && <Badge variant="success" size="sm">Verified</Badge>}
        </a>
      ))}
    </div>
  );
}

/** Real performance reviews for this employee (GET /api/performance-reviews?employeeId=…). */
function PerformanceTab({ employeeId, open }: { employeeId: string; open: boolean }) {
  const { items, isLoading } = usePerformance({ employeeId });
  const reviews = items as PerformanceReview[];

  if (!open) return null;
  if (isLoading) return <TabSpinner />;
  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No performance reviews yet"
        description="Reviews raised for this employee in a performance cycle will appear here."
      />
    );
  }

  return (
    <div className="space-y-2">
      {reviews.map((r) => (
        <div key={r.id} className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{r.cycleName}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {r.type?.replace(/_/g, " ").toLowerCase()}
                {r.reviewerName ? ` · reviewed by ${r.reviewerName}` : ""}
                {r.dueDate ? ` · due ${formatDate(r.dueDate)}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {r.score != null && (
                <span className="tabular-nums text-sm font-semibold text-foreground">{r.score}</span>
              )}
              <Badge variant="secondary" size="sm">
                {String(r.status).replace(/_/g, " ").toLowerCase()}
              </Badge>
            </div>
          </div>
          {r.comments && <p className="mt-2 text-[12px] text-muted-foreground">{r.comments}</p>}
        </div>
      ))}
    </div>
  );
}

/** Audit trail for this employee record (GET /api/audit-logs?resource=Employee&resourceId=…). */
function ActivityTab({ employeeId, open }: { employeeId: string; open: boolean }) {
  const { items, isLoading } = useAuditLogs({ resource: "Employee", resourceId: employeeId });
  const logs = items as AuditLog[];

  if (!open) return null;
  if (isLoading) return <TabSpinner />;
  if (logs.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No activity yet"
        description="A timeline of changes and events for this employee will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {logs.map((log) => (
        <div key={log.id} className="flex gap-3">
          <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-foreground">{log.summary ?? log.action}</p>
            <p className="text-[11px] text-muted-foreground">
              {log.actor ?? "System"}
              {log.timestamp ? ` · ${formatDateTime(log.timestamp)}` : ""}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- helpers ---------- */

function calcTenure(iso: string | null | undefined): string {
  // The start date is hidden from people who can't see employment details.
  if (!iso) return "—";
  const start = new Date(iso);
  if (Number.isNaN(start.getTime())) return "—";
  const now = new Date();
  const years = now.getFullYear() - start.getFullYear();
  const months = now.getMonth() - start.getMonth();
  const total = years * 12 + months;
  const y = Math.floor(total / 12);
  const m = total % 12;
  if (y === 0) return `${m} month${m !== 1 ? "s" : ""}`;
  return `${y}y ${m}m`;
}

// Start date / birthday are date-only (@db.Date) — format without a timezone
// shift so they don't render as the previous day. See @/lib/date-only.
function formatDate(iso: string): string {
  return formatDateOnly(iso);
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-center">
      <Icon className={cn("mx-auto h-4 w-4", tone)} />
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function TimelineItem({ date, title, org, current }: { date: string; title: string; org: string; current?: boolean }) {
  return (
    <div className="flex gap-3">
      <div className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", current ? "bg-primary" : "bg-border")} />
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">{title}{org}</p>
          <span className="text-xs text-muted-foreground">{date}</span>
        </div>
        {current && <Badge variant="default" size="sm" className="mt-1">Current</Badge>}
      </div>
    </div>
  );
}

function CompRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}

/** Real base salary + real SalaryRevision history for this employee — no fabricated bonus/equity/review figures. */
function CompensationCard({ profile, annualSalary }: { profile: EmployeeProfile; annualSalary: string | null }) {
  const baseCurrency = useBaseCurrency();
  const { items } = useSalaryRevisions({ employeeId: profile.id });
  const revisions = items as SalaryRevision[];

  return (
    <>
      <CompRow label="Base salary" value={annualSalary ?? "—"} />
      {revisions.length === 0 ? (
        <p className="pt-1 text-xs text-muted-foreground">No salary revisions on record.</p>
      ) : (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Revision history</p>
          {revisions.map((r) => (
            <div key={r.id} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {formatDate(r.effectiveDate)}{r.reason ? ` · ${r.reason}` : ""}
              </span>
              <span className="font-medium tabular-nums text-foreground">
                {formatCurrency(r.salary, r.currencySymbol ?? baseCurrency.symbol)}
                {r.changePercent != null && (
                  <span className={cn("ml-1.5 text-xs", r.changePercent >= 0 ? "text-success" : "text-destructive")}>
                    {r.changePercent >= 0 ? "+" : ""}{r.changePercent}%
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
