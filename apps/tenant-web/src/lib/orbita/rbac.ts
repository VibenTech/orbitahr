"use client";

/* ================================================================== */
/* RBAC Core — Types, Module Catalog, Permission Resolution           */
/* ================================================================== */

export type Scope = "own" | "team" | "department" | "all";
export type FieldMode = "include" | "exclude" | "all";
export type ActionId = "view" | "create" | "edit" | "delete" | "approve" | "export" | "import";

export type FieldRule = {
  mode: FieldMode;
  list: string[];
};

export type Permission = {
  module: string;
  action: ActionId;
  scope: Scope;
  fields: FieldRule;
};

export type Role = {
  id: string;
  name: string;
  description: string;
  color: string;
  isSystem?: boolean;
  permissions: Permission[];
};

export type Position = {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
};

export type ModuleDef = {
  id: string;
  label: string;
  icon: string;
  fields: { id: string; label: string; sensitive?: boolean }[];
  /** Actions this module supports; omitted = every action in ACTIONS.
   *  Mirrors RBAC_MODULE_ACTIONS in packages/shared-types/src/rbacSeed.ts. */
  actions?: ActionId[];
};

/* ------------------------------------------------------------------ */
/* Actions catalog                                                     */
/* ------------------------------------------------------------------ */

export const ACTIONS: { id: ActionId; label: string; description: string }[] = [
  { id: "view", label: "View", description: "See records in this module" },
  { id: "create", label: "Create", description: "Add new records" },
  { id: "edit", label: "Edit", description: "Modify existing records" },
  { id: "delete", label: "Delete", description: "Remove records" },
  { id: "approve", label: "Approve", description: "Approve requests/workflows" },
  { id: "export", label: "Export", description: "Download data" },
  { id: "import", label: "Import", description: "Upload/import data" },
];

export const ACTION_MAP: Record<ActionId, string> = Object.fromEntries(
  ACTIONS.map((a) => [a.id, a.label]),
) as Record<ActionId, string>;

/* ------------------------------------------------------------------ */
/* Module catalog — every module + its fields                          */
/* ------------------------------------------------------------------ */

export const MODULES: ModuleDef[] = [
  {
    id: "asset",
    label: "Assets",
    icon: "Boxes",
    fields: [
      { id: "name", label: "Asset Name" },
      { id: "serial_no", label: "Serial Number" },
      { id: "assigned_date", label: "Assigned Date" },
      { id: "condition", label: "Condition" },
      { id: "value", label: "Value", sensitive: true },
      { id: "purchase_cost", label: "Purchase Cost", sensitive: true },
      { id: "vendor", label: "Vendor", sensitive: true },
      { id: "depreciation", label: "Depreciation", sensitive: true },
      { id: "location", label: "Location" },
      { id: "category", label: "Category" },
    ],
  },
  {
    id: "employee",
    label: "Employees",
    icon: "Users",
    fields: [
      { id: "name", label: "Name" },
      { id: "email", label: "Email" },
      { id: "department", label: "Department" },
      { id: "role", label: "Role" },
      { id: "status", label: "Status" },
      { id: "location", label: "Work Location" },
      { id: "manager", label: "Manager" },
      { id: "start_date", label: "Start Date" },
      { id: "salary", label: "Salary", sensitive: true },
      { id: "bank_details", label: "Bank Details", sensitive: true },
      { id: "birthday", label: "Birthday" },
      { id: "phone", label: "Phone", sensitive: true },
      { id: "address", label: "Home Address", sensitive: true },
      { id: "emergency_contact", label: "Emergency Contact", sensitive: true },
    ],
  },
  {
    id: "payroll",
    label: "Payroll",
    icon: "Wallet",
    fields: [
      { id: "base_salary", label: "Base Salary", sensitive: true },
      { id: "allowances", label: "Allowances", sensitive: true },
      { id: "bonus", label: "Bonus", sensitive: true },
      { id: "deductions", label: "Deductions", sensitive: true },
      { id: "net_pay", label: "Net Pay", sensitive: true },
      { id: "bank_account", label: "Bank Account", sensitive: true },
      { id: "tax_id", label: "Tax ID", sensitive: true },
      { id: "period", label: "Period" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "leave",
    label: "Leave",
    icon: "CalendarDays",
    fields: [
      { id: "type", label: "Leave Type" },
      { id: "start_date", label: "Start Date" },
      { id: "end_date", label: "End Date" },
      { id: "days", label: "Days" },
      // Can carry medical/personal detail (sick leave), so it's field-gated the
      // same way expense's receipt and payroll's bank_account are.
      { id: "reason", label: "Reason", sensitive: true },
      { id: "document", label: "Supporting Document", sensitive: true },
      { id: "approver", label: "Approver" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "expense",
    label: "Expenses",
    icon: "Receipt",
    fields: [
      { id: "category", label: "Category" },
      { id: "amount", label: "Amount", sensitive: true },
      { id: "date", label: "Date" },
      { id: "merchant", label: "Merchant" },
      { id: "description", label: "Description" },
      { id: "receipt", label: "Receipt" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "attendance",
    label: "Attendance",
    icon: "Clock",
    fields: [
      { id: "check_in", label: "Check-in" },
      { id: "check_out", label: "Check-out" },
      { id: "hours", label: "Hours" },
      { id: "source", label: "Source" },
      { id: "status", label: "Status" },
      { id: "overtime", label: "Overtime", sensitive: true },
    ],
  },
  {
    // Self-service clock-in/out/breaks. Separate from attendance:create, which
    // lets HR record attendance for anyone — so managing attendance doesn't
    // put a punch clock on an admin's dashboard.
    id: "time-clock",
    label: "Time Clock",
    icon: "Timer",
    fields: [],
    actions: ["create"],
  },
  {
    id: "performance",
    label: "Performance",
    icon: "TrendingUp",
    fields: [
      { id: "score", label: "Score", sensitive: true },
      { id: "review_cycle", label: "Review Cycle" },
      { id: "okrs", label: "OKRs" },
      { id: "feedback", label: "Feedback", sensitive: true },
      { id: "rating", label: "Rating", sensitive: true },
      { id: "reviewer", label: "Reviewer" },
    ],
  },
  {
    id: "document",
    label: "Documents",
    icon: "FileText",
    fields: [
      { id: "name", label: "Name" },
      { id: "folder", label: "Folder" },
      { id: "owner", label: "Owner" },
      { id: "visibility", label: "Visibility" },
      { id: "tags", label: "Tags" },
      { id: "uploaded_date", label: "Uploaded Date" },
      { id: "content", label: "Content", sensitive: true },
      { id: "signature_status", label: "Signature Status" },
      { id: "category", label: "Category", sensitive: true },
      { id: "expiry_date", label: "Expiry Date", sensitive: true },
      { id: "is_verified", label: "Verification Status", sensitive: true },
    ],
  },
  {
    id: "compliance",
    label: "Compliance",
    icon: "ShieldCheck",
    fields: [
      { id: "policy", label: "Policy" },
      { id: "version", label: "Version" },
      { id: "effective_date", label: "Effective Date" },
      { id: "acknowledged", label: "Acknowledged %" },
      { id: "owner", label: "Owner" },
      { id: "findings", label: "Audit Findings", sensitive: true },
    ],
  },
  {
    id: "job",
    label: "Jobs",
    icon: "Briefcase",
    fields: [
      { id: "title", label: "Title" },
      { id: "department", label: "Department" },
      { id: "location", label: "Location" },
      { id: "openings", label: "Openings" },
      { id: "salary_range", label: "Salary Range", sensitive: true },
      { id: "applicants", label: "Applicants" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "LayoutDashboard",
    fields: [
      { id: "widgets", label: "Widgets" },
      { id: "role_config", label: "Role Configuration", sensitive: true },
    ],
  },
  {
    id: "team",
    label: "Team",
    icon: "UsersRound",
    fields: [
      { id: "member", label: "Member" },
      { id: "role", label: "Role" },
      { id: "department", label: "Department" },
      { id: "status", label: "Status" },
      { id: "employmentType", label: "Employment Type" },
      { id: "startDate", label: "Start Date" },
    ],
  },
  {
    id: "org-chart",
    label: "Org Chart",
    icon: "Network",
    fields: [
      { id: "name", label: "Name" },
      { id: "title", label: "Title" },
      { id: "department", label: "Department" },
      { id: "manager", label: "Manager" },
      { id: "reports", label: "Direct Reports" },
    ],
  },
  {
    id: "onboarding",
    label: "Onboarding",
    icon: "LogIn",
    fields: [
      { id: "employee", label: "Employee" },
      { id: "role", label: "Role" },
      { id: "start_date", label: "Start Date" },
      { id: "progress", label: "Progress" },
      { id: "tasks", label: "Tasks" },
      { id: "stage", label: "Stage" },
    ],
  },
  {
    id: "offboarding",
    label: "Offboarding",
    icon: "LogOut",
    fields: [
      { id: "employee", label: "Employee" },
      { id: "exit_date", label: "Exit Date" },
      { id: "reason", label: "Reason", sensitive: true },
      { id: "checklist", label: "Checklist" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "biometric",
    label: "Biometric",
    icon: "Fingerprint",
    fields: [
      { id: "device_name", label: "Device Name" },
      { id: "location", label: "Location" },
      { id: "model", label: "Model" },
      { id: "status", label: "Status" },
      { id: "last_sync", label: "Last Sync" },
      { id: "enrolled_count", label: "Enrolled Count" },
    ],
  },
  {
    id: "overtime",
    label: "Overtime",
    icon: "Timer",
    fields: [
      { id: "employee", label: "Employee" },
      { id: "date", label: "Date" },
      { id: "hours", label: "Hours" },
      { id: "rate", label: "Rate" },
      { id: "amount", label: "Amount", sensitive: true },
      { id: "reason", label: "Reason" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "schedules",
    label: "Schedules",
    icon: "CalendarClock",
    fields: [
      { id: "shift_name", label: "Shift Name" },
      { id: "start_time", label: "Start Time" },
      { id: "end_time", label: "End Time" },
      { id: "employee", label: "Employee" },
      { id: "recurrence", label: "Recurrence" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "leave-encashment",
    label: "Leave Encashment",
    icon: "Banknote",
    fields: [
      { id: "employee", label: "Employee" },
      { id: "leave_type", label: "Leave Type" },
      { id: "days", label: "Days" },
      { id: "rate", label: "Rate/Day", sensitive: true },
      { id: "amount", label: "Amount", sensitive: true },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "benefits",
    label: "Benefits",
    icon: "HeartHandshake",
    fields: [
      { id: "plan_name", label: "Plan Name" },
      { id: "provider", label: "Provider" },
      { id: "tier", label: "Tier" },
      { id: "premium", label: "Premium", sensitive: true },
      { id: "coverage", label: "Coverage" },
      { id: "enrolled", label: "Enrolled Count" },
    ],
  },
  {
    id: "wellness",
    label: "Wellness",
    icon: "HeartPulse",
    fields: [
      { id: "program_name", label: "Program Name" },
      { id: "type", label: "Type" },
      { id: "participants", label: "Participants" },
      { id: "score", label: "Score" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "succession",
    label: "Succession Planning",
    icon: "GitBranch",
    fields: [
      { id: "role", label: "Key Role" },
      { id: "holder", label: "Current Holder" },
      { id: "successor", label: "Successor" },
      { id: "readiness", label: "Readiness" },
      { id: "risk", label: "Risk Level", sensitive: true },
    ],
  },
  {
    id: "workforce",
    label: "Workforce Planning",
    icon: "LineChart",
    fields: [
      { id: "department", label: "Department" },
      { id: "current_hc", label: "Current Headcount" },
      { id: "planned_hc", label: "Planned Headcount" },
      { id: "open_reqs", label: "Open Reqs" },
      { id: "budget", label: "Budget", sensitive: true },
    ],
  },
  {
    id: "team-pulse",
    label: "Team Pulse",
    icon: "Activity",
    fields: [
      { id: "score", label: "Engagement Score", sensitive: true },
      { id: "category", label: "Category" },
      { id: "sentiment", label: "Sentiment" },
      { id: "comments", label: "Comments", sensitive: true },
      { id: "department", label: "Department" },
    ],
  },
  {
    id: "recognition",
    label: "Recognition",
    icon: "Award",
    fields: [
      { id: "giver", label: "Giver" },
      { id: "recipient", label: "Recipient" },
      { id: "badge", label: "Badge" },
      { id: "message", label: "Message" },
      { id: "points", label: "Points", sensitive: true },
      { id: "date", label: "Date" },
    ],
  },
  {
    id: "disciplinary",
    label: "Disciplinary",
    icon: "Gavel",
    fields: [
      { id: "case_id", label: "Case ID" },
      { id: "employee", label: "Employee" },
      { id: "type", label: "Type", sensitive: true },
      { id: "severity", label: "Severity", sensitive: true },
      { id: "status", label: "Status" },
      { id: "investigator", label: "Investigator" },
    ],
  },
  {
    id: "interviews",
    label: "Interviews",
    icon: "Video",
    fields: [
      { id: "candidate", label: "Candidate" },
      { id: "role", label: "Role" },
      { id: "type", label: "Interview Type" },
      { id: "date", label: "Date" },
      { id: "interviewers", label: "Interviewers" },
      { id: "rating", label: "Rating", sensitive: true },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    icon: "FolderKanban",
    fields: [
      { id: "name", label: "Project Name" },
      { id: "client", label: "Client/Team" },
      { id: "owner", label: "Owner" },
      { id: "status", label: "Status" },
      { id: "progress", label: "Progress" },
      { id: "start_date", label: "Start Date" },
      { id: "due_date", label: "Due Date" },
      { id: "budget", label: "Budget", sensitive: true },
    ],
  },
  {
    id: "communication",
    label: "Communication",
    icon: "MessageSquare",
    fields: [
      { id: "channel", label: "Channel" },
      { id: "members", label: "Members" },
      { id: "messages", label: "Message Count" },
      { id: "last_message", label: "Last Message" },
    ],
  },
  {
    id: "announcements",
    label: "Announcements",
    icon: "Megaphone",
    fields: [
      { id: "title", label: "Title" },
      { id: "category", label: "Category" },
      { id: "audience", label: "Audience" },
      { id: "body", label: "Body" },
      { id: "views", label: "Views" },
      { id: "reactions", label: "Reactions" },
      { id: "status", label: "Status" },
    ],
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: "BarChart3",
    fields: [
      { id: "metric", label: "Metric" },
      { id: "value", label: "Value" },
      { id: "trend", label: "Trend" },
      { id: "department", label: "Department" },
      { id: "period", label: "Period" },
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: "Bell",
    fields: [
      { id: "title", label: "Title" },
      { id: "body", label: "Body" },
      { id: "category", label: "Category" },
      { id: "time", label: "Time" },
      { id: "read", label: "Read Status" },
    ],
  },
  {
    id: "audit-logs",
    label: "Audit Logs",
    icon: "ScrollText",
    fields: [
      { id: "timestamp", label: "Timestamp" },
      { id: "actor", label: "Actor" },
      { id: "action", label: "Action" },
      { id: "resource", label: "Resource" },
      { id: "ip", label: "IP Address", sensitive: true },
      { id: "severity", label: "Severity" },
      { id: "summary", label: "Summary" },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    icon: "Settings",
    fields: [
      { id: "section", label: "Section" },
      { id: "key", label: "Setting Key" },
      { id: "value", label: "Setting Value", sensitive: true },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    icon: "Building2",
    fields: [
      { id: "name", label: "Name" },
      { id: "description", label: "Description" },
      { id: "timezone", label: "Timezone" },
    ],
  },
];

export const MODULE_MAP: Record<string, ModuleDef> = Object.fromEntries(
  MODULES.map((m) => [m.id, m]),
);

/** Whether a module exposes an action at all (e.g. Time Clock is create-only). */
export function moduleSupportsAction(moduleId: string, action: ActionId): boolean {
  const allowed = MODULE_MAP[moduleId]?.actions;
  return !allowed || allowed.includes(action);
}

export function getModuleFields(moduleId: string): string[] {
  return MODULE_MAP[moduleId]?.fields.map((f) => f.id) ?? [];
}

export function getFieldLabel(moduleId: string, fieldId: string): string {
  const m = MODULE_MAP[moduleId];
  return m?.fields.find((f) => f.id === fieldId)?.label ?? fieldId;
}

export function isFieldSensitive(moduleId: string, fieldId: string): boolean {
  const m = MODULE_MAP[moduleId];
  return m?.fields.find((f) => f.id === fieldId)?.sensitive ?? false;
}

/* ------------------------------------------------------------------ */
/* Permission resolution                                               */
/* ------------------------------------------------------------------ */

export type EffectivePermission = {
  allowed: boolean;
  scope: Scope;
  visibleFields: string[];
  hiddenFields: string[];
  /** the most permissive field mode that applies */
  fieldMode: FieldMode;
};

const SCOPE_RANK: Record<Scope, number> = { own: 1, team: 2, department: 3, all: 4 };

function maxScope(a: Scope, b: Scope): Scope {
  return SCOPE_RANK[a] >= SCOPE_RANK[b] ? a : b;
}

/**
 * Merge a set of permissions for the same module+action into one effective permission.
 * - allowed if ANY grant exists
 * - scope = most permissive (all > team > own)
 * - fields: if ANY grant has mode "all" → all fields. Otherwise:
 *     - collect all "include" lists (union)
 *     - collect all "exclude" lists (union)
 *     - if there are includes AND no all → visible = union of includes minus excludes
 *     - if only excludes → visible = all fields minus excludes
 *     - if neither → visible = all (treat no field rule as "all")
 */
export function resolvePermissions(
  perms: Permission[],
  moduleId: string,
  action: ActionId,
): EffectivePermission {
  const matching = perms.filter((p) => p.module === moduleId && p.action === action);
  const allFields = getModuleFields(moduleId);

  if (matching.length === 0) {
    return {
      allowed: false,
      scope: "own",
      visibleFields: [],
      hiddenFields: allFields,
      fieldMode: "all",
    };
  }

  // scope = most permissive
  const scope = matching.reduce<Scope>(
    (acc, p) => maxScope(acc, p.scope),
    "own",
  );

  // field resolution — merge all matching permissions
  // "exclude" always restricts (even if "all" also present) — safer for sensitive data
  // "include" restricts to only listed fields
  // if BOTH include and exclude present, includes win (more restrictive) then excludes further filter
  const includes = new Set<string>();
  const excludes = new Set<string>();
  let hasInclude = false;
  let hasExclude = false;

  for (const p of matching) {
    if (p.fields.mode === "include") {
      hasInclude = true;
      p.fields.list.forEach((f) => includes.add(f));
    } else if (p.fields.mode === "exclude") {
      hasExclude = true;
      p.fields.list.forEach((f) => excludes.add(f));
    }
  }

  let visibleFields: string[];
  let fieldMode: FieldMode;

  if (hasInclude) {
    // include is most restrictive — only listed fields, minus any excludes
    const base = allFields.filter((f) => includes.has(f));
    visibleFields = base.filter((f) => !excludes.has(f));
    fieldMode = "include";
  } else if (hasExclude) {
    // exclude hides listed fields from the full set
    visibleFields = allFields.filter((f) => !excludes.has(f));
    fieldMode = "exclude";
  } else {
    // no include, no exclude — all visible (hasAll or no field rules)
    visibleFields = allFields;
    fieldMode = "all";
  }

  const hiddenFields = allFields.filter((f) => !visibleFields.includes(f));

  return { allowed: true, scope, visibleFields, hiddenFields, fieldMode };
}

/* ------------------------------------------------------------------ */
/* Default permission templates                                        */
/* ------------------------------------------------------------------ */

export function allPermissions(): Permission[] {
  return MODULES.flatMap((m) =>
    ACTIONS.filter((a) => moduleSupportsAction(m.id, a.id)).map((a) => ({
      module: m.id,
      action: a.id,
      scope: "all" as Scope,
      fields: { mode: "all" as FieldMode, list: [] },
    })),
  );
}

export function viewAllPermissions(): Permission[] {
  return MODULES.flatMap((m) =>
    ACTIONS.filter((a) => (a.id === "view" || a.id === "export") && moduleSupportsAction(m.id, a.id)).map((a) => ({
      module: m.id,
      action: a.id,
      scope: "all" as Scope,
      fields: { mode: "all" as FieldMode, list: [] },
    })),
  );
}

export function noPermissions(): Permission[] {
  return [];
}
