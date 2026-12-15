"use client";

import type { ActionDef } from "./modal-store";
import { openAction } from "./modal-store";
import { exportRowsToCsv, type CsvColumn } from "@/lib/csv-export";
import {
  UserPlus,
  UserCheck,
  CalendarDays,
  Receipt,
  Briefcase,
  Megaphone,
  Wallet,
  Boxes,
  Upload,
  FileText,
  Award,
  FolderKanban,
  Clock,
  Banknote,
  Video,
  Users,
  LayoutTemplate,
  HeartPulse,
  ShieldCheck,
  Shield,
  Gift,
  TrendingUp,
  Bell,
  Fingerprint,
  HeartHandshake,
  GitBranch,
  LineChart,
  Activity,
  Gavel,
  LogOut,
  LogIn,
  Tag,
  BookOpen,
  CalendarClock,
  Target,
  FolderPlus,
  FileType,
  type LucideIcon,
  Scale,
} from "lucide-react";

// Common option sets. Department/leave-type/expense-category pickers now pull
// live records from the tenant DB via each field's `optionsSource` (resolved in
// modal-host.tsx) — the old hardcoded DEPTS/LEAVE_TYPES/EXPENSE_CATS mock lists
// were dead and have been removed.
const PRIORITY = [
  { label: "Low", value: "LOW" },
  { label: "Medium", value: "MEDIUM" },
  { label: "High", value: "HIGH" },
  { label: "Urgent", value: "URGENT" },
];

const ONE_ON_ONE_FIELDS: ActionDef["fields"] = [
  { name: "date", label: "Date", type: "date", required: true },
  { name: "time", label: "Time", type: "time", placeholder: "10:30", helper: "Defaults to 09:00" },
  { name: "durationMinutes", label: "Duration", type: "select", options: [
    { label: "15 minutes", value: "15" },
    { label: "30 minutes", value: "30" },
    { label: "45 minutes", value: "45" },
    { label: "60 minutes", value: "60" },
  ], default: "30" },
  { name: "location", label: "Location", type: "text", placeholder: "Zoom · Room 4 · Coffee" },
  { name: "meetingLink", label: "Meeting link", type: "text", placeholder: "https://meet.google.com/…", colSpan: 2 },
  { name: "agenda", label: "Agenda", type: "textarea", placeholder: "Topics to cover…", colSpan: 2, rows: 3 },
];

export const ACTION_REGISTRY: Record<string, ActionDef> = {
  // ─── People ────────────────────────────────────────────────
  "create-employee": {
    id: "create-employee",
    module: "employee",
    title: "Add New Employee",
    description: "Create a new employee record and start onboarding.",
    icon: UserPlus,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Create employee",
    steps: [
      {
        title: "Personal Information",
        description: "Basic identity and contact details",
        fields: [
          { name: "firstName", label: "First name", type: "text", placeholder: "Sarah", required: true },
          { name: "lastName", label: "Last name", type: "text", placeholder: "Chen", required: true },
          { name: "email", label: "Work email", type: "email", placeholder: "sarah.chen@orbitahr.com", required: true, colSpan: 2 },
          { name: "phone", label: "Phone", type: "tel", placeholder: "+1 (415) 555-0100", required: true },
          { name: "dateOfBirth", label: "Date of birth", type: "date", dateMax: "today" },
          // Private home address — governed by the sensitive "Home Address"
          // catalog field. Distinct from `location` (Employment step), which is
          // the work location shown in the company directory.
          { name: "address", label: "Home address", type: "text", placeholder: "742 Evergreen Terrace", colSpan: 2, catalogField: "address", helper: "Private — only roles granted the Home Address field can see this" },
          { name: "country", label: "Country", type: "select", optionsSource: "countries", placeholder: "Select country" },
          { name: "city", label: "City", type: "select", optionsSource: "cities", placeholder: "Select country first", helper: "Choose a country to see its cities" },
          { name: "bio", label: "Bio", type: "textarea", placeholder: "Short bio...", colSpan: 2, rows: 2 },
        ],
      },
      {
        title: "Employment Details",
        description: "Role, department, and employment type",
        fields: [
          { name: "departmentId", label: "Department", type: "select", optionsSource: "departments", required: true },
          { name: "role", label: "Job title", type: "text", placeholder: "Senior Engineer", required: true },
          { name: "positionId", label: "Position", type: "select", optionsSource: "positions" },
          { name: "managerId", label: "Reports to", type: "select", optionsSource: "managers" },
          { name: "employmentType", label: "Employment type", type: "select", options: [
            { label: "Full-time", value: "FULL_TIME" },
            { label: "Part-time", value: "PART_TIME" },
            { label: "Contractor", value: "CONTRACT" },
            { label: "Intern", value: "INTERN" },
          ], required: true, default: "FULL_TIME" },
          { name: "jobType", label: "Work mode", type: "select", options: [
            { label: "On-site", value: "ONSITE" },
            { label: "Remote", value: "REMOTE" },
            { label: "Hybrid", value: "HYBRID" },
          ], default: "HYBRID" },
          { name: "workingHours", label: "Working hours/week", type: "number", default: 40, min: 1, max: 60 },
          // Work location — this is what the directory shows. The home address
          // lives on the Personal Information step.
          { name: "location", label: "Work location", type: "text", placeholder: "San Francisco, US", required: true, catalogField: "location", helper: "Shown in the company directory" },
          { name: "startDate", label: "Start date", type: "date", required: true, dateMin: { field: "dateOfBirth", label: "Date of birth", inclusive: false } },
          { name: "probationEndDate", label: "Probation end date", type: "date", dateMin: { field: "startDate", label: "Start date", inclusive: true } },
          { name: "contractEndDate", label: "Contract end date", type: "date", dateMin: { field: "startDate", label: "Start date", inclusive: true } },
        ],
      },
      {
        title: "Account & Access",
        description: "Give this employee a login and assign their role",
        fields: [
          { name: "roleId", label: "Role", type: "select", optionsSource: "roles", helper: "Determines what this employee can access" },
          { name: "password", label: "Set a password", type: "password", placeholder: "Leave blank to set later", helper: "Optional — you can set or reset it anytime from the employee's profile", colSpan: 2 },
        ],
      },
      {
        title: "Compensation",
        description: "Salary, currency, and banking details",
        fields: [
          { name: "basicSalary", label: "Monthly base salary", type: "number", min: 0, placeholder: "7916", catalogField: "salary",
            helper: "Optional — leave blank to keep this employee out of payroll runs" },
          { name: "salary", label: "Annual salary", type: "computed", computeFrom: "basicSalary",
            // null (not undefined) when blank: undefined is dropped from the JSON
            // payload, while null tells the API to clear an existing salary.
            compute: (monthly) => (monthly === "" || monthly === undefined || monthly === null ? null : Number(monthly) * 12),
            helper: "Auto-calculated" },
          { name: "currency", label: "Currency", type: "select", optionsSource: "currencies" },
          { name: "bankName", label: "Bank name", type: "text", placeholder: "Chase", catalogField: "bank_details" },
          { name: "bankAccountNumber", label: "Bank account number", type: "text", placeholder: "****4521", catalogField: "bank_details" },
          { name: "bankBranchCode", label: "Bank branch code", type: "text", placeholder: "SF-001", catalogField: "bank_details" },
        ],
      },
      {
        title: "Emergency & Biometric",
        description: "Emergency contact and biometric enrollment",
        fields: [
          { name: "emergencyContactName", label: "Emergency contact name", type: "text", placeholder: "Jane Doe", catalogField: "emergency_contact" },
          { name: "emergencyContactPhone", label: "Emergency contact phone", type: "tel", placeholder: "+1 (415) 555-0100", catalogField: "emergency_contact" },
          { name: "emergencyContactRelation", label: "Relationship", type: "select", catalogField: "emergency_contact", options: [
            { label: "Spouse", value: "spouse" },
            { label: "Parent", value: "parent" },
            { label: "Sibling", value: "sibling" },
            { label: "Friend", value: "friend" },
            { label: "Other", value: "other" },
          ]},
          { name: "biometricId", label: "Biometric ID", type: "text", placeholder: "1001", helper: "Enrollment id on the attendance device" },
          { name: "avatarUrl", label: "Profile photo", type: "avatar", colSpan: 2 },
        ],
      },
    ],
  },

  "create-leave": {
    id: "create-leave",
    module: "leave",
    title: "Request Leave",
    description: "Submit a new leave request for approval.",
    icon: CalendarDays,
    iconTone: "warning",
    submitLabel: "Submit request",
    fields: [
      { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypes", required: true },
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", forOthers: true, helper: "Leave blank to request for yourself" },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "endDate", label: "End date", type: "date", required: true },
      { name: "halfDay", label: "Half day", type: "toggle" },
      { name: "reason", label: "Reason / notes", type: "textarea", placeholder: "Brief reason for your leave...", colSpan: 2, rows: 3 },
      { name: "documentUrl", label: "Supporting document", type: "file", catalogField: "document", uploadCategory: "documents", accept: "image/*,application/pdf", colSpan: 2, helper: "Required by some policies for longer absences (e.g. a doctor's note)" },
    ],
    onSubmit: () => `Leave request submitted — your approver has been notified.`,
  },

  // Leave types and policies are workspace master data: the API gates them on
  // `settings:edit` (same as Departments/Positions), so the UI must gate on the
  // same permission or it shows buttons that always 403.
  // Saved by employee + type + year, so it also works before the balance row exists.
  "adjust-leave-balance": {
    id: "adjust-leave-balance",
    module: "leave",
    title: "Adjust leave balance",
    description: "Days already used only change by approving or cancelling leave.",
    icon: Scale,
    iconTone: "primary",
    submitLabel: "Save balance",
    fields: [
      { name: "allocated", label: "Allocated (days)", type: "number", required: true, min: 0, helper: "The days given for this year" },
      { name: "carryOver", label: "Carryover (days)", type: "number", min: 0, helper: "Unused days brought from last year" },
    ],
  },

  "create-leave-type": {
    id: "create-leave-type",
    module: "settings",
    title: "New Leave Type",
    description: "Add a leave category employees can request against.",
    icon: Tag,
    iconTone: "primary",
    submitLabel: "Create leave type",
    fields: [
      { name: "name", label: "Name", type: "text", placeholder: "Annual Leave", required: true, colSpan: 2 },
      { name: "code", label: "Code", type: "text", placeholder: "annual", required: true, createOnly: true, helper: "Lowercase, unique — used internally" },
      { name: "color", label: "Color", type: "select", default: "blue", options: [
        { label: "Blue", value: "blue" },
        { label: "Red", value: "red" },
        { label: "Amber", value: "amber" },
        { label: "Orange", value: "orange" },
        { label: "Purple", value: "purple" },
        { label: "Green", value: "green" },
        { label: "Teal", value: "teal" },
        { label: "Gray", value: "gray" },
      ]},
      { name: "isPaid", label: "Paid leave", type: "toggle", default: true },
      { name: "isEncashable", label: "Encashable", type: "toggle", default: false, helper: "Employees can convert unused balance of this type to a cash payout" },
      { name: "sortOrder", label: "Display order", type: "number", default: 0, min: 0 },
    ],
    onSubmit: () => `Leave type created.`,
  },

  "create-leave-policy": {
    id: "create-leave-policy",
    module: "settings",
    title: "New Leave Policy",
    description: "Define accrual, carryover and eligibility rules for a leave type.",
    icon: BookOpen,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Create policy",
    steps: [
      {
        title: "Policy basics",
        description: "Which leave type this governs and where it applies",
        fields: [
          { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypes", required: true, createOnly: true, colSpan: 2 },
          { name: "name", label: "Policy name", type: "text", placeholder: "Standard Annual Leave Policy", required: true, colSpan: 2 },
          { name: "scope", label: "Applies to", type: "select", default: "workspace", createOnly: true, options: [
            { label: "This workspace only", value: "workspace" },
            { label: "Entire tenant (all workspaces)", value: "tenant" },
          ]},
          { name: "isActive", label: "Active", type: "toggle", default: true, helper: "Activating supersedes any existing active policy for this leave type" },
          { name: "effectiveFrom", label: "Effective from", type: "date", default: new Date().toISOString() },
          { name: "description", label: "Description", type: "textarea", placeholder: "Internal notes about this policy...", colSpan: 2, rows: 2 },
        ],
      },
      {
        title: "Accrual & carryover",
        description: "How entitlement is earned and rolled over",
        fields: [
          { name: "accrualBasis", label: "Accrual basis", type: "select", required: true, default: "MONTHLY", options: [
            { label: "Monthly accrual", value: "MONTHLY" },
            { label: "Upfront (full grant)", value: "UPFRONT" },
            { label: "On request (no standing balance)", value: "ON_REQUEST" },
            { label: "Per qualifying event", value: "PER_EVENT" },
          ]},
          { name: "accrualRate", label: "Accrual rate (days)", type: "number", min: 0, helper: "Per month / period / event, per the basis above" },
          { name: "maxBalance", label: "Max balance", type: "number", min: 0, helper: "Leave blank for uncapped" },
          { name: "paidPercent", label: "Paid percent", type: "number", default: 100, min: 0, max: 100 },
          { name: "carryOverLimit", label: "Carryover limit (days)", type: "number", min: 0, helper: "Leave blank for none" },
          { name: "carryOverExpiryMonths", label: "Carryover expires after (months)", type: "number", min: 0, helper: "Leave blank to never expire" },
        ],
      },
      {
        title: "Eligibility & rules",
        description: "Who qualifies and how requests are handled",
        fields: [
          { name: "appliesToAll", label: "Applies to all employees", type: "toggle", default: true },
          { name: "employmentTypes", label: "Restrict to employment types", type: "multiselect", helper: "Leave empty to allow all types", options: [
            { label: "Full-time", value: "FULL_TIME" },
            { label: "Part-time", value: "PART_TIME" },
            { label: "Contract", value: "CONTRACT" },
            { label: "Intern", value: "INTERN" },
          ]},
          { name: "minTenureMonths", label: "Minimum tenure (months)", type: "number", default: 0, min: 0 },
          { name: "waitingPeriodMonths", label: "Waiting period (months)", type: "number", default: 0, min: 0, helper: "Months before the leave becomes usable" },
          { name: "requiresApproval", label: "Requires approval", type: "toggle", default: true },
          { name: "advanceNoticeDays", label: "Advance notice (days)", type: "number", min: 0, helper: "Leave blank for none" },
          { name: "documentRequiredAfterDays", label: "Doctor's note required after (days)", type: "number", min: 0, helper: "Leave blank if never required" },
          { name: "maxDaysPerRequest", label: "Max days per request", type: "number", min: 0, helper: "Leave blank for uncapped" },
          { name: "maxConcurrentOnLeave", label: "Max employees on leave at once", type: "number", min: 0, helper: "Leave blank for uncapped" },
        ],
      },
    ],
    onSubmit: () => `Leave policy created.`,
  },

  "create-expense": {
    id: "create-expense",
    module: "expense",
    title: "Submit Expense Claim",
    description: "File a new expense for reimbursement.",
    icon: Receipt,
    iconTone: "info",
    submitLabel: "Submit claim",
    fields: [
      { name: "categoryId", label: "Category", type: "select", optionsSource: "expenseCategories", required: true },
      { name: "amount", label: "Amount", type: "number", placeholder: "0.00", required: true, min: 0.01 },
      { name: "currencyId", label: "Currency", type: "select", optionsSource: "currencies" },
      { name: "date", label: "Expense date", type: "date", required: true },
      { name: "merchant", label: "Merchant", type: "text", placeholder: "e.g. United Airlines" },
      { name: "project", label: "Charge to project", type: "text", placeholder: "e.g. Apollo" },
      { name: "description", label: "Description", type: "textarea", placeholder: "Business purpose...", colSpan: 2 },
      { name: "receiptUrl", label: "Receipt document / image", type: "file", uploadCategory: "documents", accept: "image/*,application/pdf", colSpan: 2 },
    ],
    onSubmit: (v) => `Expense claim submitted to your manager for approval.`,
  },

  "create-expense-category": {
    id: "create-expense-category",
    module: "expense",
    title: "New Expense Category",
    description: "Add a category code for employee claim submissions.",
    icon: Receipt,
    iconTone: "primary",
    submitLabel: "Create category",
    fields: [
      { name: "name", label: "Category name", type: "text", placeholder: "e.g. Client Entertainment", required: true },
      { name: "code", label: "Category code", type: "text", placeholder: "e.g. entertainment", required: true },
      { name: "sortOrder", label: "Sort order", type: "number", default: 0 },
    ],
    onSubmit: (v) => `Expense category "${v.name}" created.`,
  },

  "create-job": {
    id: "create-job",
    module: "job",
    title: "Post a New Job",
    description: "Create a new job posting and open the hiring pipeline.",
    icon: Briefcase,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Publish job",
    fields: [
      { name: "title", label: "Job title", type: "text", placeholder: "Senior Product Engineer", required: true, colSpan: 2 },
      { name: "departmentId", label: "Department", type: "select", optionsSource: "departments", required: true },
      { name: "location", label: "Location", type: "text", placeholder: "Remote · US" },
      { name: "type", label: "Employment type", type: "select", options: [
        { label: "Full-time", value: "FULL_TIME" },
        { label: "Part-time", value: "PART_TIME" },
        { label: "Contract", value: "CONTRACT" },
        { label: "Internship", value: "INTERN" },
      ], default: "FULL_TIME", required: true },
      { name: "isRemote", label: "Remote eligible", type: "toggle", default: false },
      { name: "openings", label: "Number of openings", type: "number", default: 1, min: 1 },
      { name: "level", label: "Seniority", type: "select", options: [
        { label: "Entry", value: "ENTRY" },
        { label: "Mid", value: "MID" },
        { label: "Senior", value: "SENIOR" },
        { label: "Lead", value: "LEAD" },
        { label: "Manager", value: "MANAGER" },
      ]},
      { name: "salaryMin", label: "Salary min", inBaseCurrency: true, type: "number", min: 0, placeholder: "80000", catalogField: "salary_range" },
      { name: "salaryMax", label: "Salary max", inBaseCurrency: true, type: "number", min: 0, placeholder: "120000", catalogField: "salary_range" },
      { name: "deadline", label: "Application deadline", type: "date" },
      { name: "hiringManagerId", label: "Hiring manager", type: "select", optionsSource: "employees" },
      { name: "description", label: "Job description", type: "textarea", placeholder: "Describe the role, responsibilities, and requirements...", colSpan: 2, rows: 4 },
      { name: "skills", label: "Required skills", type: "tags", placeholder: "Type a skill + Enter", colSpan: 2 },
    ],
    onSubmit: (v) => `Job "${v.title}" published to ${v.location}. Pipeline ready for candidates.`,
  },

  "create-announcement": {
    id: "create-announcement",
    module: "announcements",
    title: "New Announcement",
    description: "Broadcast a company-wide announcement.",
    icon: Megaphone,
    iconTone: "emerald",
    size: "lg",
    submitLabel: "Publish announcement",
    fields: [
      { name: "title", label: "Headline", type: "text", placeholder: "e.g. Q2 All-hands schedule", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: [
        { label: "Company News", value: "news" },
        { label: "Policy Update", value: "policy" },
        { label: "Event", value: "event" },
        { label: "Benefit", value: "benefit" },
        { label: "Alert", value: "alert" },
      ], required: true },
      { name: "audience", label: "Audience", type: "select", optionsSource: "audiences", default: "all" },
      { name: "status", label: "Publish action", type: "select", default: "published", options: [
        { label: "Publish now", value: "published" },
        { label: "Schedule for later", value: "scheduled" },
        { label: "Save as draft", value: "draft" },
      ], helper: "Choose 'Schedule' and set a date below to queue it" },
      { name: "publishDate", label: "Publish date", type: "date", helper: "Used when scheduling" },
      { name: "pinToTop", label: "Pin to top of feed", type: "toggle" },
      { name: "body", label: "Message", type: "textarea", placeholder: "Write your announcement...", colSpan: 2, rows: 5 },
    ],
    onSubmit: () => `Announcement saved. Tracking engagement now.`,
  },

  // A run is a batch, not a payslip: it carries only the period it covers.
  // Every employee's amounts are derived from their EmployeeCompensation when
  // the run is generated (POST /api/payroll/:id/generate), so there are no
  // salary fields to capture here.
  "create-payroll-run": {
    id: "create-payroll-run",
    module: "payroll",
    title: "Run Payroll",
    description: "Start a new payroll cycle for a period.",
    icon: Wallet,
    iconTone: "primary",
    size: "default",
    submitLabel: "Create payroll run",
    fields: [
      { name: "period", label: "Pay period", type: "text", placeholder: "July 2026", required: true, colSpan: 2, helper: "The cycle this run covers — e.g. \"July 2026\"." },
      { name: "type", label: "Run type", type: "select", options: [
        { label: "Monthly", value: "MONTHLY" },
        { label: "Off-cycle", value: "OFF_CYCLE" },
      ], default: "MONTHLY", required: true },
      { name: "runDate", label: "Run date", type: "date", required: true },
    ],
  },

  // The payroll engine reads EmployeeCompensation, and only the open row
  // (effectiveTo = null) counts — saving this closes the employee's previous
  // row and opens a new one from `effectiveFrom`.
  "create-employee-compensation": {
    id: "create-employee-compensation",
    module: "payroll",
    title: "Set Compensation",
    description: "Record an employee's base pay and salary structure.",
    icon: Banknote,
    iconTone: "emerald",
    size: "lg",
    submitLabel: "Save compensation",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true, createOnly: true, colSpan: 2 },
      { name: "baseSalary", label: "Base salary", type: "number", min: 0, placeholder: "5000", required: true, helper: "Per pay period, not annual.", catalogField: "base_salary" },
      { name: "payFrequency", label: "Pay frequency", type: "select", options: [
        { label: "Monthly", value: "MONTHLY" },
        { label: "Semi-monthly", value: "SEMI_MONTHLY" },
        { label: "Biweekly", value: "BIWEEKLY" },
        { label: "Weekly", value: "WEEKLY" },
      ], default: "MONTHLY", required: true },
      { name: "structureId", label: "Salary structure", type: "select", optionsSource: "salaryStructures", helper: "Supplies the payslip breakdown. Without one, the payslip is a single base-pay line." },
      { name: "effectiveFrom", label: "Effective from", type: "date", createOnly: true, helper: "Defaults to today." },
      { name: "reason", label: "Reason", type: "text", placeholder: "Annual review, promotion…", colSpan: 2 },
    ],
  },

  "create-salary-structure": {
    id: "create-salary-structure",
    module: "payroll",
    title: "New Salary Structure",
    description: "A named template of pay heads, assigned to employees.",
    icon: LayoutTemplate,
    iconTone: "primary",
    size: "default",
    submitLabel: "Create structure",
    fields: [
      { name: "name", label: "Name", type: "text", placeholder: "Standard — Full Time", required: true, colSpan: 2 },
      { name: "description", label: "Description", type: "textarea", placeholder: "Who this structure applies to…", colSpan: 2, rows: 2 },
    ],
    // Components are added afterwards from the Structures tab — the builder
    // needs the structure to exist before it can PUT its component set.
  },

  "create-payroll-component": {
    id: "create-payroll-component",
    module: "payroll",
    title: "Add Pay Component",
    description: "Define a pay head — an earning, deduction, or tax line.",
    icon: Tag,
    iconTone: "info",
    size: "lg",
    submitLabel: "Add component",
    fields: [
      { name: "code", label: "Code", type: "text", placeholder: "hra", required: true, helper: "Unique, lowercase. Used by salary structures — \"basic\" mirrors the employee's base salary." },
      { name: "name", label: "Name", type: "text", placeholder: "House Rent Allowance", required: true },
      { name: "type", label: "Type", type: "select", options: [
        { label: "Earning", value: "EARNING" },
        { label: "Deduction", value: "DEDUCTION" },
        { label: "Employer contribution", value: "EMPLOYER_CONTRIBUTION" },
        { label: "Tax", value: "TAX" },
      ], required: true },
      // FORMULA is deliberately not offered: the payroll engine has no
      // expression evaluator, so such a component silently resolves to its
      // default amount. Add it here once resolveEmployeeLines() can evaluate one.
      { name: "calcType", label: "Calculation", type: "select", options: [
        { label: "Fixed amount", value: "FIXED" },
        { label: "Percent of base", value: "PERCENT_OF_BASE" },
        { label: "Progressive (tax brackets)", value: "PROGRESSIVE" },
      ], default: "FIXED", required: true },
      { name: "defaultAmount", label: "Default amount", type: "number", min: 0, placeholder: "200", helper: "Used when calculation is Fixed amount." },
      { name: "defaultPercent", label: "Default percent", type: "number", min: 0, placeholder: "40", helper: "Used when calculation is Percent of base." },
      { name: "taxSchemeId", label: "Tax scheme", type: "select", optionsSource: "taxSchemes", helper: "Required when calculation is Progressive." },
      { name: "taxable", label: "Taxable", type: "toggle", default: true },
      { name: "sortOrder", label: "Sort order", type: "number", default: 0, helper: "Order on the payslip." },
    ],
  },

  "create-asset": {
    id: "create-asset",
    module: "asset",
    title: "Add Asset",
    description: "Register a new equipment or inventory item.",
    icon: Boxes,
    iconTone: "info",
    submitLabel: "Add asset",
    fields: [
      { name: "name", label: "Asset name", type: "text", placeholder: "MacBook Pro 16\"", required: true, colSpan: 2 },
      { name: "assetTag", label: "Asset tag", type: "text", placeholder: "AST-001" },
      { name: "category", label: "Category", type: "select", options: [
        { label: "IT Equipment", value: "it" },
        { label: "Furniture", value: "furniture" },
        { label: "Vehicle", value: "vehicle" },
        { label: "Equipment", value: "equipment" },
        { label: "Other", value: "other" },
      ], required: true },
      { name: "serialNumber", label: "Serial number", type: "text", placeholder: "C02XK1..." },
      { name: "condition", label: "Condition", type: "select", options: [
        { label: "New", value: "NEW" },
        { label: "Excellent", value: "EXCELLENT" },
        { label: "Good", value: "GOOD" },
        { label: "Fair", value: "FAIR" },
        { label: "Poor", value: "POOR" },
      ], default: "GOOD", required: true },
      { name: "purchasePrice", label: "Purchase price", inBaseCurrency: true, type: "number", min: 0, placeholder: "2400", catalogField: "purchase_cost" },
      { name: "currentValue", label: "Current value", inBaseCurrency: true, type: "number", min: 0, placeholder: "2400", catalogField: "value" },
      { name: "purchaseDate", label: "Purchase date", type: "date" },
      { name: "location", label: "Storage location", type: "text", placeholder: "SF Office · Cabinet B" },
      { name: "vendor", label: "Vendor", type: "text", placeholder: "Apple" },
    ],
    fieldMap: { serial: "serialNumber", value: "currentValue", purchaseCost: "purchasePrice", purchaseDate: "purchaseDate", tag: "assetTag" },
    onSubmit: (v) => `Asset "${v.name}" registered. Tag generated — ready to assign.`,
  },

  "create-attendance": {
    id: "create-attendance",
    module: "attendance",
    title: "Log Attendance",
    description: "Manually record a check-in / check-out for an employee.",
    icon: Clock,
    iconTone: "info",
    submitLabel: "Save record",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "checkIn", loadFrom: "checkInTime", label: "Check-in", type: "time", placeholder: "09:02" },
      { name: "checkOut", loadFrom: "checkOutTime", label: "Check-out", type: "time", placeholder: "17:15" },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Present", value: "PRESENT" },
        { label: "Late", value: "LATE" },
        { label: "Absent", value: "ABSENT" },
        { label: "Half day", value: "HALF_DAY" },
        { label: "On leave", value: "ON_LEAVE" },
      ], default: "PRESENT", required: true },
      { name: "source", label: "Source", type: "select", options: [
        { label: "Web", value: "WEB" },
        { label: "Manual", value: "MANUAL" },
        { label: "Biometric", value: "BIOMETRIC" },
        { label: "Mobile", value: "MOBILE" },
      ], default: "MANUAL", required: true },
      { name: "isRemote", label: "Remote work", type: "toggle", default: false },
      { name: "notes", label: "Notes", type: "textarea", placeholder: "Optional remarks...", colSpan: 2, rows: 2 },
    ],
    onSubmit: (v) => `Attendance logged for ${v.employeeId} on ${v.date} (${v.status}).`,
  },

  "upload-document": {
    id: "upload-document",
    module: "document",
    title: "Upload Document",
    description: "Add a document to the repository.",
    icon: Upload,
    iconTone: "primary",
    submitLabel: "Upload",
    fields: [
      { name: "objectKey", label: "File", type: "file", required: true, colSpan: 2, uploadCategory: "documents", accept: ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp" },
      { name: "name", label: "Document name", type: "text", placeholder: "Q1 2025 Board Deck.pdf", required: true, colSpan: 2 },
      { name: "folder", managersOnly: true, label: "Folder", type: "select", optionsSource: "documentFolders", required: true, default: "General" },
      { name: "visibility", managersOnly: true, label: "Visibility", type: "select", options: [
        { label: "Private", value: "private" },
        { label: "Team", value: "team" },
        { label: "Company", value: "company" },
      ], default: "private" },
      { name: "ownerEmployeeId", label: "On behalf of", type: "select", optionsSource: "employees", forOthers: true, helper: "Leave blank for yourself" },
      { name: "requireSignature", managersOnly: true, label: "Require e-signature", type: "toggle" },
      { name: "signerEmployeeId", managersOnly: true, label: "Signer", type: "select", optionsSource: "colleagues", helper: "Required if e-signature is enabled" },
      { name: "tags", managersOnly: true, label: "Tags", type: "tags", placeholder: "Add tag + Enter", colSpan: 2 },
    ],
  },

  "upload-employee-document": {
    id: "upload-employee-document",
    module: "document",
    title: "Upload Employee Document",
    description: "File a legal/compliance document to an employee's record.",
    icon: FileText,
    iconTone: "primary",
    submitLabel: "Upload",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true, colSpan: 2 },
      { name: "objectKey", label: "File", type: "file", required: true, colSpan: 2, uploadCategory: "documents", accept: ".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp" },
      { name: "title", label: "Document title", type: "text", placeholder: "Work Visa — H1B", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: [
        { label: "Contract", value: "CONTRACT" },
        { label: "ID / Proof of identity", value: "ID_PROOF" },
        { label: "Visa / Work permit", value: "VISA" },
        { label: "Tax form", value: "TAX_FORM" },
        { label: "NDA", value: "NDA" },
        { label: "Policy acknowledgment", value: "POLICY_ACK" },
        { label: "Certificate", value: "CERTIFICATE" },
        { label: "Other", value: "OTHER" },
      ], default: "OTHER", required: true },
      { name: "expiryDate", label: "Expiry date", type: "date", helper: "Optional — e.g. visa/work permit expiry", catalogField: "expiry_date" },
    ],
  },

  "create-document-folder": {
    id: "create-document-folder",
    module: "document",
    title: "New Folder",
    description: "Create a folder to organize documents.",
    icon: FolderPlus,
    iconTone: "primary",
    submitLabel: "Create folder",
    fields: [
      { name: "name", label: "Folder name", type: "text", placeholder: "Marketing", required: true, colSpan: 2 },
      { name: "description", label: "Description", type: "textarea", placeholder: "Optional description...", colSpan: 2, rows: 2 },
    ],
  },

  "create-document-template": {
    id: "create-document-template",
    module: "document",
    title: "New Template",
    description: "Create a reusable document template.",
    icon: FileType,
    iconTone: "primary",
    submitLabel: "Create template",
    fields: [
      { name: "name", label: "Template name", type: "text", placeholder: "Offer Letter", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: [
        { label: "Hiring", value: "Hiring" },
        { label: "Talent", value: "Talent" },
        { label: "Finance", value: "Finance" },
        { label: "Offboarding", value: "Offboarding" },
        { label: "General", value: "General" },
      ], default: "General" },
      { name: "body", label: "Content", type: "textarea", placeholder: "Dear {{firstName}}...\n\nUse {{employeeName}}, {{position}}, {{department}}, {{salary}} (a year), {{startDate}}, {{today}} as placeholders.", required: true, colSpan: 2, rows: 10 },
    ],
  },

  "create-encashment": {
    id: "create-encashment",
    module: "leave-encashment",
    title: "Leave Encashment Request",
    description: "Convert unused leave balance to payout. The amount is one day's pay per day, worked out from the salary on file.",
    icon: Banknote,
    iconTone: "success",
    submitLabel: "Submit request",
    fields: [
      { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypesEncashable", required: true, helper: "Only leave types marked encashable are shown" },
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", forOthers: true, helper: "Leave blank to request for yourself" },
      { name: "days", label: "Days to encash", type: "number", placeholder: "5", required: true, min: 1 },
    ],
    onSubmit: (v) => `Encashment request for ${v.days} day(s) submitted. The payout is shown in the list.`,
  },

  "create-interview": {
    id: "create-interview",
    module: "interviews",
    title: "Schedule Interview",
    description: "Book an interview with a candidate.",
    icon: Video,
    iconTone: "info",
    submitLabel: "Schedule interview",
    fields: [
      { name: "candidateName", label: "Candidate", type: "text", placeholder: "Full name", required: true },
      { name: "role", label: "Interviewing for", type: "text", placeholder: "Senior Engineer", required: true },
      { name: "jobId", label: "Job", type: "select", optionsSource: "jobs", helper: "Optional — links the interview to an open role" },
      { name: "type", label: "Interview type", type: "select", options: [
        { label: "Screening call", value: "SCREENING" },
        { label: "Technical", value: "TECHNICAL" },
        { label: "System design", value: "SYSTEM_DESIGN" },
        { label: "Cultural", value: "CULTURAL" },
        { label: "Panel", value: "PANEL" },
      ], required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "time", label: "Time", type: "time", placeholder: "14:30", default: "09:00", helper: "24-hour format" },
      { name: "meetingUrl", label: "Video link / URL", type: "text", placeholder: "https://meet.google.com/..." },
      { name: "interviewers", label: "Interviewers", type: "tags", placeholder: "Add name + Enter", colSpan: 2 },
      { name: "notes", label: "Agenda / notes", type: "textarea", placeholder: "Focus areas, prep...", colSpan: 2 },
    ],
    onSubmit: () => `Interview scheduled. Calendar invites sent to candidate and interviewers.`,
  },

  "create-interview-panel": {
    id: "create-interview-panel",
    module: "interviews",
    title: "Create Interview Panel",
    description: "Define a reusable panel stage and members.",
    icon: Users,
    iconTone: "primary",
    submitLabel: "Create panel",
    fields: [
      { name: "name", label: "Panel name", type: "text", placeholder: "Engineering — Final", required: true },
      { name: "stage", label: "Stage", type: "text", placeholder: "Onsite · Final", required: true },
      { name: "members", label: "Panel members", type: "tags", placeholder: "Add interviewer name + Enter", colSpan: 2, required: true },
      { name: "rubric", label: "Rubric / Focus", type: "text", placeholder: "Tech + System Design + Cultural", colSpan: 2 },
    ],
    onSubmit: () => `Interview panel saved.`,
  },

  "create-interview-template": {
    id: "create-interview-template",
    module: "interviews",
    title: "Create Rubric Template",
    description: "Define interview scoring criteria template.",
    icon: LayoutTemplate,
    iconTone: "info",
    submitLabel: "Create template",
    fields: [
      { name: "name", label: "Template name", type: "text", placeholder: "Backend System Design", required: true },
      { name: "type", label: "Type", type: "select", options: [
        { label: "Screening", value: "SCREENING" },
        { label: "Technical", value: "TECHNICAL" },
        { label: "System design", value: "SYSTEM_DESIGN" },
        { label: "Cultural", value: "CULTURAL" },
        { label: "Panel", value: "PANEL" },
      ], required: true },
      { name: "stages", label: "Stages count", type: "number", min: 1, default: 1, required: true },
      { name: "criteria", label: "Criteria (one per line or tag)", type: "tags", placeholder: "Add criterion + Enter", colSpan: 2, required: true },
    ],
    onSubmit: () => `Rubric template created.`,
  },

  "create-job-application": {
    id: "create-job-application",
    module: "job",
    title: "Add Candidate",
    description: "Add a candidate to a job's hiring pipeline.",
    icon: UserPlus,
    iconTone: "info",
    submitLabel: "Add candidate",
    fields: [
      { name: "candidateName", label: "Candidate name", type: "text", placeholder: "Full name", required: true, colSpan: 2 },
      { name: "jobId", label: "Job", type: "select", optionsSource: "jobs", required: true },
      { name: "candidateEmail", label: "Email", type: "email", required: true, placeholder: "candidate@example.com" },
      { name: "candidatePhone", label: "Phone", type: "text", placeholder: "+1 555 0100" },
      { name: "source", label: "Source", type: "select", options: [
        { label: "LinkedIn", value: "LinkedIn" },
        { label: "Referral", value: "Referral" },
        { label: "Website", value: "Website" },
        { label: "Agency", value: "Agency" },
        { label: "Indeed", value: "Indeed" },
      ]},
      { name: "stage", label: "Stage", type: "select", options: [
        { label: "Applied", value: "APPLIED" },
        { label: "Screening", value: "SCREENING" },
        { label: "Interview", value: "INTERVIEW" },
        { label: "Offer", value: "OFFER" },
        { label: "Hired", value: "HIRED" },
      ], default: "APPLIED" },
      { name: "score", label: "Fit score (0-100)", type: "number", min: 0, max: 100, placeholder: "80" },
      { name: "resumeUrl", label: "Resume", type: "file", uploadCategory: "resumes", accept: ".pdf,.doc,.docx", colSpan: 2 },
      { name: "coverLetter", label: "Cover letter", type: "textarea", rows: 3, colSpan: 2 },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Candidate added to the pipeline.`,
  },

  "create-overtime": {
    id: "create-overtime",
    module: "overtime",
    title: "Overtime Request",
    description: "Log overtime hours for approval. The rate follows the date: standard, weekend or holiday.",
    icon: Clock,
    iconTone: "warning",
    submitLabel: "Submit",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", forOthers: true, helper: "Leave blank to log for yourself" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "hours", label: "Hours", type: "number", placeholder: "2.5", required: true, min: 0.5, max: 12 },
      { name: "rate", label: "Rate", type: "select", forOthers: true, helper: "Only when logging for someone else. Leave blank to use the date's rate.", options: [
        { label: "1.5× (standard)", value: "1.5" },
        { label: "2.0× (weekend)", value: "2.0" },
        { label: "2.5× (holiday)", value: "2.5" },
      ]},
      { name: "reason", label: "Reason", type: "textarea", placeholder: "What did you work on?", colSpan: 2 },
    ],
    onSubmit: (v) => `Overtime logged: ${v.hours}h. Submitted for approval.`,
  },

  "create-project": {
    id: "create-project",
    module: "projects",
    title: "New Project",
    description: "Create a new project workspace.",
    icon: FolderKanban,
    iconTone: "primary",
    submitLabel: "Create project",
    fields: [
      { name: "name", label: "Project name", type: "text", placeholder: "Project Apollo", required: true, colSpan: 2 },
      { name: "client", label: "Client / team", type: "text", placeholder: "Internal" },
      { name: "priority", label: "Priority", type: "select", options: PRIORITY },
      { name: "startDate", label: "Start date", type: "date" },
      { name: "dueDate", label: "Target due date", type: "date" },
      { name: "description", label: "Description", type: "textarea", placeholder: "Project goals and scope...", colSpan: 2 },
      { name: "memberIds", label: "Team members", type: "multiselect", optionsSource: "colleagues", helper: "You are added as the owner", colSpan: 2 },
    ],
    onSubmit: (v) => `Project "${v.name}" created. Add tasks from its board.`,
  },

  "create-shift": {
    id: "create-shift",
    module: "schedules",
    title: "Create Shift",
    description: "Define a new shift pattern.",
    icon: Clock,
    iconTone: "info",
    submitLabel: "Create shift",
    fields: [
      { name: "name", label: "Shift name", type: "text", placeholder: "Morning Shift", required: true },
      { name: "startTime", label: "Start time", type: "time", placeholder: "09:00", required: true },
      { name: "endTime", label: "End time", type: "time", placeholder: "17:00", required: true },
      { name: "color", label: "Color label", type: "select", options: [
        { label: "Blue", value: "blue" },
        { label: "Green", value: "green" },
        { label: "Amber", value: "amber" },
        { label: "Violet", value: "violet" },
      ]},
      { name: "recurrence", label: "Recurrence", type: "select", options: [
        { label: "Weekdays", value: "weekdays" },
        { label: "Daily", value: "daily" },
        { label: "Custom", value: "custom" },
      ]},
    ],
    onSubmit: () => `Shift created. Ready to assign to employees.`,
  },

  "assign-schedule": {
    id: "assign-schedule",
    module: "schedules",
    title: "Assign Shift",
    description: "Assign an employee to a shift for a date range.",
    icon: CalendarDays,
    iconTone: "info",
    submitLabel: "Assign",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "scheduleId", label: "Shift", type: "select", optionsSource: "schedules", required: true },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "endDate", label: "End date", type: "date", helper: "Leave blank for an ongoing assignment" },
    ],
    onSubmit: () => `Shift assigned.`,
  },

  "create-holiday": {
    id: "create-holiday",
    // Holiday calendar is workspace master data — the API gates writes on `settings:edit`.
    module: "settings",
    title: "Add Holiday",
    description: "Add a public or company holiday to the calendar.",
    icon: CalendarDays,
    iconTone: "info",
    submitLabel: "Add holiday",
    fields: [
      { name: "name", label: "Holiday name", type: "text", placeholder: "Independence Day", required: true, colSpan: 2 },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "type", label: "Type", type: "select", options: [
        { label: "Public", value: "PUBLIC" },
        { label: "Company", value: "COMPANY" },
        { label: "Regional", value: "REGIONAL" },
      ], default: "PUBLIC", required: true },
      { name: "region", label: "Region", type: "text", placeholder: "e.g. United States (optional)" },
    ],
    onSubmit: () => `Holiday added to the calendar.`,
  },

  "create-wellness": {
    id: "create-wellness",
    module: "wellness",
    title: "New Wellness Program",
    description: "Launch a wellness initiative.",
    icon: HeartPulse,
    iconTone: "success",
    submitLabel: "Launch program",
    fields: [
      { name: "name", label: "Program name", type: "text", placeholder: "Step Challenge", required: true, colSpan: 2 },
      { name: "type", label: "Type", type: "select", options: [
        { label: "Physical", value: "physical" },
        { label: "Mental", value: "mental" },
        { label: "Financial", value: "financial" },
        { label: "Social", value: "social" },
        { label: "Fitness", value: "fitness" },
        { label: "Nutrition", value: "nutrition" },
        { label: "Sleep", value: "sleep" },
      ], required: true },
      { name: "durationWeeks", label: "Duration (weeks)", type: "number", default: 4, min: 1 },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "description", label: "Description", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Wellness program launched.`,
  },

  "create-policy": {
    id: "create-policy",
    module: "compliance",
    title: "New Policy",
    description: "Create a compliance policy document.",
    icon: ShieldCheck,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Publish policy",
    fields: [
      { name: "name", label: "Policy name", type: "text", placeholder: "Remote Work Policy", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: [
        { label: "HR", value: "hr" },
        { label: "Security", value: "security" },
        { label: "Finance", value: "finance" },
        { label: "Privacy", value: "privacy" },
        { label: "Safety", value: "safety" },
        { label: "IT", value: "it" },
        { label: "Legal", value: "legal" },
      ], required: true },
      { name: "version", label: "Version", type: "text", default: "1.0" },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Active", value: "active" },
        { label: "Draft", value: "draft" },
        { label: "Archived", value: "archived" },
      ], default: "active" },
      { name: "effectiveDate", label: "Effective date", type: "date", required: true },
      { name: "frequency", label: "Review frequency", type: "select", options: [
        { label: "Monthly", value: "monthly" },
        { label: "Quarterly", value: "quarterly" },
        { label: "Semi-annual", value: "semiannual" },
        { label: "Annual", value: "annual" },
        { label: "Continuous", value: "continuous" },
        { label: "Ad hoc", value: "adhoc" },
      ], default: "annual" },
      { name: "requireAck", label: "Require acknowledgment", type: "toggle", default: true },
      { name: "acknowledged", label: "Acknowledged so far (%)", type: "number", default: 0, min: 0, max: 100 },
      { name: "description", label: "Description", type: "textarea", placeholder: "Short summary of what this policy covers…", colSpan: 2, rows: 2 },
      { name: "requirements", label: "Requirements", type: "textarea", placeholder: "Controls that must be met to be compliant…", colSpan: 2, rows: 2 },
      { name: "body", label: "Policy content", type: "textarea", placeholder: "Full policy text...", colSpan: 2, rows: 5 },
    ],
  },

  "create-training": {
    id: "create-training",
    module: "compliance",
    title: "New Training",
    description: "Add a compliance training and track completion.",
    icon: BookOpen,
    iconTone: "info",
    submitLabel: "Add training",
    fields: [
      { name: "name", label: "Training name", type: "text", placeholder: "Security Awareness", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: [
        { label: "HR", value: "HR" },
        { label: "Security", value: "Security" },
        { label: "Privacy", value: "Privacy" },
        { label: "Safety", value: "Safety" },
        { label: "Finance", value: "Finance" },
      ], required: true },
      { name: "mandatory", label: "Mandatory", type: "toggle", default: true },
      { name: "assigned", label: "Assigned", type: "number", default: 0, min: 0 },
      { name: "completed", label: "Completed", type: "number", default: 0, min: 0 },
      { name: "due", label: "Due date", type: "date" },
    ],
  },

  "create-certification": {
    id: "create-certification",
    module: "compliance",
    title: "New Certification",
    description: "Record an employee's professional certification.",
    icon: Award,
    iconTone: "primary",
    submitLabel: "Add certification",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true, colSpan: 2 },
      { name: "certification", label: "Certification", type: "text", placeholder: "AWS Solutions Architect", required: true, colSpan: 2 },
      { name: "issuer", label: "Issuer", type: "text", placeholder: "Amazon" },
      { name: "issued", label: "Issued", type: "date" },
      { name: "expiry", label: "Expiry", type: "date" },
    ],
  },

  "create-finding": {
    id: "create-finding",
    module: "compliance",
    title: "Log Audit Finding",
    description: "Record a finding from an internal or external audit.",
    icon: Gavel,
    iconTone: "warning",
    submitLabel: "Log finding",
    fields: [
      { name: "title", label: "Finding", type: "text", placeholder: "Quarterly access review overdue", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "text", placeholder: "Access Control" },
      { name: "severity", label: "Severity", type: "select", options: [
        { label: "Low", value: "Low" },
        { label: "Medium", value: "Medium" },
        { label: "High", value: "High" },
        { label: "Critical", value: "Critical" },
      ], default: "Medium", required: true, catalogField: "findings" },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Open", value: "Open" },
        { label: "In Progress", value: "In Progress" },
        { label: "Remediated", value: "Remediated" },
      ], default: "Open" },
      { name: "owner", label: "Owner", type: "text", placeholder: "Diego Torres" },
      { name: "due", label: "Due date", type: "date" },
    ],
  },

  "upload-compliance-doc": {
    id: "upload-compliance-doc",
    module: "compliance",
    title: "Add Document",
    description: "Register a compliance document and track its expiry.",
    icon: Upload,
    iconTone: "primary",
    submitLabel: "Add document",
    fields: [
      { name: "name", label: "Document name", type: "text", placeholder: "ISO 27001 Certificate", required: true, colSpan: 2 },
      { name: "type", label: "File type", type: "select", options: [
        { label: "PDF", value: "PDF" },
        { label: "DOCX", value: "DOCX" },
      ], default: "PDF" },
      { name: "category", label: "Category", type: "text", placeholder: "security" },
      { name: "fileUrl", label: "File URL", type: "text", placeholder: "https://…", colSpan: 2 },
      { name: "size", label: "Size", type: "text", placeholder: "412 KB" },
      { name: "expires", label: "Expiry date", type: "date" },
    ],
  },

  "create-review": {
    id: "create-review",
    module: "performance",
    title: "Start Performance Review",
    description: "Initiate a review for an employee within a cycle.",
    icon: TrendingUp,
    iconTone: "primary",
    submitLabel: "Start review",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true, colSpan: 2 },
      { name: "cycleId", label: "Review cycle", type: "select", optionsSource: "performanceCycles", required: true },
      { name: "type", label: "Review type", type: "select", options: [
        { label: "Self-assessment", value: "SELF" },
        { label: "Manager review", value: "MANAGER" },
        { label: "Peer review", value: "PEER" },
        { label: "360° feedback", value: "THREE_SIXTY" },
      ], default: "MANAGER", required: true },
      { name: "reviewerId", label: "Reviewer", type: "select", optionsSource: "employees", helper: "Leave empty to use their manager. Self-assessments go to the employee." },
      { name: "templateId", label: "Template", type: "select", optionsSource: "performanceTemplates" },
      { name: "dueDate", label: "Due date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Not started", value: "NOT_STARTED" },
        { label: "In progress", value: "IN_PROGRESS" },
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Completed", value: "COMPLETED" },
      ], default: "NOT_STARTED" },
      { name: "score", label: "Score (0–5)", type: "number", min: 0, max: 5 },
      { name: "comments", label: "Notes", type: "textarea", placeholder: "Context for the reviewer…", colSpan: 2, rows: 3, catalogField: "feedback" },
    ],
  },

  "create-cycle": {
    id: "create-cycle",
    module: "performance",
    title: "New Review Cycle",
    description: "Open a review period that reviews, OKRs and calibration attach to.",
    icon: CalendarClock,
    iconTone: "primary",
    submitLabel: "Create cycle",
    fields: [
      { name: "name", label: "Cycle name", type: "text", placeholder: "Q1 2026 Quarterly Review", required: true, colSpan: 2 },
      { name: "type", label: "Type", type: "select", options: [
        { label: "Quarterly", value: "QUARTERLY" },
        { label: "Annual", value: "ANNUAL" },
        { label: "Mid-year", value: "MID_YEAR" },
        { label: "Custom", value: "CUSTOM" },
      ], default: "QUARTERLY", required: true },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Draft", value: "DRAFT" },
        { label: "Active", value: "ACTIVE" },
        { label: "Closed", value: "CLOSED" },
      ], default: "DRAFT", required: true },
      { name: "startDate", label: "Starts", type: "date", required: true },
      { name: "endDate", label: "Ends", type: "date", required: true },
    ],
  },

  "create-award": {
    id: "create-award",
    module: "recognition",
    title: "Create Award",
    description: "Define a new recognition award program.",
    icon: Award,
    iconTone: "warning",
    submitLabel: "Create award",
    fields: [
      { name: "name", label: "Award name", type: "text", placeholder: "e.g. Innovator of the Quarter", required: true },
      { name: "description", label: "Description", type: "textarea", placeholder: "What this award recognizes...", required: true, colSpan: 2 },
      { name: "criteria", label: "Criteria", type: "textarea", placeholder: "How are recipients selected?", colSpan: 2 },
      { name: "iconName", label: "Icon", type: "select", options: [
        { label: "Crown", value: "Crown" },
        { label: "Zap", value: "Zap" },
        { label: "Star", value: "Star" },
        { label: "Trophy", value: "Trophy" },
        { label: "Heart", value: "Heart" },
        { label: "Users", value: "Users" },
        { label: "Smile", value: "Smile" },
      ], default: "Trophy" },
      { name: "tone", label: "Color", type: "select", options: [
        { label: "Primary (blue)", value: "primary" },
        { label: "Success (green)", value: "success" },
        { label: "Warning (amber)", value: "warning" },
        { label: "Info (cyan)", value: "info" },
        { label: "Destructive (red)", value: "destructive" },
      ], default: "primary" },
    ],
    onSubmit: (v) => `Award "${v.name}" created!`,
  },

  "create-reward-item": {
    id: "create-reward-item",
    module: "recognition",
    title: "Add Reward",
    description: "Something employees can spend their recognition points on.",
    icon: Gift,
    iconTone: "success",
    submitLabel: "Add reward",
    fields: [
      { name: "name", label: "Reward name", type: "text", placeholder: "e.g. $25 gift card", required: true },
      { name: "pointsCost", label: "Cost in points", type: "number", min: 1, required: true },
      { name: "description", label: "Description", type: "textarea", colSpan: 2 },
    ],
  },

  "create-kudos": {
    id: "create-kudos",
    module: "recognition",
    title: "Give Kudos",
    description: "Recognize a colleague's great work.",
    icon: Award,
    iconTone: "emerald",
    submitLabel: "Send kudos",
    fields: [
      { name: "toUserId", label: "Recipient", type: "select", optionsSource: "colleagues", required: true },
      { name: "badge", label: "Badge", type: "select", options: [
        { label: "⭐ Above & Beyond", value: "ABOVE_AND_BEYOND" },
        { label: "💡 Great Idea", value: "GREAT_IDEA" },
        { label: "🤝 Team Player", value: "TEAM_PLAYER" },
        { label: "🎯 Goal Crusher", value: "GOAL_CRUSHER" },
        { label: "❤️ Helping Hand", value: "HELPING_HAND" },
      ], required: true },
      { name: "message", label: "Message", type: "textarea", placeholder: "What did they do? Be specific!", required: true, colSpan: 2 },
      { name: "points", label: "Reward points", type: "number", default: 50, min: 10, max: 500 },
      { name: "isPublic", label: "Share publicly on feed", type: "toggle", default: true },
    ],
    onSubmit: () => `Kudos sent! They'll love it.`,
  },

  "reschedule-one-on-one": {
    id: "reschedule-one-on-one",
    module: "team",
    title: "Change 1:1",
    icon: CalendarDays,
    iconTone: "primary",
    submitLabel: "Save changes",
    // Everything but who it's with: that would be a different meeting.
    fields: ONE_ON_ONE_FIELDS,
  },

  "create-one-on-one": {
    id: "create-one-on-one",
    module: "team",
    title: "Schedule 1:1",
    description: "Book a one-on-one. You can always book your manager or your direct reports.",
    icon: CalendarDays,
    iconTone: "primary",
    submitLabel: "Schedule 1:1",
    fields: [
      { name: "attendeeId", label: "With", type: "select", optionsSource: "meetingPartners", required: true, colSpan: 2 },
      ...ONE_ON_ONE_FIELDS,
    ],
    onSubmit: () => `1:1 scheduled.`,
  },

  "create-biometric-device": {
    id: "create-biometric-device",
    module: "biometric",
    title: "Add Biometric Device",
    description: "Register a new fingerprint or face-recognition device.",
    icon: Fingerprint,
    iconTone: "info",
    submitLabel: "Add device",
    fields: [
      { name: "name", label: "Device name", type: "text", placeholder: "Front Door Scanner", required: true },
      { name: "serialNumber", label: "Serial number", type: "text", placeholder: "ZK-2024-8871", required: true },
      { name: "model", label: "Model", type: "text", placeholder: "ZKTeco MB460" },
      { name: "type", label: "Device type", type: "select", options: [
        { label: "Fingerprint", value: "FINGERPRINT" },
        { label: "Face recognition", value: "FACE" },
        { label: "RFID card", value: "RFID" },
        { label: "PIN pad", value: "PIN" },
      ], required: true },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Online", value: "ONLINE" },
        { label: "Offline", value: "OFFLINE" },
        { label: "Maintenance", value: "MAINTENANCE" },
      ], default: "OFFLINE" },
      { name: "ipAddress", label: "IP address", type: "text", placeholder: "192.168.1.100" },
    ],
    onSubmit: (v) => `Device "${v.name}" registered. Ready to sync.`,
  },

  "create-benefit-plan": {
    id: "create-benefit-plan",
    module: "benefits",
    title: "Add Benefit Plan",
    description: "Create a new benefit plan for enrollment.",
    icon: HeartHandshake,
    iconTone: "success",
    submitLabel: "Create plan",
    fields: [
      { name: "name", label: "Plan name", type: "text", placeholder: "Gold Health Plan", required: true, colSpan: 2 },
      { name: "type", label: "Plan type", type: "select", options: [
        { label: "Health", value: "health" },
        { label: "Dental", value: "dental" },
        { label: "Vision", value: "vision" },
        { label: "Life Insurance", value: "life" },
        { label: "Retirement", value: "retirement" },
      ], required: true },
      { name: "provider", label: "Provider", type: "text", placeholder: "BlueCross" },
      { name: "tier", label: "Tier", type: "select", options: [
        { label: "Basic", value: "basic" },
        { label: "Standard", value: "standard" },
        { label: "Premium", value: "premium" },
      ]},
      { name: "premium", label: "Monthly premium", inBaseCurrency: true, type: "number", min: 0, placeholder: "420", sensitive: true },
      { name: "coverage", label: "Coverage amount", inBaseCurrency: true, type: "number", min: 0, placeholder: "50000" },
      { name: "description", label: "Description", type: "textarea", colSpan: 2 },
    ],
    onSubmit: (v) => `Benefit plan "${v.name}" created. Ready for enrollment.`,
  },

  "enroll-benefit": {
    id: "enroll-benefit",
    module: "benefits",
    title: "Enroll in Benefit",
    description: "Enroll an employee in a benefit plan.",
    icon: HeartHandshake,
    iconTone: "success",
    submitLabel: "Enroll",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "benefitPlanId", label: "Benefit plan", type: "select", optionsSource: "benefits", required: true },
      { name: "dependents", label: "Number of dependents", type: "number", default: 0, min: 0 },
      { name: "effectiveDate", label: "Effective date", type: "date", required: true },
    ],
    onSubmit: () => `Enrollment submitted. Confirmation sent to employee.`,
  },

  "create-succession-plan": {
    id: "create-succession-plan",
    module: "succession",
    title: "New Key Role",
    description: "Define a key role. Add successors afterwards from its detail view.",
    icon: GitBranch,
    iconTone: "primary",
    submitLabel: "Create key role",
    fields: [
      { name: "role", label: "Key role", type: "text", placeholder: "VP Engineering", required: true, colSpan: 2 },
      { name: "departmentId", label: "Department", type: "select", optionsSource: "departments" },
      { name: "holderEmployeeId", label: "Current holder", type: "select", optionsSource: "employees" },
      { name: "riskLevel", label: "Risk level", type: "select", default: "LOW", options: [
        { label: "Low", value: "LOW" },
        { label: "Medium", value: "MEDIUM" },
        { label: "High", value: "HIGH" },
      ], catalogField: "risk" },
      { name: "riskReason", label: "Risk reason", type: "textarea", colSpan: 2, helper: "Why is this role at risk? Shown on the Risk tab." },
      { name: "mitigationSteps", label: "Mitigation steps", type: "tags", colSpan: 2, helper: "Press enter after each step" },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Key role created. Add successors from its detail view.`,
  },

  "add-succession-candidate": {
    id: "add-succession-candidate",
    module: "succession",
    title: "Add Successor",
    description: "Identify a potential successor for this role.",
    icon: UserCheck,
    iconTone: "success",
    submitLabel: "Add successor",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true, colSpan: 2 },
      { name: "lane", label: "Readiness lane", type: "select", default: "READY_NOW", required: true, options: [
        { label: "Ready Now", value: "READY_NOW" },
        { label: "Ready in 1-2 years", value: "ONE_TO_TWO_YEARS" },
        { label: "Ready in 3-5 years", value: "THREE_TO_FIVE_YEARS" },
      ]},
      { name: "readinessPct", label: "Readiness %", type: "number", default: 50, min: 0, max: 100, required: true },
    ],
    onSubmit: () => `Successor added to the pipeline.`,
  },

  "create-workforce-scenario": {
    id: "create-workforce-scenario",
    module: "workforce",
    title: "New Workforce Scenario",
    description: "Create a headcount planning scenario.",
    icon: LineChart,
    iconTone: "info",
    submitLabel: "Create scenario",
    fields: [
      { name: "name", label: "Scenario name", type: "text", placeholder: "Aggressive Growth Q3", required: true, colSpan: 2 },
      { name: "type", label: "Scenario type", type: "select", options: [
        { label: "Conservative", value: "conservative" },
        { label: "Base case", value: "base" },
        { label: "Aggressive", value: "aggressive" },
      ], required: true },
      { name: "targetHc", label: "Target headcount", type: "number", min: 0, placeholder: "268" },
      { name: "budget", label: "Total budget", inBaseCurrency: true, type: "number", min: 0, placeholder: "25000000", sensitive: true },
      { name: "timeframe", label: "Timeframe", type: "select", options: [
        { label: "6 months", value: "6m" },
        { label: "1 year", value: "1y" },
        { label: "2 years", value: "2y" },
      ]},
      { name: "notes", label: "Assumptions & notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Scenario created. Forecast model ready to run.`,
  },

  "create-perk": {
    id: "create-perk",
    module: "benefits",
    title: "Add Perk",
    description: "Add a perk your team enjoys.",
    icon: Gift,
    iconTone: "success",
    submitLabel: "Add perk",
    fields: [
      { name: "name", label: "Perk name", type: "text", placeholder: "Learning Budget", required: true, colSpan: 2 },
      { name: "value", label: "Value", type: "text", placeholder: "$2,500/yr" },
      { name: "tone", label: "Color", type: "select", default: "primary", options: [
        { label: "Primary", value: "primary" },
        { label: "Success", value: "success" },
        { label: "Info", value: "info" },
        { label: "Warning", value: "warning" },
        { label: "Destructive", value: "destructive" },
      ] },
      { name: "description", label: "Description", type: "textarea", placeholder: "What the perk covers…", colSpan: 2, rows: 3 },
    ],
  },

  "create-disciplinary-policy": {
    id: "create-disciplinary-policy",
    module: "disciplinary",
    title: "Add Disciplinary Policy",
    description: "Document a policy and its escalation ladder.",
    icon: Shield,
    iconTone: "warning",
    submitLabel: "Add policy",
    fields: [
      { name: "name", label: "Policy name", type: "text", placeholder: "Code of Conduct", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "text", placeholder: "Conduct" },
      { name: "version", label: "Version", type: "text", placeholder: "v1.0" },
      { name: "summary", label: "Summary", type: "textarea", placeholder: "What this policy covers…", colSpan: 2, rows: 3 },
      { name: "steps", label: "Escalation steps", type: "tags", placeholder: "Add a step and press Enter", colSpan: 2, helper: "e.g. Verbal warning → Written warning → Final warning → Termination" },
    ],
  },

  "create-survey": {
    id: "create-survey",
    module: "team-pulse",
    title: "New Pulse Survey",
    description: "People rate how work is going from 1 to 10 and can add a comment.",
    icon: Activity,
    iconTone: "info",
    submitLabel: "Launch survey",
    fields: [
      { name: "name", label: "Survey name", type: "text", placeholder: "Q2 Engagement Pulse", required: true, colSpan: 2 },
      { name: "audience", label: "Audience", type: "select", optionsSource: "audiences", default: "all", required: true },
      { name: "deadline", label: "Response deadline", type: "date", required: true },
      { name: "anonymous", label: "Anonymous responses", type: "toggle", default: true },
    ],
    onSubmit: () => `Survey launched.`,
  },

  "create-incident": {
    id: "create-incident",
    module: "disciplinary",
    title: "New Disciplinary Case",
    description: "Record a disciplinary action against an employee.",
    icon: Gavel,
    iconTone: "destructive",
    submitLabel: "Create case",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "type", label: "Action type", type: "select", options: [
        { label: "Verbal warning", value: "VERBAL_WARNING" },
        { label: "Written warning", value: "WRITTEN_WARNING" },
        { label: "Final warning", value: "FINAL_WARNING" },
        { label: "Suspension", value: "SUSPENSION" },
        { label: "PIP", value: "PIP" },
        { label: "Termination", value: "TERMINATION" },
      ], required: true },
      { name: "severity", label: "Severity", type: "select", options: [
        { label: "Low", value: "LOW" },
        { label: "Medium", value: "MEDIUM" },
        { label: "High", value: "HIGH" },
        { label: "Critical", value: "CRITICAL" },
      ], required: true, default: "LOW" },
      { name: "reportedDate", label: "Reported date", type: "date", required: true },
      { name: "actionDate", label: "Action date", type: "date" },
      { name: "investigatorId", label: "Investigator", type: "select", optionsSource: "employees" },
      { name: "description", label: "Description", type: "textarea", placeholder: "What happened and what action was taken...", colSpan: 2, rows: 4 },
      { name: "notes", label: "Internal notes (HR only)", type: "textarea", colSpan: 2, rows: 2 },
    ],
    onSubmit: () => `Disciplinary case created. Case ID generated and employee notified.`,
  },

  "create-offboarding": {
    id: "create-offboarding",
    module: "offboarding",
    title: "Start Offboarding",
    description: "Initiate the exit process for an employee.",
    icon: LogOut,
    iconTone: "warning",
    submitLabel: "Start offboarding",
    fields: [
      { name: "userId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "lastWorkingDate", label: "Last working day", type: "date", required: true },
      { name: "reason", label: "Exit reason", type: "select", options: [
        { label: "Resignation", value: "RESIGNATION" },
        { label: "Termination", value: "TERMINATION" },
        { label: "End of contract", value: "CONTRACT_END" },
        { label: "Retirement", value: "RETIREMENT" },
      ], required: true },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Offboarding initiated. Checklist created and assigned.`,
  },

  "initiate-onboarding": {
    id: "initiate-onboarding",
    module: "onboarding",
    title: "Start Onboarding Process",
    description: "Initiate an onboarding process and task checklist for a new hire.",
    icon: LogIn,
    iconTone: "primary",
    submitLabel: "Start onboarding",
    fields: [
      { name: "userId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "targetDate", label: "Target completion date", type: "date", dateMin: { field: "startDate", label: "Start date", inclusive: true } },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Onboarding process initiated.`,
  },


};

export type ActionId = keyof typeof ACTION_REGISTRY;

// Open a registered action by id
// Map action IDs to their CRUD entity. When set, the ModalHost calls the service layer.
export const ACTION_ENTITY_MAP: Record<string, { entity: string; mode: "create" | "update" }> = {
  "create-employee": { entity: "employees", mode: "create" },
  "create-leave": { entity: "leave", mode: "create" },
  "adjust-leave-balance": { entity: "employeeLeaveBalances", mode: "create" },
  "create-leave-type": { entity: "leaveTypes", mode: "create" },
  "create-leave-policy": { entity: "leavePolicies", mode: "create" },
  "create-expense": { entity: "expenses", mode: "create" },
  "create-asset": { entity: "assets", mode: "create" },
  "create-attendance": { entity: "attendance", mode: "create" },
  "create-job": { entity: "jobs", mode: "create" },
  "create-job-application": { entity: "jobApplications", mode: "create" },
  "create-announcement": { entity: "announcements", mode: "create" },
  "create-payroll-run": { entity: "payroll", mode: "create" },
  "create-employee-compensation": { entity: "employeeCompensation", mode: "create" },
  "create-payroll-component": { entity: "payrollComponents", mode: "create" },
  "create-salary-structure": { entity: "salaryStructures", mode: "create" },
  "upload-document": { entity: "documents", mode: "create" },
  "create-document-folder": { entity: "documentFolders", mode: "create" },
  "create-document-template": { entity: "documentTemplates", mode: "create" },
  "upload-employee-document": { entity: "employeeDocuments", mode: "create" },
  "create-encashment": { entity: "leave-encashment", mode: "create" },
  "create-interview": { entity: "interviews", mode: "create" },
  "create-interview-panel": { entity: "interviewPanels", mode: "create" },
  "create-interview-template": { entity: "interviewTemplates", mode: "create" },
  "create-overtime": { entity: "overtime", mode: "create" },
  "create-project": { entity: "projects", mode: "create" },
  "create-shift": { entity: "schedules", mode: "create" },
  "assign-schedule": { entity: "scheduleAssignments", mode: "create" },
  "create-holiday": { entity: "publicHolidays", mode: "create" },
  "create-wellness": { entity: "wellness", mode: "create" },
  "create-policy": { entity: "compliance", mode: "create" },
  "create-training": { entity: "complianceTrainings", mode: "create" },
  "create-certification": { entity: "employeeCertifications", mode: "create" },
  "create-finding": { entity: "auditFindings", mode: "create" },
  "upload-compliance-doc": { entity: "complianceDocuments", mode: "create" },
  "create-review": { entity: "performanceReviews", mode: "create" },
  "create-cycle": { entity: "performanceCycles", mode: "create" },
  "create-biometric-device": { entity: "biometric", mode: "create" },
  "create-benefit-plan": { entity: "benefits", mode: "create" },
  "create-perk": { entity: "perks", mode: "create" },
  "create-disciplinary-policy": { entity: "disciplinaryPolicies", mode: "create" },
  "enroll-benefit": { entity: "benefitEnrollments", mode: "create" },
  "create-succession-plan": { entity: "succession", mode: "create" },
  "add-succession-candidate": { entity: "successionCandidates", mode: "create" },
  "create-workforce-scenario": { entity: "workforce", mode: "create" },
  "create-incident": { entity: "disciplinary", mode: "create" },
  "create-offboarding": { entity: "offboardingProcesses", mode: "create" },
  "initiate-onboarding": { entity: "onboardingProcesses", mode: "create" },
  "create-kudos": { entity: "recognition", mode: "create" },
  "create-award": { entity: "awards", mode: "create" },
  "create-reward-item": { entity: "rewards/items", mode: "create" },
  "create-expense-category": { entity: "expenseCategories", mode: "create" },
  "create-one-on-one": { entity: "oneOnOnes", mode: "create" },
  "create-survey": { entity: "pulseSurveys", mode: "create" },
};


export function openActionById(id: string, overrides?: Partial<ActionDef>) {
  const base = ACTION_REGISTRY[id];
  if (!base) {
    console.warn(`Action "${id}" not found in registry`);
    return;
  }
  const entityConfig = ACTION_ENTITY_MAP[id];
  openAction({
    ...base,
    ...(entityConfig ? { crudEntity: entityConfig.entity, crudMode: entityConfig.mode } : {}),
    ...overrides,
  });
}

/** Open an edit sheet for a specific entity record */
export function openEditSheet(
  actionId: string,
  editId: string,
  entity: string,
  overrides?: Partial<ActionDef>,
) {
  const base = ACTION_REGISTRY[actionId] ?? {
    id: `edit-${entity}`,
    title: "Edit",
    fields: [],
    submitLabel: "Save changes",
  };
  openAction({
    ...base,
    id: `edit-${entity}-${editId}`,
    title: overrides?.title ?? `Edit`,
    description: undefined, // the registry text describes creating one
    submitLabel: "Save changes",
    crudEntity: entity,
    crudMode: "update" as const,
    editId,
    ...overrides,
  });
}

/** Export the records on screen to CSV, or say there are none. Columns are inferred unless given. */
export function quickExport<T extends object>(label: string, rows: T[], columns?: CsvColumn<T>[]): void {
  void (async () => {
    const { toast } = await import("sonner");
    if (rows.length === 0) {
      toast.info("There is nothing to export yet.");
      return;
    }
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      exportRowsToCsv(`${label}-${stamp}.csv`, columns ?? inferColumns(rows), rows);
      toast.success(`Exported ${rows.length} ${rows.length === 1 ? "row" : "rows"}`);
    } catch {
      toast.error("Export failed");
    }
  })();
}

/** One column per readable field: database ids, storage links and bookkeeping fields mean nothing in a spreadsheet. */
function inferColumns<T extends object>(rows: T[]): CsvColumn<T>[] {
  const read = (row: T, key: string) => readableValue((row as Record<string, unknown>)[key]);
  return [...new Set(rows.flatMap((row) => Object.keys(row)))]
    .filter((key) => !/^id$|Id$|Url$|^(deletedAt|updatedAt|avatar|currencySymbol)$/.test(key))
    .filter((key) => rows.some((row) => read(row, key) !== ""))
    .map((key) => ({
      header: key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (ch) => ch.toUpperCase()),
      value: (row: T) => read(row, key),
    }));
}

/** "2026-12-14" for a calendar date, "2026-12-14 12:49" (local) for a moment in time. */
function readableDate(iso: string): string {
  if (iso.slice(11, 19) === "00:00:00") return iso.slice(0, 10);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

function readableValue(value: unknown): string | number {
  if (typeof value === "string" && ISO_TIMESTAMP.test(value)) return readableDate(value);
  if (typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const { firstName, lastName, name, code } = value as Record<string, unknown>;
    if (typeof firstName === "string") return [firstName, lastName].filter(Boolean).join(" ");
    if (typeof name === "string") return name;
    if (typeof code === "string") return code;
  }
  return "";
}
