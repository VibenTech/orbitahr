"use client"

import { useParams } from "next/navigation"
import Link from "next/link"
import { useEffect } from "react"
import {
  Activity, ArrowLeft, ArrowRight, Award, BarChart3, Briefcase, Calendar,
  CheckCircle2, Clock, CreditCard, FileText, Globe, LayoutDashboard,
  LogOut, Megaphone, MessageSquare, Scan, Settings, Shield,
  Target, TrendingUp, UserPlus, Users, Zap, Heart, Layers,
  Network, Lock, ShieldAlert, Cpu, Star,
} from "lucide-react"

/* ─── scroll reveal ─────────────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal, .reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) }
      }),
      { threshold: 0.08 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/* ─── icon map ──────────────────────────────────────────────── */
const ICON_MAP: Record<string, React.ElementType> = {
  Users, Clock, FileText, Target, Briefcase, BarChart3,
  LayoutDashboard, Globe, Zap, Settings, Shield, Award,
  CreditCard, Activity, Calendar, LogOut, MessageSquare, Megaphone,
  TrendingUp, Layers, Scan, UserPlus, Heart, Network, Lock, ShieldAlert, Cpu,
}

/* ─── types ─────────────────────────────────────────────────── */
type MockupType = "directory" | "chart" | "vault" | "devices" | "attendance" | "payroll" | "reviews" | "sandbox" | "matrix" | "default"

interface FeatureDetails {
  title: string
  category: string
  headline: string
  description: string
  highlights: { name: string; desc: string }[]
  roi: { label: string; value: string }
  iconName: string
  mockupType: MockupType
  stats: { label: string; value: string }[]
}

/* ─── data ──────────────────────────────────────────────────── */
const FEATURES_DATA: Record<string, FeatureDetails> = {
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
    iconName: "Users",
    mockupType: "directory",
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
    iconName: "LayoutDashboard",
    mockupType: "chart",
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
    iconName: "FileText",
    mockupType: "vault",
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
    iconName: "Zap",
    mockupType: "devices",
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
    iconName: "Globe",
    mockupType: "default",
  },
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
    iconName: "Clock",
    mockupType: "attendance",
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
    iconName: "Calendar",
    mockupType: "default",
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
    iconName: "Clock",
    mockupType: "default",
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
    iconName: "FileText",
    mockupType: "default",
  },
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
    iconName: "CreditCard",
    mockupType: "payroll",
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
    iconName: "FileText",
    mockupType: "default",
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
    iconName: "Award",
    mockupType: "default",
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
    iconName: "CreditCard",
    mockupType: "default",
  },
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
    iconName: "Target",
    mockupType: "reviews",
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
    iconName: "Target",
    mockupType: "default",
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
    iconName: "TrendingUp",
    mockupType: "matrix",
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
    iconName: "Layers",
    mockupType: "sandbox",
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
    iconName: "Heart",
    mockupType: "default",
  },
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
    iconName: "Briefcase",
    mockupType: "default",
  },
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
    iconName: "BarChart3",
    mockupType: "default",
  },
}

/* ══════════════════════════════════════════════════════════════
   MOCKUP COMPONENTS (theme-aware)
══════════════════════════════════════════════════════════════ */
function ConsoleShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderRadius: "1rem",
      overflow: "hidden",
    }}>
      {/* Window chrome */}
      <div style={{
        background: "var(--surface-raised, var(--surface))",
        borderBottom: "1px solid var(--border)",
        padding: "0.625rem 1rem",
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
      }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
        <span style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace", marginLeft: "0.5rem", letterSpacing: "0.05em" }}>
          WorkSyncPro Console
        </span>
      </div>
      <div style={{ padding: "1.5rem" }}>
        {children}
      </div>
      <div style={{ padding: "0.5rem 1rem", borderTop: "1px solid var(--border)", textAlign: "right" }}>
        <span style={{ fontSize: "0.625rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace" }}>
          interactive simulation
        </span>
      </div>
    </div>
  )
}

function DirectoryMockup() {
  const employees = [
    { initials: "AS", name: "Alice Smith", role: "Senior Software Engineer", dept: "Engineering", color: "var(--primary)" },
    { initials: "JB", name: "John Brown", role: "HR Director", dept: "People Ops", color: "var(--primary-dark, var(--primary))" },
    { initials: "ML", name: "Maria Lopez", role: "Product Designer", dept: "Design", color: "var(--primary-hover)" },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
      <div style={{
        display: "flex", alignItems: "center", gap: "0.5rem",
        padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
        background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
        marginBottom: "0.25rem",
      }}>
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>🔍</span>
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace" }}>Search employees…</span>
      </div>
      {employees.map(({ initials, name, role, dept, color }) => (
        <div key={name} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.625rem 0.75rem", borderRadius: "0.625rem",
          border: "1px solid var(--border)",
          background: "var(--background)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <span style={{
              width: 32, height: 32, borderRadius: "50%", background: color,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.6875rem", fontWeight: 700, color: "var(--background)",
              flexShrink: 0,
            }}>{initials}</span>
            <div>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>{name}</p>
              <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", margin: 0 }}>{role}</p>
            </div>
          </div>
          <span style={{
            fontSize: "0.625rem", fontWeight: 700, padding: "2px 8px", borderRadius: 999,
            background: "var(--primary-glow)",
            color: "var(--primary)",
            border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
          }}>{dept}</span>
        </div>
      ))}
    </div>
  )
}

function OrgChartMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0, fontSize: "0.75rem" }}>
      <div style={{
        background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
        borderRadius: "0.625rem", padding: "0.5rem 1rem", textAlign: "center",
      }}>
        <p style={{ fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Sarah Jenkins</p>
        <p style={{ color: "var(--primary)", margin: 0, fontSize: "0.625rem" }}>CEO & Founder</p>
      </div>
      <div style={{ width: 1, height: 20, background: "var(--border)" }} />
      <div style={{ width: 160, height: 1, background: "var(--border)" }} />
      <div style={{ display: "flex", gap: "1rem", marginTop: 0 }}>
        {[["James Davis", "VP Operations"], ["Elena Rostova", "CTO"]].map(([name, title]) => (
          <div key={name} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: 1, height: 20, background: "var(--border)" }} />
            <div style={{
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: "0.5rem", padding: "0.5rem 0.75rem", textAlign: "center",
            }}>
              <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: 0, fontSize: "0.6875rem" }}>{name}</p>
              <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.5625rem" }}>{title}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function VaultMockup() {
  const docs = [
    { name: "Employment_Contract_2026.pdf", status: "Signed", statusColor: "#22c55e" },
    { name: "Mutual_Health_Insurance_Form.pdf", status: "Signed", statusColor: "#22c55e" },
    { name: "NDA_Confidentiality_2025.pdf", status: "Pending", statusColor: "var(--primary)" },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {docs.map(({ name, status, statusColor }) => (
        <div key={name} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
          border: "1px solid var(--border)", background: "var(--background)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileText size={14} style={{ color: "var(--primary)", flexShrink: 0 }} />
            <span style={{ fontSize: "0.6875rem", color: "var(--text-primary)", fontFamily: "'JetBrains Mono', monospace" }}>{name}</span>
          </div>
          <span style={{
            fontSize: "0.5625rem", fontWeight: 700, padding: "2px 7px", borderRadius: 999,
            color: statusColor,
            background: `${statusColor}18`,
            border: `1px solid ${statusColor}40`,
          }}>{status}</span>
        </div>
      ))}
    </div>
  )
}

function DevicesMockup() {
  const devices = [
    { name: "MacBook Pro M3 (16-inch)", tag: "AST-00104", serial: "C02F87...", status: "ASSIGNED", ok: false },
    { name: "iPad Air (6th Gen)", tag: "AST-00142", serial: "DM4D91...", status: "AVAILABLE", ok: true },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
      {devices.map(({ name, tag, serial, status, ok }) => (
        <div key={tag} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.625rem 0.75rem", borderRadius: "0.625rem",
          border: "1px solid var(--border)", background: "var(--background)",
        }}>
          <div>
            <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: 0, fontSize: "0.8125rem" }}>{name}</p>
            <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.625rem", fontFamily: "'JetBrains Mono', monospace" }}>
              Tag: {tag} | {serial}
            </p>
          </div>
          <span style={{
            fontSize: "0.5625rem", fontWeight: 700, padding: "3px 8px", borderRadius: 999,
            color: ok ? "#22c55e" : "var(--primary)",
            background: ok ? "#22c55e18" : "var(--primary-glow)",
            border: `1px solid ${ok ? "#22c55e40" : "color-mix(in srgb, var(--primary) 30%, transparent)"}`,
          }}>{status}</span>
        </div>
      ))}
    </div>
  )
}

function AttendanceMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", padding: "0.5rem 0" }}>
      <div style={{
        width: 96, height: 96, borderRadius: "50%",
        border: "2px solid color-mix(in srgb, var(--primary) 30%, transparent)",
        background: "var(--primary-glow)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        animation: "soft-pulse 2s ease-in-out infinite",
      }}>
        <Clock size={22} style={{ color: "var(--primary)" }} />
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: "var(--primary)", fontSize: "0.75rem", marginTop: 4 }}>
          09:02 AM
        </span>
      </div>
      <span className="section-badge">
        <span className="pulse-dot" /> Shift Checked-In via geofence
      </span>
    </div>
  )
}

function PayrollMockup() {
  return (
    <div style={{ borderRadius: "0.625rem", border: "1px solid var(--border)", overflow: "hidden", fontSize: "0.8125rem" }}>
      {[
        { label: "Base Salary (Monthly)", value: "$6,450.00", color: "var(--text-primary)", bold: true },
        { label: "Overtime Allowance (1.5×)", value: "+$325.00", color: "#22c55e", bold: false },
        { label: "Tax Deduction (W-4)", value: "−$1,245.00", color: "#f43f5e", bold: false },
      ].map(({ label, value, color, bold }) => (
        <div key={label} style={{
          display: "flex", justifyContent: "space-between",
          padding: "0.625rem 0.875rem",
          borderBottom: "1px solid var(--border)",
          background: "var(--background)",
          fontWeight: bold ? 700 : 400,
        }}>
          <span style={{ color: "var(--text-muted)" }}>{label}</span>
          <span style={{ color, fontFamily: "'JetBrains Mono', monospace" }}>{value}</span>
        </div>
      ))}
      <div style={{
        display: "flex", justifyContent: "space-between",
        padding: "0.75rem 0.875rem",
        background: "var(--surface)",
        fontWeight: 700,
      }}>
        <span style={{ color: "var(--text-primary)" }}>Net Pay</span>
        <span style={{ color: "var(--primary)", fontFamily: "'JetBrains Mono', monospace" }}>$5,530.00 USD</span>
      </div>
    </div>
  )
}

function ReviewsMockup() {
  const bars = [
    { label: "Performance Index", value: "4.8 / 5.0", pct: 96 },
    { label: "Goal Progression (OKRs)", value: "85% Completed", pct: 85 },
    { label: "Peer Feedback Score", value: "4.6 / 5.0", pct: 92 },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
      {bars.map(({ label, value, pct }) => (
        <div key={label}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.375rem" }}>
            <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 500 }}>{label}</span>
            <span style={{ fontSize: "0.8125rem", color: "var(--primary)", fontWeight: 600 }}>{value}</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: "var(--border)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: "var(--primary)", borderRadius: 999, transition: "width 1s var(--ease-spring)" }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function SandboxMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
        background: "var(--primary-glow)",
        border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
      }}>
        <div>
          <span style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: "0.8125rem" }}>
            [SANDBOX] Engineering Division
          </span>
          <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.6875rem" }}>Modelled Headcount: +5 new slots</p>
        </div>
        <span className="section-badge">DRAFT</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
        {[["Payroll Overhead", "+$30,000/mo"], ["Recruit Cost", "$12,500"]].map(([label, val]) => (
          <div key={label} style={{
            padding: "0.625rem", borderRadius: "0.5rem",
            border: "1px solid var(--border)", background: "var(--background)", textAlign: "center",
          }}>
            <p style={{ fontSize: "0.625rem", color: "var(--text-muted)", margin: "0 0 2px" }}>{label}</p>
            <p style={{ fontWeight: 700, color: "var(--text-primary)", margin: 0, fontSize: "0.875rem", fontFamily: "'JetBrains Mono', monospace" }}>{val}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function MatrixMockup() {
  const cells = [
    "Enigma", "High Potential", "Star Performer",
    "Dilemma", "Key Contributor", "High Professional",
    "Underperformer", "Effective", "Solid Professional",
  ]
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.375rem" }}>
      {cells.map((cell, idx) => (
        <div key={idx} style={{
          padding: "0.5rem 0.25rem", borderRadius: "0.375rem",
          textAlign: "center", fontSize: "0.625rem",
          border: idx === 2
            ? "1px solid color-mix(in srgb, var(--primary) 40%, transparent)"
            : "1px solid var(--border)",
          background: idx === 2 ? "var(--primary-glow)" : "var(--background)",
          color: idx === 2 ? "var(--primary)" : "var(--text-muted)",
          fontWeight: idx === 2 ? 700 : 400,
          minHeight: 52,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        }}>
          {cell}
          {idx === 2 && <span style={{ fontSize: "0.5rem", color: "var(--primary)", marginTop: 2 }}>(3 Candidates)</span>}
        </div>
      ))}
    </div>
  )
}

function DefaultMockup({ Icon, title }: { Icon: React.ElementType; title: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem", padding: "2rem 0" }}>
      <div style={{
        width: 64, height: 64, borderRadius: "50%",
        background: "var(--primary-glow)",
        border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <Icon size={28} style={{ color: "var(--primary)" }} />
      </div>
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", margin: 0, textAlign: "center" }}>
        {title} Dashboard
      </p>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        {["Active", "Pending", "Archived"].map(s => (
          <span key={s} className="section-badge" style={{ fontSize: "0.5625rem" }}>{s}</span>
        ))}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   PAGE
══════════════════════════════════════════════════════════════ */
export default function ProductDetailPage() {
  useScrollReveal()
  const params = useParams()
  const slug = String(params?.slug || "")
  const feature = FEATURES_DATA[slug]

  if (!feature) {
    return (
      <main style={{ background: "var(--background)", color: "var(--text-primary)", minHeight: "100vh" }}
        className="flex flex-col items-center justify-center px-6">
        <ShieldAlert size={56} style={{ color: "var(--primary)", marginBottom: "1rem" }} className="animate-bounce" />
        <h1 className="font-serif" style={{ fontSize: "1.75rem", fontWeight: 500, marginBottom: "0.5rem" }}>
          Feature Not Found
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9375rem", textAlign: "center", maxWidth: 360, marginBottom: "1.5rem" }}>
          The requested platform feature could not be located in our product index.
        </p>
        <Link href="/products" className="btn-primary">
          Browse Platform <ArrowRight size={15} />
        </Link>
      </main>
    )
  }

  const FeatureIcon = ICON_MAP[feature.iconName] || Globe

  const MockupMap: Record<MockupType, React.ReactNode> = {
    directory: <DirectoryMockup />,
    chart: <OrgChartMockup />,
    vault: <VaultMockup />,
    devices: <DevicesMockup />,
    attendance: <AttendanceMockup />,
    payroll: <PayrollMockup />,
    reviews: <ReviewsMockup />,
    sandbox: <SandboxMockup />,
    matrix: <MatrixMockup />,
    default: <DefaultMockup Icon={FeatureIcon} title={feature.title} />,
  }

  return (
    <main style={{ background: "var(--background)", color: "var(--text-primary)", minHeight: "100vh", overflowX: "hidden" }}>

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section style={{ paddingTop: "8rem", paddingBottom: "5rem", position: "relative", overflow: "hidden" }}>
        <div className="dot-grid" />
        {/* Ambient glow */}
        <div style={{
          position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)",
          width: "min(800px, 120vw)", height: 400,
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(60px)", opacity: 0.9, pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 10 }}>
          {/* Breadcrumb */}
          <nav className="hero-badge flex items-center gap-2" style={{ fontSize: "0.8125rem", marginBottom: "2rem" }}>
            <Link href="/products" style={{ color: "var(--text-muted)", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.375rem" }}
              className="hover:text-primary transition-colors">
              <ArrowLeft size={13} /> Platform
            </Link>
            <ArrowRight size={12} style={{ color: "var(--border)" }} />
            <span style={{ color: "var(--primary)" }}>{feature.category}</span>
            <ArrowRight size={12} style={{ color: "var(--border)" }} />
            <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{feature.title}</span>
          </nav>

          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "3rem", alignItems: "start", maxWidth: "72rem" }}
            className="grid-cols-1 lg:grid-cols-2">
            {/* Left — headline */}
            <div>
              <div className="hero-eyebrow mb-4">
                <span className="section-badge">
                  <FeatureIcon size={11} /> {feature.category}
                </span>
              </div>
              <h1 className="hero-title font-serif" style={{
                fontSize: "clamp(2rem, 5vw, 3.75rem)",
                fontWeight: 500, lineHeight: 1.08, letterSpacing: "-0.025em",
                marginBottom: "1.25rem",
              }}>
                {feature.headline}
              </h1>
              <p className="hero-sub" style={{
                fontSize: "clamp(1rem, 1.8vw, 1.125rem)",
                color: "var(--text-muted)", lineHeight: 1.75, maxWidth: "44rem",
                marginBottom: "2rem",
              }}>
                {feature.description}
              </p>

              <div className="hero-cta flex flex-wrap gap-3">
                <Link href="/demo" className="btn-primary">
                  Request Demo <ArrowRight size={15} />
                </Link>
                <Link href="/products" className="btn-ghost">
                  ← All Features
                </Link>
              </div>
            </div>

            {/* Right — ROI card */}
            <div className="hero-visual" style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "1.25rem",
              padding: "2rem",
              minWidth: 220,
              position: "relative",
              overflow: "hidden",
            }}>
              <div style={{
                position: "absolute", top: -30, right: -30, width: 120, height: 120,
                background: "var(--primary-glow)", borderRadius: "50%", filter: "blur(40px)",
              }} />
              <p style={{ fontSize: "0.625rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700, marginBottom: "1rem" }}>
                Estimated ROI Metric
              </p>
              <div className="shimmer-text" style={{ fontSize: "clamp(3rem, 8vw, 4.5rem)", fontWeight: 800, lineHeight: 1, marginBottom: "0.5rem" }}>
                {feature.roi.value}
              </div>
              <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)", fontWeight: 500 }}>
                {feature.roi.label}
              </p>
            </div>
          </div>

          {/* Stats strip */}
          <div className="hero-trust" style={{
            display: "flex", flexWrap: "wrap", gap: "0.75rem",
            marginTop: "3rem", paddingTop: "2rem",
            borderTop: "1px solid var(--border)",
          }}>
            {feature.stats.map(({ label, value }) => (
              <div key={label} style={{
                padding: "0.625rem 1rem",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "0.625rem",
                display: "flex", alignItems: "center", gap: "0.5rem",
              }}>
                <CheckCircle2 size={12} style={{ color: "var(--primary)", flexShrink: 0 }} />
                <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--text-primary)" }}>{value}</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Mockup + Highlights ───────────────────────────────────── */}
      <section style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "5rem 0" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2.5rem", alignItems: "start" }}
            className="grid-2col">

            {/* Interactive Console Mockup */}
            <div className="reveal">
              <p style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--primary)", marginBottom: "1rem" }}>
                Live Preview
              </p>
              <ConsoleShell>
                {MockupMap[feature.mockupType]}
              </ConsoleShell>
            </div>

            {/* Key Capabilities */}
            <div className="reveal" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
              <div>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--primary)", marginBottom: "0.75rem" }}>
                  Key Capabilities
                </p>
                <h2 className="font-serif" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", fontWeight: 500, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
                  Everything you need, built in
                </h2>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {feature.highlights.map(({ name, desc }, i) => (
                  <div key={name} className={`reveal delay-${i + 1}`} style={{
                    display: "flex", gap: "0.875rem", alignItems: "flex-start",
                    padding: "1rem", borderRadius: "0.75rem",
                    background: "var(--background)", border: "1px solid var(--border)",
                  }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: "0.5rem", flexShrink: 0,
                      background: "var(--primary-glow)",
                      border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <CheckCircle2 size={14} style={{ color: "var(--primary)" }} />
                    </div>
                    <div>
                      <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.25rem", fontSize: "0.9375rem" }}>{name}</p>
                      <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.875rem", lineHeight: 1.65 }}>{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Social proof strip ─────────────────────────────────────── */}
      <section style={{ padding: "3rem 0", background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ display: "flex", gap: "2px" }}>
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={14} style={{ fill: "var(--primary)", color: "var(--primary)" }} />
                ))}
              </div>
              <span style={{ fontSize: "0.875rem", color: "var(--text-muted)", fontWeight: 500 }}>
                4.8 / 5 · Rated by 1,200+ HR teams
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
              {["SOC 2 Type II", "GDPR Ready", "ISO 27001"].map(badge => (
                <span key={badge} style={{
                  fontSize: "0.6875rem", padding: "4px 10px", borderRadius: "0.375rem",
                  background: "var(--surface)", border: "1px solid var(--border)",
                  color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace",
                }}>{badge}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA section ───────────────────────────────────────────── */}
      <section style={{ padding: "6rem 0", background: "var(--surface)" }}>
        <div className="container reveal" style={{ maxWidth: 640, textAlign: "center" }}>
          <span className="section-badge mb-5 inline-flex">
            <span className="pulse-dot" /> Ready to get started?
          </span>
          <h2 className="font-serif" style={{
            fontSize: "clamp(1.75rem, 4vw, 3rem)", fontWeight: 500,
            lineHeight: 1.1, letterSpacing: "-0.02em", margin: "1rem 0 1.25rem",
          }}>
            Transform your HR with{" "}
            <span className="shimmer-text">{feature.title}</span>
          </h2>
          <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75, marginBottom: "2.5rem" }}>
            Join thousands of companies using WorkSyncPro to run smarter, faster HR. Connect with our team for a tailored product walkthrough.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.875rem", justifyContent: "center" }}>
            <Link href="/demo" className="btn-primary">
              Book a Product Demo <ArrowRight size={15} />
            </Link>
            <Link href="/pricing" className="btn-ghost">
              View Pricing Plans
            </Link>
          </div>
        </div>
      </section>

    </main>
  )
}
