"use client";

import type { ActionDef } from "./modal-store";
import { openAction } from "./modal-store";
import {
  UserPlus,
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
  HeartPulse,
  ShieldCheck,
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
  BarChart3,
  MessageSquare,
  Tag,
  BookOpen,
  CalendarClock,
  Target,
  type LucideIcon,
} from "lucide-react";

// Common option sets
const DEPTS = [
  { label: "Engineering", value: "engineering" },
  { label: "Sales", value: "sales" },
  { label: "Design", value: "design" },
  { label: "Operations", value: "operations" },
  { label: "People", value: "people" },
  { label: "Finance", value: "finance" },
];

const LEAVE_TYPES = [
  { label: "Annual Leave", value: "annual" },
  { label: "Sick Leave", value: "sick" },
  { label: "Unpaid Leave", value: "unpaid" },
  { label: "Maternity", value: "maternity" },
  { label: "Paternity", value: "paternity" },
  { label: "Bereavement", value: "bereavement" },
];

const EXPENSE_CATS = [
  { label: "Travel", value: "travel" },
  { label: "Meals", value: "meals" },
  { label: "Equipment", value: "equipment" },
  { label: "Training", value: "training" },
  { label: "Software", value: "software" },
  { label: "Other", value: "other" },
];

const PRIORITY = [
  { label: "Low", value: "low" },
  { label: "Medium", value: "medium" },
  { label: "High", value: "high" },
  { label: "Urgent", value: "urgent" },
];

export const ACTION_REGISTRY: Record<string, ActionDef> = {
  // ─── People ────────────────────────────────────────────────
  "create-employee": {
    id: "create-employee",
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
          { name: "dateOfBirth", label: "Date of birth", type: "date" },
          { name: "location", label: "Home address", type: "text", placeholder: "742 Evergreen Terrace, San Francisco, US", colSpan: 2, required: true },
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
          { name: "hireDate", label: "Hire date", type: "date", required: true },
          { name: "startDate", label: "Start date", type: "date", required: true },
          { name: "probationEndDate", label: "Probation end date", type: "date" },
          { name: "contractEndDate", label: "Contract end date", type: "date" },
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
          { name: "basicSalary", label: "Monthly base salary", type: "number", placeholder: "7916", required: true },
          { name: "salary", label: "Annual salary", type: "computed", computeFrom: "basicSalary",
            compute: (monthly) => (monthly === "" || monthly === undefined || monthly === null ? undefined : Number(monthly) * 12),
            helper: "Auto-calculated" },
          { name: "currency", label: "Currency", type: "select", optionsSource: "currencies", default: "USD" },
          { name: "bankName", label: "Bank name", type: "text", placeholder: "Chase" },
          { name: "bankAccountNumber", label: "Bank account number", type: "text", placeholder: "****4521" },
          { name: "bankBranchCode", label: "Bank branch code", type: "text", placeholder: "SF-001" },
          { name: "legalEntityId", label: "Legal entity", type: "select", options: [
            { label: "OrbitaHR Inc. (US)", value: "le1" },
            { label: "OrbitaHR Ltd (UK)", value: "le2" },
          ]},
        ],
      },
      {
        title: "Emergency & Biometric",
        description: "Emergency contact and biometric enrollment",
        fields: [
          { name: "emergencyContactName", label: "Emergency contact name", type: "text", placeholder: "Jane Doe" },
          { name: "emergencyContactPhone", label: "Emergency contact phone", type: "tel", placeholder: "+1 (415) 555-0100" },
          { name: "emergencyContactRelation", label: "Relationship", type: "select", options: [
            { label: "Spouse", value: "spouse" },
            { label: "Parent", value: "parent" },
            { label: "Sibling", value: "sibling" },
            { label: "Friend", value: "friend" },
            { label: "Other", value: "other" },
          ]},
          { name: "biometricId", label: "Biometric ID", type: "text", placeholder: "1001" },
          { name: "avatarUrl", label: "Profile photo", type: "avatar", colSpan: 2 },
        ],
      },
    ],
    onSubmit: (v) => `${v.firstName} ${v.lastName} added. Onboarding kicked off.`,
  },

  "create-leave": {
    id: "create-leave",
    title: "Request Leave",
    description: "Submit a new leave request for approval.",
    icon: CalendarDays,
    iconTone: "warning",
    submitLabel: "Submit request",
    fields: [
      { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypes", required: true },
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", helper: "Leave blank to request for yourself" },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "endDate", label: "End date", type: "date", required: true },
      { name: "halfDay", label: "Half day", type: "toggle" },
      { name: "reason", label: "Reason / notes", type: "textarea", placeholder: "Brief reason for your leave...", colSpan: 2, rows: 3 },
    ],
    onSubmit: () => `Leave request submitted. Approver notified — you'll hear back within 2 business days.`,
  },

  "create-leave-type": {
    id: "create-leave-type",
    title: "New Leave Type",
    description: "Add a leave category employees can request against.",
    icon: Tag,
    iconTone: "primary",
    submitLabel: "Create leave type",
    fields: [
      { name: "name", label: "Name", type: "text", placeholder: "Annual Leave", required: true, colSpan: 2 },
      { name: "code", label: "Code", type: "text", placeholder: "annual", required: true, helper: "Lowercase, unique — used internally" },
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
          { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypes", required: true, colSpan: 2 },
          { name: "name", label: "Policy name", type: "text", placeholder: "Standard Annual Leave Policy", required: true, colSpan: 2 },
          { name: "scope", label: "Applies to", type: "select", default: "workspace", options: [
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
    title: "Submit Expense Claim",
    description: "File a new expense for reimbursement.",
    icon: Receipt,
    iconTone: "info",
    submitLabel: "Submit claim",
    fields: [
      { name: "title", label: "Claim title", type: "text", placeholder: "e.g. NYC Client Meeting Travel", required: true, colSpan: 2 },
      { name: "category", label: "Category", type: "select", options: EXPENSE_CATS, required: true },
      { name: "totalAmount", label: "Total amount", type: "number", placeholder: "0.00", required: true },
      { name: "currency", label: "Currency", type: "select", options: [
        { label: "USD ($)", value: "USD" },
        { label: "EUR (€)", value: "EUR" },
        { label: "GBP (£)", value: "GBP" },
      ], default: "USD", required: true },
      { name: "date", label: "Expense date", type: "date", required: true },
      { name: "submittedAt", label: "Submitted at", type: "date" },
      { name: "merchant", label: "Merchant", type: "text", placeholder: "e.g. United Airlines" },
      { name: "project", label: "Charge to project", type: "select", options: [
        { label: "General", value: "general" },
        { label: "Project Apollo", value: "apollo" },
        { label: "Customer Success", value: "cs" },
      ]},
      { name: "description", label: "Description", type: "textarea", placeholder: "Business purpose...", colSpan: 2 },
      { name: "receipt", label: "Receipt attached", type: "checkbox", placeholder: "I confirm a receipt is attached" },
    ],
    fieldMap: { totalAmount: "totalAmount", date: "submittedAt", hasReceipt: "hasReceipt" },
    onSubmit: (v) => `Expense claim of ${v.currency ?? "USD"} ${v.totalAmount} submitted to your manager for approval.`,
  },

  "create-job": {
    id: "create-job",
    title: "Post a New Job",
    description: "Create a new job posting and open the hiring pipeline.",
    icon: Briefcase,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Publish job",
    fields: [
      { name: "title", label: "Job title", type: "text", placeholder: "Senior Product Engineer", required: true, colSpan: 2 },
      { name: "department", label: "Department", type: "select", options: DEPTS, required: true },
      { name: "location", label: "Location", type: "text", placeholder: "Remote · US" },
      { name: "type", label: "Employment type", type: "select", options: [
        { label: "Full-time", value: "FULL_TIME" },
        { label: "Part-time", value: "PART_TIME" },
        { label: "Contract", value: "CONTRACT" },
        { label: "Internship", value: "INTERNSHIP" },
        { label: "Freelance", value: "FREELANCE" },
      ], default: "FULL_TIME", required: true },
      { name: "isRemote", label: "Remote eligible", type: "toggle", default: false },
      { name: "openings", label: "Number of openings", type: "number", default: 1, min: 1 },
      { name: "experienceLevel", label: "Experience level", type: "text", placeholder: "Senior · 5+ years" },
      { name: "level", label: "Seniority", type: "select", options: [
        { label: "Entry", value: "entry" },
        { label: "Mid", value: "mid" },
        { label: "Senior", value: "senior" },
        { label: "Lead", value: "lead" },
        { label: "Manager", value: "manager" },
      ]},
      { name: "salaryMin", label: "Salary min (USD)", type: "number", placeholder: "80000" },
      { name: "salaryMax", label: "Salary max (USD)", type: "number", placeholder: "120000" },
      { name: "deadline", label: "Application deadline", type: "date" },
      { name: "createdById", label: "Hiring manager (creator)", type: "select", options: [
        { label: "Alex Morgan", value: "e1" },
        { label: "Sarah Chen", value: "e2" },
        { label: "Marcus Reid", value: "e3" },
        { label: "Priya Patel", value: "e4" },
        { label: "Diego Torres", value: "e5" },
      ]},
      { name: "description", label: "Job description", type: "textarea", placeholder: "Describe the role, responsibilities, and requirements...", colSpan: 2, rows: 4 },
      { name: "skills", label: "Required skills", type: "tags", placeholder: "Type a skill + Enter", colSpan: 2 },
    ],
    onSubmit: (v) => `Job "${v.title}" published to ${v.location}. Pipeline ready for candidates.`,
  },

  "create-announcement": {
    id: "create-announcement",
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
      { name: "audience", label: "Audience", type: "select", options: [
        { label: "Everyone", value: "all" },
        { label: "Engineering", value: "eng" },
        { label: "Sales", value: "sales" },
        { label: "Managers only", value: "managers" },
      ]},
      { name: "pin", label: "Pin to top of feed", type: "toggle" },
      { name: "body", label: "Message", type: "textarea", placeholder: "Write your announcement...", colSpan: 2, rows: 5 },
    ],
    onSubmit: () => `Announcement published to your selected audience. Tracking engagement now.`,
  },

  "create-payroll-run": {
    id: "create-payroll-run",
    title: "Run Payroll",
    description: "Start a new payroll cycle for a period.",
    icon: Wallet,
    iconTone: "primary",
    size: "lg",
    submitLabel: "Start payroll run",
    fields: [
      { name: "userId", label: "Employee", type: "select", options: [
        { label: "Alex Morgan", value: "e1" },
        { label: "Sarah Chen", value: "e2" },
        { label: "Marcus Reid", value: "e3" },
        { label: "Priya Patel", value: "e4" },
        { label: "Diego Torres", value: "e5" },
      ], required: true },
      { name: "month", label: "Month", type: "select", options: [
        { label: "January", value: "1" },
        { label: "February", value: "2" },
        { label: "March", value: "3" },
        { label: "April", value: "4" },
        { label: "May", value: "5" },
        { label: "June", value: "6" },
        { label: "July", value: "7" },
        { label: "August", value: "8" },
        { label: "September", value: "9" },
        { label: "October", value: "10" },
        { label: "November", value: "11" },
        { label: "December", value: "12" },
      ], required: true },
      { name: "year", label: "Year", type: "number", placeholder: "2025", required: true },
      { name: "baseSalary", label: "Base salary", type: "number", placeholder: "18166", required: true },
      { name: "allowances", label: "Allowances", type: "number", placeholder: "2000", default: 0 },
      { name: "deductions", label: "Deductions", type: "number", placeholder: "5000", default: 0 },
      { name: "netSalary", label: "Net salary (computed)", type: "number", placeholder: "15166", helper: "base + allowances − deductions" },
      { name: "currency", label: "Currency", type: "select", options: [
        { label: "USD ($)", value: "USD" },
        { label: "EUR (€)", value: "EUR" },
        { label: "GBP (£)", value: "GBP" },
      ], default: "USD", required: true },
      { name: "period", label: "Pay period", type: "select", options: [
        { label: "April 2025 (Monthly)", value: "apr-2025" },
        { label: "May 2025 (Monthly)", value: "may-2025" },
        { label: "Off-cycle bonus", value: "offcycle-bonus" },
      ], required: true },
      { name: "type", label: "Run type", type: "select", options: [
        { label: "Monthly", value: "Monthly" },
        { label: "Off-cycle", value: "Off-cycle" },
        { label: "Bonus", value: "Bonus" },
        { label: "Final", value: "Final" },
      ], default: "Monthly" },
      { name: "runDate", label: "Run date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Pending", value: "PENDING" },
        { label: "Processed", value: "PROCESSED" },
        { label: "Paid", value: "PAID" },
      ], default: "PENDING" },
      { name: "includeContractors", label: "Include contractors", type: "toggle" },
      { name: "notes", label: "Notes", type: "textarea", placeholder: "Any special instructions...", colSpan: 2 },
    ],
    fieldMap: { period: "period", runDate: "payDate" },
    onSubmit: () => `Payroll run initiated. 248 payslips queued — review by Apr 26, payout Apr 28.`,
  },

  "create-asset": {
    id: "create-asset",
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
      { name: "purchasePrice", label: "Purchase price (USD)", type: "number", placeholder: "2400" },
      { name: "currentValue", label: "Current value (USD)", type: "number", placeholder: "2400" },
      { name: "purchaseDate", label: "Purchase date", type: "date" },
      { name: "location", label: "Storage location", type: "text", placeholder: "SF Office · Cabinet B" },
      { name: "vendor", label: "Vendor", type: "text", placeholder: "Apple" },
    ],
    fieldMap: { serial: "serialNumber", value: "currentValue", purchaseCost: "purchasePrice", purchaseDate: "purchaseDate", tag: "assetTag" },
    onSubmit: (v) => `Asset "${v.name}" registered. Tag generated — ready to assign.`,
  },

  "create-attendance": {
    id: "create-attendance",
    title: "Log Attendance",
    description: "Manually record a check-in / check-out for an employee.",
    icon: Clock,
    iconTone: "info",
    submitLabel: "Save record",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "checkIn", label: "Check-in (HH:mm)", type: "text", placeholder: "09:02" },
      { name: "checkOut", label: "Check-out (HH:mm)", type: "text", placeholder: "17:15" },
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
      ], default: "WEB", required: true },
      { name: "isRemote", label: "Remote work", type: "toggle", default: false },
      { name: "notes", label: "Notes", type: "textarea", placeholder: "Optional remarks...", colSpan: 2, rows: 2 },
    ],
    onSubmit: (v) => `Attendance logged for ${v.employeeId} on ${v.date} (${v.status}).`,
  },

  "assign-asset": {
    id: "assign-asset",
    title: "Assign Asset",
    description: "Allocate an asset to an employee.",
    icon: Boxes,
    iconTone: "info",
    submitLabel: "Assign asset",
    fields: [
      { name: "employee", label: "Assign to", type: "select", options: [
        { label: "Sarah Chen", value: "sarah" },
        { label: "Marcus Reid", value: "marcus" },
        { label: "Priya Patel", value: "priya" },
      ], required: true },
      { name: "condition", label: "Handover condition", type: "select", options: [
        { label: "New", value: "new" },
        { label: "Good", value: "good" },
        { label: "Fair", value: "fair" },
      ]},
      { name: "expectedReturn", label: "Expected return date", type: "date" },
      { name: "notes", label: "Notes", type: "textarea", placeholder: "Any handover notes...", colSpan: 2 },
    ],
    onSubmit: () => `Asset assigned. Employee notified — signature request sent.`,
  },

  "upload-document": {
    id: "upload-document",
    title: "Upload Document",
    description: "Add a document to the repository.",
    icon: Upload,
    iconTone: "primary",
    submitLabel: "Upload",
    fields: [
      { name: "name", label: "Document name", type: "text", placeholder: "Q1 2025 Board Deck.pdf", required: true, colSpan: 2 },
      { name: "folder", label: "Folder", type: "select", options: [
        { label: "Finance", value: "finance" },
        { label: "People", value: "people" },
        { label: "Legal", value: "legal" },
        { label: "Engineering", value: "eng" },
      ], required: true },
      { name: "visibility", label: "Visibility", type: "select", options: [
        { label: "Private", value: "private" },
        { label: "Team", value: "team" },
        { label: "Company", value: "company" },
      ]},
      { name: "requireSignature", label: "Require e-signature", type: "toggle" },
      { name: "tags", label: "Tags", type: "tags", placeholder: "Add tag + Enter", colSpan: 2 },
    ],
    onSubmit: () => `Document uploaded. Indexed and ready to share.`,
  },

  "create-encashment": {
    id: "create-encashment",
    title: "Leave Encashment Request",
    description: "Convert unused leave balance to payout.",
    icon: Banknote,
    iconTone: "success",
    submitLabel: "Submit request",
    fields: [
      { name: "leaveTypeId", label: "Leave type", type: "select", optionsSource: "leaveTypesEncashable", required: true, helper: "Only leave types marked encashable are shown" },
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", helper: "Leave blank to request for yourself" },
      { name: "days", label: "Days to encash", type: "number", placeholder: "5", required: true, min: 1 },
      { name: "ratePerDay", label: "Rate per day ($)", type: "number", placeholder: "150", required: true, min: 1 },
    ],
    onSubmit: (v) => `Encashment request for ${v.days} day(s) submitted. Estimated payout: $${(v.days * v.ratePerDay).toLocaleString()}.`,
  },

  "create-interview": {
    id: "create-interview",
    title: "Schedule Interview",
    description: "Book an interview with a candidate.",
    icon: Video,
    iconTone: "info",
    submitLabel: "Schedule interview",
    fields: [
      { name: "candidate", label: "Candidate", type: "text", placeholder: "Full name", required: true },
      { name: "role", label: "Interviewing for", type: "text", placeholder: "Senior Engineer", required: true },
      { name: "type", label: "Interview type", type: "select", options: [
        { label: "Screening call", value: "screening" },
        { label: "Technical", value: "technical" },
        { label: "System design", value: "system" },
        { label: "Cultural", value: "cultural" },
        { label: "Panel", value: "panel" },
      ], required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "time", label: "Time", type: "text", placeholder: "10:30 AM" },
      { name: "interviewers", label: "Interviewers", type: "tags", placeholder: "Add name + Enter", colSpan: 2 },
      { name: "notes", label: "Agenda / notes", type: "textarea", placeholder: "Focus areas, prep...", colSpan: 2 },
    ],
    onSubmit: () => `Interview scheduled. Calendar invites sent to candidate and interviewers.`,
  },

  "create-overtime": {
    id: "create-overtime",
    title: "Overtime Request",
    description: "Log overtime hours for approval.",
    icon: Clock,
    iconTone: "warning",
    submitLabel: "Submit",
    fields: [
      { name: "employeeId", label: "Employee", type: "select", optionsSource: "employees", helper: "Leave blank to log for yourself" },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "hours", label: "Hours", type: "number", placeholder: "2.5", required: true, min: 0.5, max: 12 },
      { name: "rate", label: "Rate", type: "select", options: [
        { label: "1.5× (standard)", value: "1.5" },
        { label: "2.0× (weekend)", value: "2.0" },
        { label: "2.5× (holiday)", value: "2.5" },
      ]},
      { name: "reason", label: "Reason", type: "textarea", placeholder: "What did you work on?", colSpan: 2 },
    ],
    onSubmit: (v) => `Overtime logged: ${v.hours}h at ${v.rate}× rate. Submitted for approval.`,
  },

  "create-project": {
    id: "create-project",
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
      { name: "members", label: "Team members", type: "tags", placeholder: "Add name + Enter", colSpan: 2 },
    ],
    onSubmit: (v) => `Project "${v.name}" created. Board, timeline, and docs ready.`,
  },

  "create-shift": {
    id: "create-shift",
    title: "Create Shift",
    description: "Define a new shift pattern.",
    icon: Clock,
    iconTone: "info",
    submitLabel: "Create shift",
    fields: [
      { name: "name", label: "Shift name", type: "text", placeholder: "Morning Shift", required: true },
      { name: "start", label: "Start time", type: "text", placeholder: "09:00", required: true },
      { name: "end", label: "End time", type: "text", placeholder: "17:00", required: true },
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
      ]},
      { name: "duration", label: "Duration (weeks)", type: "number", default: 4, min: 1 },
      { name: "startDate", label: "Start date", type: "date" },
      { name: "description", label: "Description", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Wellness program launched. Invitations sent to all employees.`,
  },

  "create-policy": {
    id: "create-policy",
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
        { label: "Legal", value: "legal" },
      ], required: true },
      { name: "version", label: "Version", type: "text", default: "1.0" },
      { name: "effectiveDate", label: "Effective date", type: "date", required: true },
      { name: "requireAck", label: "Require acknowledgment", type: "toggle" },
      { name: "body", label: "Policy content", type: "textarea", placeholder: "Full policy text...", colSpan: 2, rows: 5 },
    ],
    onSubmit: () => `Policy published. 248 acknowledgment requests sent to employees.`,
  },

  "create-review": {
    id: "create-review",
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
      { name: "reviewerId", label: "Reviewer", type: "select", optionsSource: "employees" },
      { name: "templateId", label: "Template", type: "select", optionsSource: "performanceTemplates" },
      { name: "dueDate", label: "Due date", type: "date", required: true },
      { name: "status", label: "Status", type: "select", options: [
        { label: "Not started", value: "NOT_STARTED" },
        { label: "In progress", value: "IN_PROGRESS" },
        { label: "Submitted", value: "SUBMITTED" },
        { label: "Completed", value: "COMPLETED" },
      ], default: "NOT_STARTED" },
      { name: "score", label: "Score (0–5)", type: "number", min: 0, max: 5 },
      { name: "comments", label: "Notes", type: "textarea", placeholder: "Context for the reviewer…", colSpan: 2, rows: 3 },
    ],
  },

  "create-cycle": {
    id: "create-cycle",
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

  "create-announcement-quick": {
    id: "create-announcement-quick",
    title: "Send Quick Update",
    description: "Post a short update to your team.",
    icon: Bell,
    iconTone: "emerald",
    submitLabel: "Send",
    fields: [
      { name: "message", label: "Message", type: "textarea", placeholder: "What's the update?", required: true, colSpan: 2, rows: 3 },
      { name: "channel", label: "Post to", type: "select", options: [
        { label: "#general", value: "general" },
        { label: "#engineering", value: "eng" },
        { label: "#announcements", value: "announce" },
      ]},
    ],
    onSubmit: () => `Update posted to your channel.`,
  },

  "create-kudos": {
    id: "create-kudos",
    title: "Give Kudos",
    description: "Recognize a colleague's great work.",
    icon: Award,
    iconTone: "emerald",
    submitLabel: "Send kudos",
    fields: [
      { name: "toUserId", label: "Recipient", type: "select", optionsSource: "employees", required: true },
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

  "create-one-on-one": {
    id: "create-one-on-one",
    title: "Schedule 1:1",
    description: "Book a one-on-one with a team member.",
    icon: CalendarDays,
    iconTone: "primary",
    submitLabel: "Schedule 1:1",
    fields: [
      { name: "attendeeId", label: "Team member", type: "select", optionsSource: "employees", required: true, colSpan: 2 },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "time", label: "Time", type: "text", placeholder: "10:30", helper: "24h HH:mm — defaults to 09:00" },
      { name: "durationMinutes", label: "Duration", type: "select", options: [
        { label: "15 minutes", value: "15" },
        { label: "30 minutes", value: "30" },
        { label: "45 minutes", value: "45" },
        { label: "60 minutes", value: "60" },
      ], default: "30" },
      { name: "location", label: "Location", type: "text", placeholder: "Zoom · Room 4 · Coffee" },
      { name: "meetingLink", label: "Meeting link", type: "text", placeholder: "https://meet.google.com/…", colSpan: 2 },
      { name: "agenda", label: "Agenda", type: "textarea", placeholder: "Topics to cover…", colSpan: 2, rows: 3 },
    ],
    onSubmit: () => `1:1 scheduled.`,
  },

  "import-data": {
    id: "import-data",
    title: "Import Data",
    description: "Bulk import via CSV file.",
    icon: Upload,
    iconTone: "info",
    submitLabel: "Start import",
    fields: [
      { name: "entity", label: "What to import", type: "select", options: [
        { label: "Employees", value: "employees" },
        { label: "Assets", value: "assets" },
        { label: "Leave balances", value: "leave" },
        { label: "Salary components", value: "salary" },
      ], required: true },
      { name: "file", label: "CSV file", type: "text", placeholder: "Click to upload or drag CSV", required: true, colSpan: 2 },
      { name: "updateExisting", label: "Update existing records", type: "toggle" },
      { name: "dryRun", label: "Dry run first (preview only)", type: "toggle", default: true },
    ],
    onSubmit: (v) => `Import queued for ${v.entity}. You'll get an email when it's done.`,
  },

  "export-data": {
    id: "export-data",
    title: "Export Data",
    description: "Download data as CSV or Excel.",
    icon: FileText,
    iconTone: "info",
    submitLabel: "Generate export",
    fields: [
      { name: "format", label: "Format", type: "select", options: [
        { label: "CSV", value: "csv" },
        { label: "Excel (.xlsx)", value: "xlsx" },
        { label: "PDF report", value: "pdf" },
      ], required: true },
      { name: "range", label: "Date range", type: "select", options: [
        { label: "This month", value: "month" },
        { label: "Last 3 months", value: "quarter" },
        { label: "This year", value: "year" },
        { label: "All time", value: "all" },
      ]},
      { name: "include", label: "Include", type: "tags", placeholder: "fields to include", colSpan: 2 },
    ],
    onSubmit: () => `Export generating. We'll email the download link shortly.`,
  },
  "create-biometric-device": {
    id: "create-biometric-device",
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
      { name: "premium", label: "Monthly premium (USD)", type: "number", placeholder: "420", sensitive: true },
      { name: "coverage", label: "Coverage amount", type: "number", placeholder: "50000" },
      { name: "description", label: "Description", type: "textarea", colSpan: 2 },
    ],
    onSubmit: (v) => `Benefit plan "${v.name}" created. Ready for enrollment.`,
  },

  "enroll-benefit": {
    id: "enroll-benefit",
    title: "Enroll in Benefit",
    description: "Enroll an employee in a benefit plan.",
    icon: HeartHandshake,
    iconTone: "success",
    submitLabel: "Enroll",
    fields: [
      { name: "employee", label: "Employee", type: "select", options: [
        { label: "Sarah Chen", value: "sarah" },
        { label: "Marcus Reid", value: "marcus" },
        { label: "Priya Patel", value: "priya" },
      ], required: true },
      { name: "plan", label: "Benefit plan", type: "select", options: [
        { label: "Gold Health Plan", value: "gold" },
        { label: "Basic Dental", value: "dental" },
        { label: "401(k) Retirement", value: "401k" },
      ], required: true },
      { name: "dependents", label: "Number of dependents", type: "number", default: 0, min: 0 },
      { name: "effectiveDate", label: "Effective date", type: "date", required: true },
    ],
    onSubmit: () => `Enrollment submitted. Confirmation sent to employee.`,
  },

  "create-succession-plan": {
    id: "create-succession-plan",
    title: "New Succession Plan",
    description: "Define a succession plan for a key role.",
    icon: GitBranch,
    iconTone: "primary",
    submitLabel: "Create plan",
    fields: [
      { name: "role", label: "Key role", type: "text", placeholder: "VP Engineering", required: true, colSpan: 2 },
      { name: "holder", label: "Current holder", type: "select", options: [
        { label: "Sarah Chen", value: "sarah" },
        { label: "Diego Torres", value: "diego" },
      ], required: true },
      { name: "successor", label: "Identified successor", type: "select", options: [
        { label: "Marcus Reid", value: "marcus" },
        { label: "Priya Patel", value: "priya" },
      ]},
      { name: "readiness", label: "Readiness", type: "select", options: [
        { label: "Ready now", value: "now" },
        { label: "Ready in 1-2 years", value: "1-2y" },
        { label: "Ready in 3-5 years", value: "3-5y" },
      ]},
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Succession plan created and linked to the key role.`,
  },

  "create-workforce-scenario": {
    id: "create-workforce-scenario",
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
      { name: "targetHc", label: "Target headcount", type: "number", placeholder: "268" },
      { name: "budget", label: "Total budget (USD)", type: "number", placeholder: "25000000", sensitive: true },
      { name: "timeframe", label: "Timeframe", type: "select", options: [
        { label: "6 months", value: "6m" },
        { label: "1 year", value: "1y" },
        { label: "2 years", value: "2y" },
      ]},
      { name: "notes", label: "Assumptions & notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Scenario created. Forecast model ready to run.`,
  },

  "create-survey": {
    id: "create-survey",
    title: "New Pulse Survey",
    description: "Launch an engagement survey.",
    icon: Activity,
    iconTone: "info",
    submitLabel: "Launch survey",
    fields: [
      { name: "name", label: "Survey name", type: "text", placeholder: "Q2 Engagement Pulse", required: true, colSpan: 2 },
      { name: "audience", label: "Audience", type: "select", options: [
        { label: "All employees", value: "all" },
        { label: "Engineering", value: "eng" },
        { label: "Managers only", value: "managers" },
      ], required: true },
      { name: "deadline", label: "Response deadline", type: "date", required: true },
      { name: "anonymous", label: "Anonymous responses", type: "toggle", default: true },
      { name: "questions", label: "Questions (one per line)", type: "textarea", placeholder: "How satisfied are you?\\nDo you feel valued?", colSpan: 2, rows: 4 },
    ],
    onSubmit: () => `Survey launched. Invitations sent to selected audience.`,
  },

  "create-incident": {
    id: "create-incident",
    title: "New Disciplinary Incident",
    description: "Record a new disciplinary incident.",
    icon: Gavel,
    iconTone: "destructive",
    submitLabel: "Create case",
    fields: [
      { name: "employee", label: "Employee", type: "select", options: [
        { label: "Sarah Chen", value: "sarah" },
        { label: "Marcus Reid", value: "marcus" },
      ], required: true },
      { name: "type", label: "Incident type", type: "select", options: [
        { label: "Attendance", value: "attendance" },
        { label: "Performance", value: "performance" },
        { label: "Conduct", value: "conduct" },
        { label: "Safety", value: "safety" },
        { label: "Policy violation", value: "policy" },
      ], required: true },
      { name: "severity", label: "Severity", type: "select", options: [
        { label: "Low", value: "low" },
        { label: "Medium", value: "medium" },
        { label: "High", value: "high" },
        { label: "Critical", value: "critical" },
      ], required: true },
      { name: "date", label: "Incident date", type: "date", required: true },
      { name: "investigator", label: "Assigned investigator", type: "text", placeholder: "Priya Patel" },
      { name: "description", label: "Incident description", type: "textarea", placeholder: "What happened...", colSpan: 2, rows: 4 },
    ],
    onSubmit: () => `Case created. Investigator notified. Case ID generated.`,
  },

  "create-offboarding": {
    id: "create-offboarding",
    title: "Start Offboarding",
    description: "Initiate the exit process for an employee.",
    icon: LogOut,
    iconTone: "warning",
    submitLabel: "Start offboarding",
    fields: [
      { name: "employee", label: "Employee", type: "select", options: [
        { label: "Sarah Chen", value: "sarah" },
        { label: "Marcus Reid", value: "marcus" },
        { label: "Diego Torres", value: "diego" },
      ], required: true },
      { name: "exitDate", label: "Last working day", type: "date", required: true },
      { name: "reason", label: "Exit reason", type: "select", options: [
        { label: "Resignation", value: "resignation" },
        { label: "Termination", value: "termination" },
        { label: "End of contract", value: "contract" },
        { label: "Retirement", value: "retirement" },
      ], required: true },
      { name: "exitInterview", label: "Schedule exit interview", type: "toggle", default: true },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Offboarding initiated. Checklist created and assigned.`,
  },

  "create-onboarding-task": {
    id: "create-onboarding-task",
    title: "Add Onboarding Task",
    description: "Create a task in the onboarding checklist.",
    icon: LogIn,
    iconTone: "primary",
    submitLabel: "Add task",
    fields: [
      { name: "task", label: "Task name", type: "text", placeholder: "Set up laptop & accounts", required: true, colSpan: 2 },
      { name: "assignee", label: "Assign to", type: "select", options: [
        { label: "IT Team", value: "it" },
        { label: "HR Team", value: "hr" },
        { label: "Hiring Manager", value: "manager" },
        { label: "New hire", value: "newhire" },
      ], required: true },
      { name: "dueOffset", label: "Due (days after start)", type: "number", default: 1, min: 0 },
      { name: "priority", label: "Priority", type: "select", options: [
        { label: "Low", value: "low" },
        { label: "Medium", value: "medium" },
        { label: "High", value: "high" },
      ]},
    ],
    onSubmit: () => `Task added to onboarding template.`,
  },

  "create-report": {
    id: "create-report",
    title: "New Analytics Report",
    description: "Create a custom analytics report.",
    icon: BarChart3,
    iconTone: "info",
    submitLabel: "Generate report",
    fields: [
      { name: "name", label: "Report name", type: "text", placeholder: "Q2 Attrition Analysis", required: true, colSpan: 2 },
      { name: "type", label: "Report type", type: "select", options: [
        { label: "Headcount", value: "headcount" },
        { label: "Attrition", value: "attrition" },
        { label: "Compensation", value: "comp" },
        { label: "Diversity", value: "diversity" },
        { label: "Custom", value: "custom" },
      ], required: true },
      { name: "range", label: "Date range", type: "select", options: [
        { label: "Last 30 days", value: "30d" },
        { label: "Last quarter", value: "quarter" },
        { label: "Last year", value: "year" },
        { label: "All time", value: "all" },
      ]},
      { name: "format", label: "Output format", type: "select", options: [
        { label: "PDF", value: "pdf" },
        { label: "Excel", value: "xlsx" },
        { label: "Dashboard", value: "dashboard" },
      ]},
      { name: "schedule", label: "Schedule recurring", type: "toggle" },
    ],
    onSubmit: () => `Report generating. You'll be notified when it's ready.`,
  },

  "create-channel": {
    id: "create-channel",
    title: "New Channel",
    description: "Create a communication channel.",
    icon: MessageSquare,
    iconTone: "primary",
    submitLabel: "Create channel",
    fields: [
      { name: "name", label: "Channel name", type: "text", placeholder: "engineering-updates", required: true, colSpan: 2 },
      { name: "type", label: "Channel type", type: "select", options: [
        { label: "Public", value: "public" },
        { label: "Private", value: "private" },
        { label: "Announcement", value: "announce" },
      ], required: true },
      { name: "description", label: "Description", type: "text", placeholder: "What's this channel about?" },
      { name: "members", label: "Initial members", type: "tags", placeholder: "Add name + Enter", colSpan: 2 },
    ],
    onSubmit: (v) => `Channel #${v.name} created.`,
  },

  "create-disciplinary-action": {
    id: "create-disciplinary-action",
    title: "Record Disciplinary Action",
    description: "Log an action taken on a disciplinary case.",
    icon: Gavel,
    iconTone: "destructive",
    submitLabel: "Record action",
    fields: [
      { name: "caseId", label: "Case ID", type: "text", placeholder: "DISC-2025-004", required: true },
      { name: "action", label: "Action taken", type: "select", options: [
        { label: "Verbal warning", value: "verbal" },
        { label: "Written warning", value: "written" },
        { label: "Suspension", value: "suspension" },
        { label: "Termination", value: "termination" },
        { label: "Cleared", value: "cleared" },
      ], required: true },
      { name: "date", label: "Action date", type: "date", required: true },
      { name: "notes", label: "Notes", type: "textarea", colSpan: 2 },
    ],
    onSubmit: () => `Action recorded on case. Employee and manager notified.`,
  },
};

export type ActionId = keyof typeof ACTION_REGISTRY;

// Open a registered action by id
// Map action IDs to their CRUD entity. When set, the ModalHost calls the service layer.
const ACTION_ENTITY_MAP: Record<string, { entity: string; mode: "create" | "update" }> = {
  "create-employee": { entity: "employees", mode: "create" },
  "create-leave": { entity: "leave", mode: "create" },
  "create-leave-type": { entity: "leaveTypes", mode: "create" },
  "create-leave-policy": { entity: "leavePolicies", mode: "create" },
  "create-expense": { entity: "expenses", mode: "create" },
  "create-asset": { entity: "assets", mode: "create" },
  "create-attendance": { entity: "attendance", mode: "create" },
  "create-job": { entity: "jobs", mode: "create" },
  "create-announcement": { entity: "announcements", mode: "create" },
  "create-payroll-run": { entity: "payroll", mode: "create" },
  "upload-document": { entity: "documents", mode: "create" },
  "create-encashment": { entity: "leave-encashment", mode: "create" },
  "create-interview": { entity: "interviews", mode: "create" },
  "create-overtime": { entity: "overtime", mode: "create" },
  "create-project": { entity: "projects", mode: "create" },
  "create-shift": { entity: "schedules", mode: "create" },
  "assign-schedule": { entity: "scheduleAssignments", mode: "create" },
  "create-holiday": { entity: "publicHolidays", mode: "create" },
  "create-wellness": { entity: "wellness", mode: "create" },
  "create-policy": { entity: "compliance", mode: "create" },
  "create-review": { entity: "performanceReviews", mode: "create" },
  "create-cycle": { entity: "performanceCycles", mode: "create" },
  "create-biometric-device": { entity: "biometric", mode: "create" },
  "create-benefit-plan": { entity: "benefits", mode: "create" },
  "create-succession-plan": { entity: "succession", mode: "create" },
  "create-workforce-scenario": { entity: "workforce", mode: "create" },
  "create-incident": { entity: "disciplinary", mode: "create" },
  "create-offboarding": { entity: "employees", mode: "update" },
  "create-channel": { entity: "channels", mode: "create" },
  "create-kudos": { entity: "recognition", mode: "create" },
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
    submitLabel: "Save changes",
    crudEntity: entity,
    crudMode: "update" as const,
    editId,
    ...overrides,
  });
}

// Helper: trigger an export toast (lightweight, no form)
export function quickExport(label = "data") {
  // dynamic import to keep this module light
  import("sonner").then(({ toast }) => {
    toast.promise(
      new Promise((r) => setTimeout(r, 1400)),
      {
        loading: `Exporting ${label}...`,
        success: `${label.charAt(0).toUpperCase() + label.slice(1)} exported — check your downloads`,
        error: "Export failed",
      },
    );
  });
}
