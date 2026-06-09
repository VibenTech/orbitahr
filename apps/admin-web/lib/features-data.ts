/* ─────────────────────────────────────────────────────────────────────────
   WorkSyncPro — Shared FEATURES_DATA
   Pure data: no React imports. Safe to use in server components + layouts.
──────────────────────────────────────────────────────────────────────────── */

export type MockupType =
  | "directory" | "chart" | "vault" | "devices"
  | "attendance" | "payroll" | "reviews" | "sandbox" | "matrix" | "default"

export interface FeatureDetails {
  title: string
  category: string
  headline: string
  description: string
  highlights: { name: string; desc: string }[]
  roi: { label: string; value: string }
  iconName: string
  mockupType: MockupType
  stats: { label: string; value: string }[]
  /** 2–3 FAQs injected into JSON-LD FAQPage schema */
  faqs?: { q: string; a: string }[]
}

export const FEATURES_DATA: Record<string, FeatureDetails> = {

  /* ── Core HR ─────────────────────────────────────────── */
  "employee-directory": {
    title: "Employee Directory",
    category: "Core HR",
    headline: "Your entire workforce, searchable in real-time",
    description: "Say goodbye to scattered spreadsheets. WorkSyncPro's employee directory acts as your single source of truth for employee data, role histories, contact info, and structural mappings.",
    highlights: [
      { name: "Rich Custom Fields", desc: "Add any data point needed for local compliance or company structure." },
      { name: "Time-Travel Audits", desc: "Review complete job histories and historical profiles with exact dates." },
      { name: "Smart Search", desc: "Instant matching by name, skill, role, or department." },
    ],
    roi: { label: "Data retrieval speedup", value: "95%" },
    stats: [{ label: "Avg search time", value: "<0.5s" }, { label: "Custom fields", value: "Unlimited" }, { label: "Data export", value: "CSV / JSON" }],
    iconName: "Users", mockupType: "directory",
    faqs: [
      { q: "Can I add custom fields to employee profiles?", a: "Yes — WorkSyncPro supports unlimited custom fields per employee record, configurable without code." },
      { q: "How fast is the employee search?", a: "Search results appear in under 0.5 seconds across all fields including custom attributes." },
    ],
  },
  "org-chart": {
    title: "Organization Chart",
    category: "Core HR",
    headline: "Visualize reporting lines automatically",
    description: "An interactive organization chart that dynamically reconstructs reporting structures as departments are updated, candidates hired, or promotions approved.",
    highlights: [
      { name: "Interactive Pan & Zoom", desc: "Navigate deep team structures and departmental subdivisions smoothly." },
      { name: "Export & Share", desc: "Download high-res snapshots for internal design reviews." },
      { name: "Instant Updates", desc: "No manual drawing tools required. Reflects changes in real-time." },
    ],
    roi: { label: "Org mapping overhead", value: "Zero" },
    stats: [{ label: "Levels supported", value: "Unlimited" }, { label: "Update latency", value: "Real-time" }, { label: "Export formats", value: "PNG / PDF" }],
    iconName: "LayoutDashboard", mockupType: "chart",
    faqs: [
      { q: "Does the org chart update automatically?", a: "Yes — every hire, promotion, or department change is reflected in the org chart in real time without manual intervention." },
      { q: "Can I export the org chart?", a: "Yes — export as high-resolution PNG or PDF for board decks and internal reviews." },
    ],
  },
  "document-vault": {
    title: "Document Vault",
    category: "Core HR",
    headline: "Secure, encrypted workforce file storage",
    description: "Store contracts, NDAs, health declarations, and legal policies. Full compliance-ready document vault with digital sign-offs and expiry warnings.",
    highlights: [
      { name: "Role-Based Access", desc: "Fine-grained permission rings secure sensitive pay documents." },
      { name: "E-Signatures", desc: "Request digital signatures for policies and onboarding booklets." },
      { name: "Expiry Reminders", desc: "Get notifications before certifications or compliance docs expire." },
    ],
    roi: { label: "Filing speed improvement", value: "80%" },
    stats: [{ label: "Encryption", value: "AES-256" }, { label: "Signature types", value: "3 methods" }, { label: "Storage", value: "Unlimited" }],
    iconName: "FileText", mockupType: "vault",
    faqs: [
      { q: "How is document storage encrypted?", a: "All documents are encrypted at rest using AES-256 and in transit using TLS 1.3." },
      { q: "Can employees sign documents digitally?", a: "Yes — WorkSyncPro supports three e-signature methods including mobile-compatible touch signatures." },
    ],
  },
  "asset-management": {
    title: "Asset Management",
    category: "Core HR",
    headline: "Hardware and device lifecycle tracker",
    description: "Monitor hardware assignments, tracking serial numbers, conditions, and custody logs. Integrates with onboarding to provision equipment automatically.",
    highlights: [
      { name: "Auto-Generated Tags", desc: "Unique tags like AST-00001 track device custody records." },
      { name: "Acknowledge Alerts", desc: "Prompt employees to acknowledge receipt of laptops upon delivery." },
      { name: "Return Checklists", desc: "De-provision and return hardware cleanly during exit offboarding." },
    ],
    roi: { label: "Unreturned hardware loss", value: "0%" },
    stats: [{ label: "Asset types", value: "Unlimited" }, { label: "Audit trail", value: "Immutable" }, { label: "Condition states", value: "6 stages" }],
    iconName: "Zap", mockupType: "devices",
    faqs: [
      { q: "Does asset management integrate with onboarding?", a: "Yes — assets can be auto-assigned during onboarding flows and return checklists triggered on offboarding." },
      { q: "Can employees acknowledge receiving equipment?", a: "Yes — employees receive an acknowledgement prompt and must confirm receipt digitally." },
    ],
  },
  "global-compliance": {
    title: "Global Compliance & Visas",
    category: "Core HR",
    headline: "Multi-entity registry, visa tracker, and GDPR portal",
    description: "Run regional entities in local currencies, track work visa expiration alerts, submit GDPR erasure requests, and pre-seed statutory labor compliance checklists.",
    highlights: [
      { name: "90-Day Visa Warning", desc: "Warns HR admins and employees before work authorization documents expire." },
      { name: "GDPR Right to Be Forgotten", desc: "Scrubs personal data automatically while maintaining relational business history." },
      { name: "Statutory Checklists", desc: "Pre-seeds tax and labor checklists for the US, UK, Germany, and France." },
    ],
    roi: { label: "Compliance audit rating", value: "100%" },
    stats: [{ label: "Countries covered", value: "50+" }, { label: "GDPR requests", value: "Auto-handled" }, { label: "Visa alert lead time", value: "90 days" }],
    iconName: "Globe", mockupType: "default",
    faqs: [
      { q: "How does GDPR right to be forgotten work?", a: "WorkSyncPro scrubs all PII fields while preserving anonymized business records to avoid breaking payroll and compliance history." },
      { q: "Which countries have statutory compliance checklists?", a: "Pre-seeded checklists cover the US (I-9, W-4), UK (P45/P46), Germany (Social Security), and France (DPAE, Mutuelle) with more added regularly." },
    ],
  },
  "live-dashboard": {
    title: "Live Dashboard",
    category: "Core HR",
    headline: "Real-time workforce metrics at a glance",
    description: "An always-current command center surfacing headcount, attendance, payroll, and leave metrics across the entire organization in real time.",
    highlights: [
      { name: "Real-Time KPIs", desc: "Headcount, absenteeism, and cost metrics refresh continuously." },
      { name: "Role-Based Views", desc: "HR, managers, and executives each see a tailored metric set." },
      { name: "Drill-Down Panels", desc: "Click any metric to explore the underlying employee data." },
    ],
    roi: { label: "Decision latency reduction", value: "80%" },
    stats: [{ label: "Refresh rate", value: "Real-time" }, { label: "Metric library", value: "40+ KPIs" }, { label: "Views", value: "Role-based" }],
    iconName: "Activity", mockupType: "reviews",
    faqs: [
      { q: "How often does the dashboard refresh?", a: "The WorkSyncPro live dashboard refreshes in real time — headcount, attendance, and payroll KPIs update as events occur." },
    ],
  },
  "employee-self-service": {
    title: "Employee Self-Service",
    category: "Core HR",
    headline: "Give employees control of their own data",
    description: "Employees update personal info, download payslips, request leave, and view performance history — without raising an HR ticket.",
    highlights: [
      { name: "Profile Updates", desc: "Employees edit contact, bank, and personal details directly." },
      { name: "Payslip Access", desc: "View and download all historical payslips on demand." },
      { name: "Leave Requests", desc: "Submit, track, and manage leave balances without HR intervention." },
    ],
    roi: { label: "HR ticket reduction", value: "60%" },
    stats: [{ label: "Self-service actions", value: "20+" }, { label: "Mobile", value: "Full support" }, { label: "Languages", value: "Multi-locale" }],
    iconName: "Users", mockupType: "directory",
    faqs: [
      { q: "Can employees update their own bank account details?", a: "Yes — employees can update personal, contact, and banking information directly from their self-service portal, with HR notified of changes." },
    ],
  },
  "team-view": {
    title: "Team View",
    category: "Core HR",
    headline: "Managers see their full team in one panel",
    description: "A manager-specific lens showing each direct report's schedule, leave balance, task list, and performance rating on a single consolidated screen.",
    highlights: [
      { name: "Attendance Overview", desc: "See who is present, late, or on leave across the entire team." },
      { name: "Leave Summary", desc: "Track remaining leave quotas and pending approvals for direct reports." },
      { name: "Performance Snapshot", desc: "Quick performance ratings and goal progress per team member." },
    ],
    roi: { label: "Manager visibility improvement", value: "+70%" },
    stats: [{ label: "Depth", value: "Unlimited levels" }, { label: "Refresh", value: "Real-time" }, { label: "Filters", value: "Dept / Role" }],
    iconName: "Users", mockupType: "default",
    faqs: [
      { q: "Does team view show indirect reports?", a: "Yes — managers can toggle between direct reports only or full team hierarchy across all levels." },
    ],
  },

  /* ── Time & Leave ────────────────────────────────────── */
  "attendance": {
    title: "Attendance & QR Scan",
    category: "Time & Leave",
    headline: "Geofenced and touch-free time tracking",
    description: "Capture shifts accurately. Features GPS coordinate logging, geofencing, QR code scanning, and biometric device integration.",
    highlights: [
      { name: "Geofenced Boundaries", desc: "Enforce check-ins only when employees are inside the physical workplace." },
      { name: "Contactless QR Check-In", desc: "Set up tablet kiosks at office doors for fast QR entries." },
      { name: "Live Roster View", desc: "See who is currently clocked in, late, or absent from the live dashboard." },
    ],
    roi: { label: "Timecard fraud reduction", value: "99%" },
    stats: [{ label: "Clock-in methods", value: "GPS, QR, Bio" }, { label: "Accuracy", value: "±5 meters" }, { label: "Reporting", value: "Real-time" }],
    iconName: "Clock", mockupType: "attendance",
    faqs: [
      { q: "How accurate is GPS geofencing?", a: "WorkSyncPro's geofence accuracy is ±5 meters, preventing clock-ins from outside the designated workplace radius." },
      { q: "Does attendance work without internet?", a: "Yes — QR kiosk mode stores check-ins locally and syncs automatically when connectivity is restored." },
    ],
  },
  "leave-management": {
    title: "Leave Management",
    category: "Time & Leave",
    headline: "Leave policy engine without the spreadsheets",
    description: "Create custom leave types (Sick, Vacation, Maternity, Study) with custom accruals, carry-over rules, and automated approval workflows.",
    highlights: [
      { name: "Custom Policy Accruals", desc: "Configure complex monthly or annual accrual caps dynamically." },
      { name: "Leave Calendar Sync", desc: "Synchronizes leave requests with Google Calendar and Outlook." },
      { name: "Manager Approval Chains", desc: "Requests are auto-routed to managers based on company reporting structure." },
    ],
    roi: { label: "Admin time saved", value: "12h/mo" },
    stats: [{ label: "Leave types", value: "Unlimited" }, { label: "Calendar sync", value: "Google, Outlook" }, { label: "Approval layers", value: "Multi-tier" }],
    iconName: "Calendar", mockupType: "default",
    faqs: [
      { q: "Can I create custom leave types?", a: "Yes — create unlimited leave types (Sick, Study, Compassionate, etc.) each with their own accrual rules, caps, and carry-over policies." },
    ],
  },
  "shift-scheduling": {
    title: "Shift Scheduling",
    category: "Time & Leave",
    headline: "Drag-and-drop workforce shift scheduler",
    description: "Organize employee shifts. Conflict prevention checks check for double-booking or mandatory rest hour violations automatically.",
    highlights: [
      { name: "Drag-and-Drop Editor", desc: "Build weekly shift grids and assign roles in seconds." },
      { name: "Conflict Flags", desc: "Get warned if a scheduling violation or budget limit occurs." },
      { name: "SMS & Email Notifications", desc: "Notify staff of schedule changes with one click." },
    ],
    roi: { label: "Shift coverage efficiency", value: "+30%" },
    stats: [{ label: "Roster view", value: "Daily / Weekly" }, { label: "Conflict detection", value: "Real-time" }, { label: "Notifications", value: "SMS + Email" }],
    iconName: "Clock", mockupType: "default",
    faqs: [
      { q: "Does the scheduler prevent double-booking?", a: "Yes — real-time conflict detection flags any double-booking or mandatory rest period violations before the schedule is saved." },
    ],
  },
  "timesheets": {
    title: "Timesheets & Overtime",
    category: "Time & Leave",
    headline: "Project-level logging & overtime calculator",
    description: "Link hours worked to specific client projects. Autocalculates overtime rates and routes timesheets to managers for one-click approval.",
    highlights: [
      { name: "Project Hour Mapping", desc: "Distribute hours worked across projects and tasks." },
      { name: "Automatic OT Math", desc: "Calculates standard, 1.5x, or double overtime rates based on regional guidelines." },
      { name: "Payroll Export", desc: "Directly syncs timesheet calculations to payroll runs." },
    ],
    roi: { label: "Billing error reduction", value: "85%" },
    stats: [{ label: "OT rules", value: "Configurable" }, { label: "Export formats", value: "Payroll sync" }, { label: "Approval", value: "1-click" }],
    iconName: "FileText", mockupType: "default",
    faqs: [
      { q: "How are overtime rates calculated?", a: "WorkSyncPro automatically applies standard, 1.5×, or double overtime rates based on configurable regional guidelines tied to each employee's work location." },
    ],
  },
  "qr-biometric": {
    title: "QR & Biometric Check-In",
    category: "Time & Leave",
    headline: "Touchless workforce check-in at scale",
    description: "Deploy QR kiosks at office entrances or integrate biometric readers. Employees clock in with a single scan — no apps, no friction.",
    highlights: [
      { name: "QR Code Kiosk", desc: "Tablet-based kiosks scan employee QR codes in under a second." },
      { name: "Biometric Integration", desc: "Supports fingerprint and face recognition via standard readers." },
      { name: "Offline Mode", desc: "Stores check-ins locally and syncs when connectivity is restored." },
    ],
    roi: { label: "Check-in time per employee", value: "<2s" },
    stats: [{ label: "Methods", value: "QR, Fingerprint, Face" }, { label: "Offline sync", value: "Auto" }, { label: "Kiosk OS", value: "Android / iOS" }],
    iconName: "Scan", mockupType: "attendance",
    faqs: [
      { q: "What biometric devices does WorkSyncPro support?", a: "WorkSyncPro integrates with standard fingerprint readers and face-recognition cameras via USB or network-connected biometric readers." },
    ],
  },
  "overtime-approval": {
    title: "Overtime Approval",
    category: "Time & Leave",
    headline: "Configurable OT rules with one-click approval",
    description: "Define overtime thresholds by role, shift, or department. Employees submit OT requests that are routed to managers for a single-click decision.",
    highlights: [
      { name: "Threshold Rules", desc: "Set daily, weekly, or shift-based overtime triggers automatically." },
      { name: "Mobile Approvals", desc: "Managers approve OT from mobile devices anywhere." },
      { name: "Payroll Sync", desc: "Approved OT flows directly into the next payroll run." },
    ],
    roi: { label: "Unauthorized OT elimination", value: "100%" },
    stats: [{ label: "Rule types", value: "Daily / Weekly" }, { label: "Approval latency", value: "1-click" }, { label: "Payroll integration", value: "Auto-sync" }],
    iconName: "Clock", mockupType: "default",
    faqs: [
      { q: "Can overtime approvals be done on mobile?", a: "Yes — managers receive push notifications and can approve overtime requests from any mobile device with one tap." },
    ],
  },

  /* ── Payroll & Comp ──────────────────────────────────── */
  "payroll": {
    title: "Automated Payroll",
    category: "Payroll & Comp",
    headline: "Run payroll in minutes, not days",
    description: "Calculate base salary, regional tax withholdings, custom allowances, and deductions. Automatically updates when shifts, overtime, or unpaid leave change.",
    highlights: [
      { name: "One-Click Processing", desc: "Calculate, audit, and finalize payroll runs in under 3 minutes." },
      { name: "Unified Allowances", desc: "Handle housing, travel, and custom allowances cleanly." },
      { name: "Automatic Payslip Delivery", desc: "Delivers branded, itemized payslips to employee vaults." },
    ],
    roi: { label: "Payroll processing speedup", value: "10x" },
    stats: [{ label: "Run time", value: "<3 min" }, { label: "Currencies", value: "Multi" }, { label: "Tax profiles", value: "50+ countries" }],
    iconName: "CreditCard", mockupType: "payroll",
    faqs: [
      { q: "How long does a payroll run take?", a: "WorkSyncPro processes a full payroll run — including calculations, audit checks, and payslip generation — in under 3 minutes." },
      { q: "Does payroll automatically account for overtime and leave?", a: "Yes — payroll pulls live data from timesheets and approved leave requests so every run reflects the actual hours worked." },
    ],
  },
  "expense-management": {
    title: "Expense Management",
    category: "Payroll & Comp",
    headline: "Receipt OCR and policy compliance checks",
    description: "Submit expenses with OCR receipt scanning, link transactions to business trips, and sync data directly with accounting software.",
    highlights: [
      { name: "OCR Receipt Scanning", desc: "Auto-extracts merchant, amount, date, and category in seconds." },
      { name: "Policy Checks", desc: "Flags items that violate company policy caps automatically." },
      { name: "Corporate Card Sync", desc: "Imports transactions directly to speed up reconciliation." },
    ],
    roi: { label: "Reconciliation speedup", value: "70%" },
    stats: [{ label: "OCR accuracy", value: ">97%" }, { label: "Policy rules", value: "Unlimited" }, { label: "Card sync", value: "Visa, Amex, MC" }],
    iconName: "FileText", mockupType: "default",
    faqs: [
      { q: "How accurate is the receipt OCR?", a: "WorkSyncPro's OCR engine extracts merchant, amount, date, and category with over 97% accuracy across printed and digital receipts." },
    ],
  },
  "benefits": {
    title: "Benefits Administration",
    category: "Payroll & Comp",
    headline: "Employee benefit plans and COBRA automation",
    description: "Enroll employees in medical and retirement benefits, compare packages side-by-side, and trigger compliance alerts automatically.",
    highlights: [
      { name: "Comparison Grid", desc: "Let employees review premiums and deductibles side-by-side." },
      { name: "Pension Calculator", desc: "Pre-calculate employee contribution matches dynamically." },
      { name: "COBRA Workflow", desc: "Triggers statutory COBRA coverage alerts automatically upon offboarding." },
    ],
    roi: { label: "COBRA violation risk", value: "0%" },
    stats: [{ label: "Benefit types", value: "Medical, Pension+" }, { label: "COBRA auto-trigger", value: "On exit" }, { label: "Plan comparison", value: "Side-by-side" }],
    iconName: "Award", mockupType: "default",
    faqs: [
      { q: "Does WorkSyncPro handle COBRA automatically?", a: "Yes — COBRA notifications and coverage continuation workflows trigger automatically when an employee is offboarded." },
    ],
  },
  "leave-encashment": {
    title: "Leave Encashment",
    category: "Payroll & Comp",
    headline: "Unused leave cash-out processor",
    description: "Auto-calculate payouts for unused leave balances during annual cycles or offboarding processes, conforming to local compliance guidelines.",
    highlights: [
      { name: "Automatic Balances Check", desc: "Queries live leave ledgers to compute outstanding days." },
      { name: "Custom Rate Modifiers", desc: "Apply company or local standard rate ratios to balances." },
      { name: "Exit Finalization Sync", desc: "Integrates with offboarding to bundle cash-outs with final pay." },
    ],
    roi: { label: "Payout calculation errors", value: "Zero" },
    stats: [{ label: "Calculation basis", value: "Daily rate" }, { label: "Compliance", value: "Local laws" }, { label: "Payroll sync", value: "Auto" }],
    iconName: "CreditCard", mockupType: "default",
    faqs: [
      { q: "How are leave encashment rates calculated?", a: "Rates are calculated based on configurable daily rate formulas aligned to company policy and local statutory requirements." },
    ],
  },
  "payslip-generation": {
    title: "Payslip Generation",
    category: "Payroll & Comp",
    headline: "Branded, itemized payslips delivered automatically",
    description: "Generate professional payslips on every payroll run. Employees receive a notification and can access their payslip in the self-service vault.",
    highlights: [
      { name: "Brand Customization", desc: "Add company logo, colors, and footer details to every payslip." },
      { name: "Itemized Breakdown", desc: "Shows earnings, deductions, tax, and net pay line by line." },
      { name: "Secure Delivery", desc: "Payslips delivered to encrypted employee vaults — never emailed." },
    ],
    roi: { label: "Manual payslip effort", value: "Zero" },
    stats: [{ label: "Formats", value: "PDF, HTML" }, { label: "Delivery", value: "Auto on run" }, { label: "History", value: "Unlimited" }],
    iconName: "FileText", mockupType: "payroll",
    faqs: [
      { q: "Are payslips sent by email?", a: "No — payslips are delivered securely to each employee's encrypted self-service vault, never sent by unencrypted email." },
    ],
  },
  "multi-currency-support": {
    title: "Multi-Currency Payroll",
    category: "Payroll & Comp",
    headline: "Pay international employees in local currencies",
    description: "Run payroll across multiple currencies simultaneously. Exchange rates are applied automatically and payslips are generated in each employee's local currency.",
    highlights: [
      { name: "Live Exchange Rates", desc: "FX rates applied automatically at payroll run time." },
      { name: "Currency Localization", desc: "Payslips, reports, and dashboards shown in local currency." },
      { name: "Multi-Entity Support", desc: "Each legal entity can operate in its own base currency." },
    ],
    roi: { label: "FX calculation errors", value: "Zero" },
    stats: [{ label: "Currencies", value: "170+" }, { label: "FX source", value: "Live rates" }, { label: "Entities", value: "Unlimited" }],
    iconName: "Globe", mockupType: "default",
    faqs: [
      { q: "How are currency exchange rates applied?", a: "Live exchange rates are fetched and applied automatically at the time of each payroll run, with a full rate audit log available." },
    ],
  },
  "tax-compliance": {
    title: "Tax Compliance",
    category: "Payroll & Comp",
    headline: "Always-current tax tables for local compliance",
    description: "Pre-loaded tax schedules for multiple countries and tax brackets, updated as legislation changes so your payroll never falls out of compliance.",
    highlights: [
      { name: "Country Tax Profiles", desc: "Preconfigured tax rates for 50+ countries." },
      { name: "Auto-Updates", desc: "Tax tables updated when legislation changes — zero manual work." },
      { name: "Tax Report Export", desc: "Generate P60, W-2, and local tax declaration forms." },
    ],
    roi: { label: "Tax filing accuracy", value: "100%" },
    stats: [{ label: "Countries", value: "50+" }, { label: "Update cycle", value: "Automatic" }, { label: "Report types", value: "P60, W-2, more" }],
    iconName: "Shield", mockupType: "default",
    faqs: [
      { q: "How often are tax tables updated?", a: "Tax tables are updated automatically whenever legislation changes, without requiring any manual intervention from HR teams." },
      { q: "Which tax forms can WorkSyncPro generate?", a: "WorkSyncPro generates P60 (UK), W-2 and W-4 (US), and local equivalents for 50+ supported countries." },
    ],
  },

  /* ── Talent & Performance ────────────────────────────── */
  "performance-reviews": {
    title: "Performance Reviews",
    category: "Talent & Performance",
    headline: "Structured reviews, goal tracking, and OKRs",
    description: "Run 360-degree review cycles, track personal goals, align employee key results with corporate priorities, and log professional development plans.",
    highlights: [
      { name: "360° Appraisals", desc: "Incorporate peer feedback, self-reviews, and manager ratings." },
      { name: "Goal Cascading", desc: "Link corporate OKRs directly to team and individual targets." },
      { name: "9-Box Sync", desc: "Ratings sync automatically to Succession Planning matrices." },
    ],
    roi: { label: "Review completion rate", value: "98%" },
    stats: [{ label: "Review types", value: "360°, Self, Mgr" }, { label: "Cycle frequency", value: "Configurable" }, { label: "OKR alignment", value: "Cascading" }],
    iconName: "Target", mockupType: "reviews",
    faqs: [
      { q: "Does WorkSyncPro support 360-degree reviews?", a: "Yes — 360° reviews collect peer feedback, self-assessments, and manager ratings in a single structured cycle." },
      { q: "How do reviews connect to succession planning?", a: "Performance ratings automatically populate the 9-box talent matrix in the Succession Planning module." },
    ],
  },
  "okr-tracking": {
    title: "Goal & OKR Tracking",
    category: "Talent & Performance",
    headline: "Align objectives with business outcomes",
    description: "Align team and personal goals with overall company priorities. Features real-time goal tracking meters and key results progression.",
    highlights: [
      { name: "Key Results Metrics", desc: "Track progress using percentages, currency values, or numerical targets." },
      { name: "Goal Alignments Map", desc: "Visualize how every personal goal supports overall company objectives." },
      { name: "Automatic Reminders", desc: "Prompts staff to update target progress regularly." },
    ],
    roi: { label: "Goal alignment success", value: "+45%" },
    stats: [{ label: "Metric types", value: "%, $, Count" }, { label: "Check-in cadence", value: "Weekly" }, { label: "Visibility", value: "Company-wide" }],
    iconName: "Target", mockupType: "default",
    faqs: [
      { q: "Can OKRs be cascaded from company to individual level?", a: "Yes — company OKRs can be broken down into team and individual key results, with progress visible at every level." },
    ],
  },
  "succession-planning": {
    title: "Succession Planning",
    category: "Talent & Performance",
    headline: "Leadership bench strength and pipeline builder",
    description: "Identify high-potential successors, map key positions, assess leadership readiness, and design personalized career development pathways.",
    highlights: [
      { name: "9-Box Talent Matrix", desc: "Visualize performance vs potential to classify high-potential stars." },
      { name: "Critical Role Tracking", desc: "Identify key roles lacking readiness-flagged successors." },
      { name: "Development Milestones", desc: "Build paths (mentorships, training) to get candidates ready." },
    ],
    roi: { label: "Vacant role backup coverage", value: "100%" },
    stats: [{ label: "Matrix view", value: "9-box" }, { label: "Readiness levels", value: "5 stages" }, { label: "Pipeline depth", value: "Unlimited" }],
    iconName: "TrendingUp", mockupType: "matrix",
    faqs: [
      { q: "What is the 9-box talent matrix?", a: "The 9-box matrix plots employees by performance (x-axis) vs potential (y-axis), identifying high-potential successors vs low performers needing support." },
    ],
  },
  "workforce-planning": {
    title: "Workforce Planning",
    category: "Talent & Performance",
    headline: "Org sandbox design & budget sandboxing",
    description: "Model department restructures in isolated sandbox scenarios, track recruitment headcount requests, and identify capability skill gaps.",
    highlights: [
      { name: "Sandbox Org Designer", desc: "Draft org restructures in sandboxes and merge to production in one click." },
      { name: "Budget Warning Limits", desc: "See real-time budget warnings when sandbox structures exceed limits." },
      { name: "Collaboration Network Maps", desc: "Identify isolated teams using interaction mapping." },
    ],
    roi: { label: "Budget planning errors", value: "Zero" },
    stats: [{ label: "Scenarios", value: "Unlimited" }, { label: "Budget alerts", value: "Real-time" }, { label: "Merge to prod", value: "1-click" }],
    iconName: "Layers", mockupType: "sandbox",
    faqs: [
      { q: "Can I model org changes without affecting live data?", a: "Yes — sandbox scenarios are fully isolated. Changes only go live when you explicitly merge a scenario to production." },
    ],
  },
  "wellness": {
    title: "Wellness & Engagement",
    category: "Talent & Performance",
    headline: "Manage health initiatives, goals, and surveys",
    description: "Improve employee engagement with health challenges, goal meters, counseling directories, and ROI charts tracking healthcare cost savings.",
    highlights: [
      { name: "Fitness Challenges", desc: "Run step or health initiatives with interactive leaderboards." },
      { name: "Engagement Analytics", desc: "Tracks eNPS, pulse surveys, and engagement indicators." },
      { name: "Counseling Directories", desc: "Provides counseling, mental wellness, and health directories." },
    ],
    roi: { label: "Absenteeism reduction", value: "-25%" },
    stats: [{ label: "Survey types", value: "eNPS, Pulse" }, { label: "Challenge types", value: "10+ templates" }, { label: "Anonymity", value: "Guaranteed" }],
    iconName: "Heart", mockupType: "default",
    faqs: [
      { q: "Are wellness survey responses anonymous?", a: "Yes — all pulse survey and wellness check-in responses are fully anonymized before any results are shown to managers or HR." },
    ],
  },
  "pulse-surveys": {
    title: "Pulse Surveys",
    category: "Talent & Performance",
    headline: "Anonymous micro-surveys that catch issues early",
    description: "Send targeted, bite-sized surveys to teams or the entire company. Anonymous responses feed into eNPS scoring and engagement trend dashboards.",
    highlights: [
      { name: "Anonymous Responses", desc: "Guaranteed anonymity builds honest, actionable feedback." },
      { name: "eNPS Scoring", desc: "Track Employee Net Promoter Score trend over time." },
      { name: "Segmented Analysis", desc: "Break down results by department, tenure, or role." },
    ],
    roi: { label: "Employee response rate", value: "78%" },
    stats: [{ label: "Survey types", value: "Pulse, eNPS" }, { label: "Anonymity", value: "Guaranteed" }, { label: "Frequency", value: "Configurable" }],
    iconName: "MessageSquare", mockupType: "reviews",
    faqs: [
      { q: "What is an eNPS score?", a: "Employee Net Promoter Score measures how likely employees are to recommend the company as a great place to work, scored on a -100 to +100 scale." },
    ],
  },
  "disciplinary-actions": {
    title: "Disciplinary Actions",
    category: "Talent & Performance",
    headline: "Formal warnings with digital audit trail",
    description: "Manage verbal warnings, written notices, and performance improvement plans with a structured, legally defensible workflow and digital sign-off.",
    highlights: [
      { name: "Multi-Stage Workflow", desc: "Verbal → Written → PIP → Termination with stage gates." },
      { name: "Digital Sign-Off", desc: "Employee and manager e-sign every warning digitally." },
      { name: "Immutable Audit Trail", desc: "Every action is logged and cannot be altered." },
    ],
    roi: { label: "Wrongful termination risk", value: "-90%" },
    stats: [{ label: "Warning stages", value: "4 levels" }, { label: "E-signature", value: "Built-in" }, { label: "Retention", value: "7 years" }],
    iconName: "Shield", mockupType: "default",
    faqs: [
      { q: "Are disciplinary records legally defensible?", a: "Yes — every step requires digital sign-off from both employee and manager, and records are stored immutably for 7 years." },
    ],
  },
  "recognition-badges": {
    title: "Recognition & Badges",
    category: "Talent & Performance",
    headline: "Peer-to-peer recognition that feeds performance records",
    description: "Let employees recognize each other's contributions with digital badges. Recognition is visible company-wide and flows into performance review history.",
    highlights: [
      { name: "Peer Recognition", desc: "Any employee can recognize any colleague with a badge or kudos." },
      { name: "Custom Badge Library", desc: "Create achievement categories aligned to company values." },
      { name: "Performance Feed", desc: "Recognitions appear in the employee's performance review record." },
    ],
    roi: { label: "Employee satisfaction lift", value: "+32%" },
    stats: [{ label: "Badge types", value: "Custom" }, { label: "Visibility", value: "Company-wide" }, { label: "Review sync", value: "Automatic" }],
    iconName: "Award", mockupType: "default",
    faqs: [
      { q: "Do recognition badges appear in performance reviews?", a: "Yes — all received badges and kudos are automatically logged in the employee's performance review history." },
    ],
  },

  /* ── Talent & Recruitment ────────────────────────────── */
  "job-postings": {
    title: "Job Postings (ATS)",
    category: "Talent & Recruitment",
    headline: "A complete applicant tracking system",
    description: "Manage candidate pipelines from application to hiring. Host branded careers portals, schedule interviews, and auto-generate offer letters.",
    highlights: [
      { name: "Kanban Pipeline", desc: "Drag applicants across custom stages from review to hired." },
      { name: "Branded Careers Site", desc: "Publish open roles to your website in one click." },
      { name: "Interview Scheduler", desc: "Allows candidates to book slots based on interviewer availability." },
    ],
    roi: { label: "Time-to-hire reduction", value: "35%" },
    stats: [{ label: "Pipeline stages", value: "Customizable" }, { label: "Calendar sync", value: "Google, Outlook" }, { label: "Job boards", value: "Multi-post" }],
    iconName: "Briefcase", mockupType: "default",
    faqs: [
      { q: "Can I publish jobs to external job boards?", a: "Yes — WorkSyncPro posts jobs to major boards including LinkedIn, Indeed, and Google Jobs from a single interface." },
    ],
  },
  "applicant-tracking": {
    title: "Applicant Tracking",
    category: "Talent & Recruitment",
    headline: "Kanban pipeline from applied to hired",
    description: "Visualize the entire candidate journey on a drag-and-drop Kanban board. Stage automations handle emails, scorecards, and handoffs without manual steps.",
    highlights: [
      { name: "Drag-and-Drop Pipeline", desc: "Move candidates across stages from applied to offer sent." },
      { name: "Automated Stage Emails", desc: "Trigger personalized candidate emails at each stage transition." },
      { name: "Collaborative Scoring", desc: "Interviewers leave scorecards visible to the whole hiring panel." },
    ],
    roi: { label: "Time-to-screen reduction", value: "50%" },
    stats: [{ label: "Pipeline stages", value: "Customizable" }, { label: "Auto-emails", value: "Stage-triggered" }, { label: "Scorecards", value: "Collaborative" }],
    iconName: "Briefcase", mockupType: "default",
    faqs: [
      { q: "How do automated stage emails work?", a: "WorkSyncPro triggers pre-configured email templates to candidates automatically when they are moved between pipeline stages." },
    ],
  },
  "interview-scheduling": {
    title: "Interview Scheduling",
    category: "Talent & Recruitment",
    headline: "Calendar-linked scheduling with candidate self-booking",
    description: "Sync interviewer calendars from Google or Outlook. Send candidates a booking link so they can self-schedule without back-and-forth email.",
    highlights: [
      { name: "Self-Booking Links", desc: "Candidates choose from available slots on a booking page." },
      { name: "Panel Coordination", desc: "Automatically find overlapping availability for multi-interviewer panels." },
      { name: "Automated Reminders", desc: "Sends email and SMS reminders to candidates and interviewers." },
    ],
    roi: { label: "Scheduling time saved", value: "3h/hire" },
    stats: [{ label: "Calendar sync", value: "Google, Outlook" }, { label: "Timezone support", value: "Auto-detect" }, { label: "Reminders", value: "Email + SMS" }],
    iconName: "Calendar", mockupType: "default",
    faqs: [
      { q: "Can candidates self-schedule interviews?", a: "Yes — candidates receive a booking link and choose from available time slots based on interviewer availability, with timezone auto-detection." },
    ],
  },
  "offer-letter-automation": {
    title: "Offer Letter Automation",
    category: "Talent & Recruitment",
    headline: "Generate, customize, and e-sign offers in minutes",
    description: "Pull candidate and role data to auto-populate offer letters. Customise terms, send for digital signature, and track acceptance status in real time.",
    highlights: [
      { name: "Template Library", desc: "Pre-built offer templates for each role type and jurisdiction." },
      { name: "Data Auto-Population", desc: "Candidate name, salary, start date, and terms filled automatically." },
      { name: "E-Signature Workflow", desc: "Candidate signs digitally and acceptance is recorded immediately." },
    ],
    roi: { label: "Offer letter prep time", value: "<5 min" },
    stats: [{ label: "Templates", value: "Unlimited" }, { label: "Signature method", value: "Digital" }, { label: "Acceptance tracking", value: "Real-time" }],
    iconName: "FileText", mockupType: "vault",
    faqs: [
      { q: "How quickly can I generate an offer letter?", a: "WorkSyncPro auto-populates candidate name, role, salary, and start date from the ATS — a complete offer letter is ready in under 5 minutes." },
    ],
  },
  "onboarding-tasks": {
    title: "Onboarding Tasks",
    category: "Talent & Recruitment",
    headline: "Automated checklists from day-zero to day-ninety",
    description: "Assign structured task sequences to new hires, IT, HR, and managers. Track completion, send reminders, and ensure every new employee hits their milestones.",
    highlights: [
      { name: "Role-Based Task Sets", desc: "Different checklist templates per role, department, or location." },
      { name: "Multi-Party Assignment", desc: "Separate tasks for IT, HR, managers, and new hires themselves." },
      { name: "Progress Tracking", desc: "Real-time completion dashboard visible to HR and managers." },
    ],
    roi: { label: "New hire ramp time", value: "-40%" },
    stats: [{ label: "Task templates", value: "Unlimited" }, { label: "Assignee types", value: "Multi-party" }, { label: "Progress view", value: "Real-time" }],
    iconName: "UserPlus", mockupType: "default",
    faqs: [
      { q: "Can different departments have different onboarding tasks?", a: "Yes — create unlimited task templates per role, department, or location, each with role-specific assignees and deadlines." },
    ],
  },
  "employee-offboarding": {
    title: "Employee Offboarding",
    category: "Talent & Recruitment",
    headline: "Structured exit with knowledge transfer and clearance",
    description: "Guide departing employees through exit interviews, asset return, system deprovisioning, and final payment workflows in a structured, compliant process.",
    highlights: [
      { name: "Exit Interview Workflow", desc: "Structured exit surveys capturing reasons and feedback." },
      { name: "Asset Return Checklist", desc: "Tracks every asset due back before the last day." },
      { name: "System Deprovisioning", desc: "Auto-revokes access to HR and business systems on exit date." },
    ],
    roi: { label: "Data security risk on exit", value: "-95%" },
    stats: [{ label: "Steps", value: "Configurable" }, { label: "Asset tracking", value: "Auto" }, { label: "Access revocation", value: "Date-triggered" }],
    iconName: "LogOut", mockupType: "default",
    faqs: [
      { q: "When is system access revoked during offboarding?", a: "System access is automatically revoked on the employee's configured last day — no manual IT intervention required." },
    ],
  },

  /* ── Productivity ────────────────────────────────────── */
  "project-management": {
    title: "Project Management",
    category: "Productivity",
    headline: "Assign projects, track deadlines, measure completion",
    description: "Create projects, assign them to teams or individuals, set milestones, and view completion rates across your department — right inside WorkSyncPro.",
    highlights: [
      { name: "Project Assignment", desc: "Assign projects to employees with deadlines and deliverables." },
      { name: "Milestone Tracking", desc: "Break projects into phases and track each milestone's status." },
      { name: "Team Completion Rates", desc: "HR and managers see project health across departments." },
    ],
    roi: { label: "Project deadline adherence", value: "+55%" },
    stats: [{ label: "Projects", value: "Unlimited" }, { label: "Milestone depth", value: "Nested" }, { label: "Reporting", value: "Per team" }],
    iconName: "Briefcase", mockupType: "default",
    faqs: [
      { q: "Can project milestones be nested?", a: "Yes — WorkSyncPro supports nested milestone hierarchies so large projects can be broken into phases, sub-phases, and tasks." },
    ],
  },
  "task-management": {
    title: "Task Management",
    category: "Productivity",
    headline: "Personal and shared task lists with priority flags",
    description: "Create personal to-do lists and shared team tasks. Flag priorities, set due dates, and mark completions — integrated with your HR calendar.",
    highlights: [
      { name: "Priority Flags", desc: "Mark tasks as low, medium, high, or urgent for clarity." },
      { name: "Shared Task Boards", desc: "Teams collaborate on shared boards visible to all members." },
      { name: "Calendar Integration", desc: "Tasks with due dates appear on the HR calendar automatically." },
    ],
    roi: { label: "Task completion rate", value: "+40%" },
    stats: [{ label: "Task types", value: "Personal + Shared" }, { label: "Priority levels", value: "4 tiers" }, { label: "Calendar sync", value: "Auto" }],
    iconName: "Target", mockupType: "default",
    faqs: [
      { q: "Do tasks appear on the HR calendar?", a: "Yes — any task with a due date is automatically reflected on the HR calendar for both the assignee and their manager." },
    ],
  },
  "internal-messaging": {
    title: "Internal Messaging",
    category: "Productivity",
    headline: "Direct messages and group channels built into HR",
    description: "Send direct messages, create department channels, and share files — all within WorkSyncPro. No need for a separate messaging app.",
    highlights: [
      { name: "Direct Messages", desc: "One-on-one private conversations between any employees." },
      { name: "Department Channels", desc: "Group channels for teams, departments, or project squads." },
      { name: "File Sharing", desc: "Share documents directly in chat with version tracking." },
    ],
    roi: { label: "External app dependency", value: "Reduced" },
    stats: [{ label: "Message retention", value: "Unlimited" }, { label: "Channel types", value: "DM + Group" }, { label: "File sharing", value: "Built-in" }],
    iconName: "MessageSquare", mockupType: "default",
    faqs: [
      { q: "Is internal messaging encrypted?", a: "Yes — all messages and file transfers use end-to-end TLS 1.3 encryption and are stored encrypted at rest." },
    ],
  },
  "company-announcements": {
    title: "Company Announcements",
    category: "Productivity",
    headline: "Broadcast news with targeted delivery and read receipts",
    description: "Post company-wide or group-targeted announcements. Track who has read each one and send reminders to those who haven't.",
    highlights: [
      { name: "Targeted Delivery", desc: "Send announcements to all staff or specific departments." },
      { name: "Read Receipts", desc: "See exactly who has and hasn't read each announcement." },
      { name: "Scheduled Publishing", desc: "Draft and schedule announcements to go live at the right time." },
    ],
    roi: { label: "Communication reach", value: "100%" },
    stats: [{ label: "Targeting", value: "Dept / Role" }, { label: "Read tracking", value: "Per employee" }, { label: "Scheduling", value: "Built-in" }],
    iconName: "Megaphone", mockupType: "default",
    faqs: [
      { q: "Can I schedule announcements for a future date?", a: "Yes — draft announcements in advance and schedule them to publish automatically at any future date and time." },
    ],
  },
  "knowledge-base-soon": {
    title: "Knowledge Base",
    category: "Productivity",
    headline: "Internal wiki for policies, SOPs, and documentation",
    description: "A searchable internal wiki where HR and managers publish company policies, standard operating procedures, and onboarding documentation.",
    highlights: [
      { name: "Rich Text Editor", desc: "Write and format documentation with a full markdown editor." },
      { name: "Permission Control", desc: "Restrict article visibility by department or role." },
      { name: "Full-Text Search", desc: "Employees find any policy or SOP in seconds with search." },
    ],
    roi: { label: "Policy retrieval time", value: "<10s" },
    stats: [{ label: "Article limit", value: "Unlimited" }, { label: "Search", value: "Full-text" }, { label: "Access control", value: "Role-based" }],
    iconName: "FileText", mockupType: "vault",
    faqs: [
      { q: "Can access to knowledge base articles be restricted?", a: "Yes — articles can be made visible to specific departments, roles, or all employees, with full role-based access control." },
    ],
  },

  /* ── Analytics & Admin ───────────────────────────────── */
  "hr-analytics": {
    title: "HR Analytics",
    category: "Analytics & Admin",
    headline: "Insights to drive workforce decisions",
    description: "Turn employee, payroll, and timesheet data into interactive metrics. Build custom reports, analyze turnover rates, and review audit logs.",
    highlights: [
      { name: "Pre-Built Dashboards", desc: "Analyze metrics like headcount growth, retention, and average salary." },
      { name: "Custom Report Builder", desc: "Select columns and filters to export target reports." },
      { name: "Immutable Audit Log", desc: "Log system actions to meet compliance audit requirements." },
    ],
    roi: { label: "Report prep time saved", value: "90%" },
    stats: [{ label: "Built-in metrics", value: "40+" }, { label: "Export formats", value: "CSV, PDF" }, { label: "Audit retention", value: "7 years" }],
    iconName: "BarChart3", mockupType: "default",
    faqs: [
      { q: "What HR metrics are available out of the box?", a: "WorkSyncPro includes 40+ pre-built metrics covering headcount, turnover rate, absenteeism, average salary, and time-to-hire." },
    ],
  },
  "custom-report-builder": {
    title: "Custom Report Builder",
    category: "Analytics & Admin",
    headline: "Drag-and-drop reports with scheduled delivery",
    description: "Select any data field, apply filters, and build tailored HR reports. Schedule automatic delivery to email recipients on any cadence.",
    highlights: [
      { name: "Column Picker", desc: "Choose from 100+ fields across employees, payroll, and time data." },
      { name: "Filter & Group", desc: "Slice data by department, date range, role, or custom fields." },
      { name: "Scheduled Delivery", desc: "Email reports automatically to executives or HR teams." },
    ],
    roi: { label: "Manual report prep time", value: "-90%" },
    stats: [{ label: "Data fields", value: "100+" }, { label: "Delivery cadence", value: "Daily / Weekly" }, { label: "Formats", value: "CSV, PDF, XLSX" }],
    iconName: "BarChart3", mockupType: "reviews",
    faqs: [
      { q: "Can reports be scheduled automatically?", a: "Yes — configure any custom report to be emailed to specified recipients on a daily, weekly, or monthly schedule." },
    ],
  },
  "audit-logs": {
    title: "Audit Logs",
    category: "Analytics & Admin",
    headline: "Immutable trail of every system action",
    description: "Every create, update, and delete action in WorkSyncPro is logged with a timestamp, actor ID, and before/after snapshot — and cannot be altered.",
    highlights: [
      { name: "Immutable Records", desc: "Logs are cryptographically sealed and cannot be edited." },
      { name: "Actor Attribution", desc: "Every action is tied to a specific user with timestamp." },
      { name: "Export for Compliance", desc: "Export logs in structured formats for compliance audits." },
    ],
    roi: { label: "Audit preparation time", value: "-80%" },
    stats: [{ label: "Retention", value: "7 years" }, { label: "Tamper-proof", value: "Yes" }, { label: "Export formats", value: "CSV, JSON" }],
    iconName: "Shield", mockupType: "default",
    faqs: [
      { q: "Can audit logs be tampered with?", a: "No — WorkSyncPro audit logs are cryptographically sealed. No user, including system admins, can alter or delete log entries." },
      { q: "How long are audit logs retained?", a: "Audit logs are retained for 7 years by default, meeting most regulatory compliance requirements globally." },
    ],
  },
  "system-configuration": {
    title: "System Configuration",
    category: "Analytics & Admin",
    headline: "Role-based access, custom fields, and workflow builder",
    description: "Fully configure WorkSyncPro for your company structure. Define roles, permissions, custom employee fields, and automated workflow triggers.",
    highlights: [
      { name: "Role & Permission Engine", desc: "Define granular read/write permissions per module per role." },
      { name: "Custom Fields", desc: "Add any additional data fields to employee or payroll records." },
      { name: "Workflow Automations", desc: "Trigger emails, tasks, or status changes based on events." },
    ],
    roi: { label: "IT configuration overhead", value: "-70%" },
    stats: [{ label: "Permission scopes", value: "Module-level" }, { label: "Custom fields", value: "Unlimited" }, { label: "Workflow triggers", value: "Event-based" }],
    iconName: "Settings", mockupType: "default",
    faqs: [
      { q: "Can I define custom roles and permissions?", a: "Yes — WorkSyncPro's role engine supports granular module-level read/write permission assignments for any number of custom roles." },
    ],
  },
  "multi-tenancy": {
    title: "Multi-Tenancy",
    category: "Analytics & Admin",
    headline: "Total data isolation between every client",
    description: "Every company on WorkSyncPro gets a fully isolated database. No shared tables, no shared infrastructure for sensitive data — by architectural design.",
    highlights: [
      { name: "Database Isolation", desc: "Each tenant has a separate DB — data never crosses boundaries." },
      { name: "Independent Scaling", desc: "Each tenant scales independently without affecting others." },
      { name: "Custom Subdomain", desc: "Each company accesses WorkSyncPro via their own branded URL." },
    ],
    roi: { label: "Data breach risk from neighbors", value: "Zero" },
    stats: [{ label: "Isolation model", value: "DB-per-tenant" }, { label: "Scaling", value: "Independent" }, { label: "Custom domain", value: "Supported" }],
    iconName: "Globe", mockupType: "default",
    faqs: [
      { q: "Is my company's data isolated from other customers?", a: "Yes — WorkSyncPro uses a database-per-tenant architecture. Your data is never co-mingled with other customers in any shared table." },
    ],
  },
  "webhooks-api": {
    title: "Webhooks & API",
    category: "Analytics & Admin",
    headline: "Connect any external tool via REST API or webhooks",
    description: "A fully documented REST API and real-time webhook system lets you connect WorkSyncPro to any external tool — accounting software, ERPs, CRMs, and more.",
    highlights: [
      { name: "REST API", desc: "Full CRUD access to employees, payroll, and HR data via API." },
      { name: "Real-Time Webhooks", desc: "Push events to external systems on create, update, or delete." },
      { name: "API Key Management", desc: "Issue, rotate, and revoke API keys per integration partner." },
    ],
    roi: { label: "Integration development time", value: "-60%" },
    stats: [{ label: "Endpoints", value: "200+" }, { label: "Webhook events", value: "50+ types" }, { label: "Auth method", value: "API Key + OAuth" }],
    iconName: "Zap", mockupType: "default",
    faqs: [
      { q: "Is there a public API documentation portal?", a: "Yes — WorkSyncPro provides fully documented REST API references with sandbox access for integration development and testing." },
      { q: "What events can trigger webhooks?", a: "Over 50 event types trigger webhooks including employee create/update/delete, payroll run completed, leave approved, and more." },
    ],
  },
}

/** All registered slug keys — used in sitemap generation */
export const ALL_FEATURE_SLUGS = Object.keys(FEATURES_DATA)
