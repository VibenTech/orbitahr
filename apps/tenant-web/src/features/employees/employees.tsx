"use client";


import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { EmployeeAvatar, EmployeeAvatarGroup } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Users, UserPlus, UserCheck, Plane, Cake, Upload, Download,
  FileSpreadsheet, FileText, ChevronDown, Info,
  Mail, MapPin, Building2, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { openEmployeeImport } from "@/components/shell/employee-import-sheet";
import { exportEmployees } from "@/lib/employee-io";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions, RowActions, type RowMenuItem } from "@/components/shared/row-actions";
import { FilterPopover } from "@/components/shared/filter-popover";
import { openEmployeeProfile } from "@/components/shell/employee-profile-sheet";
import { toast } from "sonner";
import { useDepartments, useEmployeeDirectory } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { formatCurrency } from "@/lib/format-currency";
import { formatDateOnly } from "@/lib/date-only";
import type { Employee, EmployeeStatus } from "@/types";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { useCan, useCanExport } from "@/hooks/use-permission";

const DEPT_TONE: Record<string, string> = {
  Engineering: "bg-primary/10 text-primary",
  Sales: "bg-success/10 text-success",
  Design: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  Operations: "bg-info/10 text-info",
  People: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  Finance: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

const FALLBACK_TONES = [
  "bg-primary/10 text-primary",
  "bg-success/10 text-success",
  "bg-info/10 text-info",
  "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
];

export function getDeptTone(deptName?: string | null): string {
  if (!deptName) return "bg-secondary text-secondary-foreground";
  if (DEPT_TONE[deptName]) return DEPT_TONE[deptName];
  let hash = 0;
  for (let i = 0; i < deptName.length; i++) {
    hash = (hash << 5) - hash + deptName.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % FALLBACK_TONES.length;
  return FALLBACK_TONES[index];
}

const STATUS_TONE: Record<EmployeeStatus, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  active: "success",
  "on-leave": "warning",
  notice: "destructive",
  onboarding: "info",
  offboarding: "destructive",
  terminated: "secondary",
};

const STATUS_LABEL: Record<EmployeeStatus, string> = {
  active: "Active",
  "on-leave": "On Leave",
  notice: "On Notice",
  onboarding: "Onboarding",
  offboarding: "Offboarding",
  terminated: "Terminated",
};

export function EmployeesModule() {
  const canExport = useCanExport("employee");
  // ─── TanStack Query data ────────────────────────────────────
  const { items: employees, total, truncated, isLoading, isError, refetch } = useEmployeeDirectory();
  const baseCurrency = useBaseCurrency();
  const canCreateEmployees = useCan("employee", "create");
  const canDeleteEmployees = useCan("employee", "delete");
  const [deptFilter, setDeptFilter] = React.useState<string[]>([]);

  const filtered = React.useMemo(
    () =>
      deptFilter.length === 0
        ? employees
        : employees.filter((e) => deptFilter.includes(e.department)),
    [employees, deptFilter],
  );

  // Department filter options derived from live data
  const deptOptions = React.useMemo(() => {
    const names = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();
    return names.map((name) => ({ label: name as string, value: name as string }));
  }, [employees]);

  // Export the currently filtered employees (respects the department filter).
  const handleExport = React.useCallback(
    (format: "csv" | "xlsx") => {
      if (filtered.length === 0) {
        toast.error("No employees to export");
        return;
      }
      exportEmployees(filtered, format);
      toast.success(`Exported ${filtered.length} employee${filtered.length === 1 ? "" : "s"} as ${format.toUpperCase()}`);
    },
    [filtered],
  );

  // ─── KPI stats (computed from live data) ────────────────────
  const activeCount = employees.filter((e) => e.status === "active").length;
  const onLeaveCount = employees.filter((e) => e.status === "on-leave").length;
  const onboardingCount = employees.filter((e) => e.status === "onboarding").length;

  // ─── Columns (aligned with production schema) ────────────────
  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[260px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} src={r.avatarUrl ?? undefined} size="sm" status={r.status === "active" ? "online" : r.status === "on-leave" ? "away" : r.status === "notice" ? "offline" : "busy"} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-foreground" title={r.name}>{r.name}</p>
            <p className="truncate text-[11px] text-muted-foreground" title={r.email}>{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      sortValue: (r) => r.department,
      cell: (r) => (
        <span className={cn("inline-flex min-w-0 max-w-full truncate items-center rounded-md px-2 py-0.5 text-[11px] font-medium", getDeptTone(r.department))} title={r.department}>
          {r.department}
        </span>
      ),
    },
    {
      key: "role",
      header: "Job Title",
      sortValue: (r) => r.role ?? "",
      cell: (r) => <span className="text-[13px] text-foreground">{r.role}</span>,
    },
    {
      key: "employmentType",
      header: "Type",
      sortValue: (r) => r.employmentType ?? "FULL_TIME",
      cell: (r) => (
        <Badge variant="secondary" size="sm">
          {(r.employmentType ?? "FULL_TIME").replace("_", " ").toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "jobType",
      header: "Work Mode",
      sortValue: (r) => r.jobType ?? "ONSITE",
      cell: (r) => (
        <span className="text-[12px] text-muted-foreground capitalize">
          {(r.jobType ?? "ONSITE").toLowerCase()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status]} dot>{STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "location",
      header: "Location",
      sortValue: (r) => r.location ?? "",
      cell: (r) => (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <MapPin className="h-3 w-3" /> {r.location ?? "—"}
        </span>
      ),
    },
    {
      key: "manager",
      header: "Manager",
      sortValue: (r) => r.manager ?? "",
      cell: (r) =>
        r.manager ? (
          <div className="flex items-center gap-1.5">
            <EmployeeAvatar name={r.manager} size="xs" />
            <span className="text-[13px] text-muted-foreground">{r.manager}</span>
          </div>
        ) : (
          <span className="text-[13px] text-muted-foreground">—</span>
        ),
    },
    {
      key: "hireDate",
      header: "Hire Date",
      sortValue: (r) => r.hireDate ?? r.startDate,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{formatDateOnly(r.hireDate ?? r.startDate)}</span>,
    },
    {
      key: "salary",
      header: "Salary",
      align: "right",
      sortValue: (r) => r.basicSalary ?? r.salary ?? 0,
      cell: (r) => (
        <div className="text-right">
          <span className="tabular-nums text-[13px] font-medium text-foreground">
            {formatCurrency(r.basicSalary ?? r.salary, r.currencySymbol ?? baseCurrency.symbol)}
          </span>
          {r.salary != null && r.basicSalary != null && (
            <p className="text-[10px] text-muted-foreground">{formatCurrency(r.salary, r.currencySymbol ?? baseCurrency.symbol)}/yr</p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="employees" module="employee"
            id={r.id}
            name={r.name}
            editActionId="create-employee"
            onView={() => openEmployeeProfile(r)}
          />
        </div>
      ),
    },
  ];

  const deptToolbar = (
    <FilterPopover
      label="Department"
      options={deptOptions}
      selected={deptFilter}
      onChange={setDeptFilter}
    />
  );

  const bulkActions = [
    ...(canExport ? [{ label: "Export", onClick: (rows: Employee[]) => { exportEmployees(rows, "xlsx"); toast.success(`Exported ${rows.length} employee${rows.length === 1 ? "" : "s"}`); } }] : []),
    ...(canDeleteEmployees ? [{
      label: "Delete",
      variant: "destructive" as const,
      onClick: (rows: Employee[]) => {
        openConfirm({
          title: `Delete ${rows.length} employee${rows.length === 1 ? "" : "s"}?`,
          description: "This soft-deletes the selected employees. You can restore them later.",
          tone: "destructive",
          confirmLabel: "Delete",
          onConfirm: () => performBulkDelete("employees", rows.map((r) => r.id)).catch(() => undefined),
        });
      },
    }] : []),
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="Employees"
        description={`${total || employees.length} employees across ${deptOptions.length} ${deptOptions.length === 1 ? "department" : "departments"}`}
        icon={<Users className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Employees" }]}
        actions={
          <React.Fragment>
            {canCreateEmployees && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openEmployeeImport()}>
                <Upload className="h-4 w-4" /> Import
              </Button>
            )}
            {canExport && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Download className="h-4 w-4" /> Export <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("xlsx")} className="gap-2">
                  <FileSpreadsheet className="h-4 w-4" /> Export as Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("csv")} className="gap-2">
                  <FileText className="h-4 w-4" /> Export as CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            )}
            {canCreateEmployees && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-employee")}>
                <UserPlus className="h-4 w-4" /> Add employee
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* The directory loads every page, so this only fires for workspaces past
          the 10,000-employee safety ceiling — but when it does, say so rather
          than quietly dropping the tail of the alphabet. */}
      {truncated && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[13px] text-foreground">
          <Info className="h-4 w-4 shrink-0 text-warning" />
          Showing {employees.length.toLocaleString()} of {total.toLocaleString()} employees. Use search or the department filter to narrow the list.
        </div>
      )}

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Employees" value={employees.length} icon={Users} tone="primary" />
        <StatCard label="Active" value={activeCount} icon={UserCheck} tone="success" />
        <StatCard label="On Leave" value={onLeaveCount} icon={Plane} tone="warning" />
        <StatCard label="Onboarding" value={onboardingCount} icon={Sparkles} tone="info" />
      </div>

      <Tabs defaultValue="all" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="all">All <Badge variant="secondary" size="sm" className="ml-1">{employees.length}</Badge></TabsTrigger>
          <TabsTrigger value="directory">Directory</TabsTrigger>
          <TabsTrigger value="dept">By Department</TabsTrigger>
          <TabsTrigger value="onboarding">Onboarding <Badge variant="info" size="sm" className="ml-1">{onboardingCount}</Badge></TabsTrigger>
          <TabsTrigger value="dob">DOB this month</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No employees found"
              description={
                canCreateEmployees
                  ? "Try adjusting your filters or add a new employee to get started."
                  : "Try adjusting your filters — no employees match."
              }
              {...(canCreateEmployees
                ? { primaryLabel: "Add employee", primaryAction: () => openActionById("create-employee") }
                : {})}
            />
          ) : (
            <DataTable
              columns={columns}
              data={filtered}
              isError={isError}
              onRetry={refetch}
              getRowId={(r) => r.id}
              onRowClick={(r) => openEmployeeProfile(r)}
              searchKeys={["name", "email", "role", "manager", "location", "department"]}
              searchPlaceholder="Search employees by name, role, manager…"
              pageSize={10}
              defaultSort={{ key: "name", dir: "asc" }}
              toolbar={deptToolbar}
              bulkActions={bulkActions}
            />
          )}
        </TabsContent>

        <TabsContent value="directory">
          <DirectoryGrid employees={filtered} onView={(e) => openEmployeeProfile(e)} />
        </TabsContent>

        <TabsContent value="dept">
          <ByDepartmentGrid employees={filtered} />
        </TabsContent>

        <TabsContent value="onboarding">
          <OnboardingList employees={filtered} onView={(e) => openEmployeeProfile(e)} />
        </TabsContent>

        <TabsContent value="dob">
          <DobList employees={filtered} onView={(e) => openEmployeeProfile(e)} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function DirectoryGrid({ employees, onView }: { employees: Employee[]; onView: (e: Employee) => void }) {
  if (employees.length === 0) {
    return <EmptyState icon={Users} title="No employees" description="No employees match your current filters." />;
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {employees.map((e) => (
        <Card key={e.id} interactive className="p-4" >
          <div onClick={() => onView(e)}>
            <div className="flex items-start gap-3">
              <Avatar name={e.name} src={e.avatarUrl ?? undefined} size="md" status={e.status === "active" ? "online" : "away"} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{e.name}</p>
                <p className="truncate text-[12px] text-muted-foreground">{e.role}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge variant={STATUS_TONE[e.status]} size="sm" dot>{STATUS_LABEL[e.status]}</Badge>
                  <span className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-medium", getDeptTone(e.department))}>{e.department}</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {e.location}</span>
              <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {e.email.split("@")[0]}</span>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ByDepartmentGrid({ employees }: { employees: Employee[] }) {
  const depts = React.useMemo(() => {
    const map = new Map<string, Employee[]>();
    for (const e of employees) {
      if (!map.has(e.department)) map.set(e.department, []);
      map.get(e.department)!.push(e);
    }
    return Array.from(map.entries()).map(([name, members]) => ({ name, members }));
  }, [employees]);
  const { items: departments } = useDepartments();
  const headOf = new Map(departments.map((d) => [d.name, d.head]));

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {depts.map(({ name, members }) => (
        <Card key={name}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", getDeptTone(name))}>
                  <Building2 className="h-4 w-4" />
                </span>
                <CardTitle className="text-sm">{name}</CardTitle>
              </div>
              <Badge variant="secondary" size="sm">{members.length}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <EmployeeAvatarGroup names={members.slice(0, 5).map((m) => ({ name: m.name, src: m.avatarUrl ?? undefined }))} max={5} />
            <p className="mt-2 text-[12px] text-muted-foreground">Lead: {headOf.get(name) ?? "—"}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function OnboardingList({ employees, onView }: { employees: Employee[]; onView: (e: Employee) => void }) {
  const onboarding = employees.filter((e) => e.status === "onboarding");
  if (onboarding.length === 0) {
    return <EmptyState icon={Sparkles} title="No onboarding employees" description="New hires in onboarding will appear here." />;
  }
  return <DirectoryGrid employees={onboarding} onView={onView} />;
}

function DobList({ employees, onView }: { employees: Employee[]; onView: (e: Employee) => void }) {
  const month = String(new Date().getMonth() + 1).padStart(2, "0");
  // Dates of birth are calendar days ("YYYY-MM-DD…"), so compare the text, not a local Date.
  const dobEmployees = employees
    .filter((e) => e.status !== "terminated" && e.birthday?.slice(5, 7) === month)
    .sort((a, b) => (a.birthday ?? "").slice(8, 10).localeCompare((b.birthday ?? "").slice(8, 10)));
  if (dobEmployees.length === 0) {
    return <EmptyState icon={Cake} title="No birthdays this month" description="Employee birthdays will appear here when available." />;
  }
  return <DirectoryGrid employees={dobEmployees} onView={onView} />;
}
