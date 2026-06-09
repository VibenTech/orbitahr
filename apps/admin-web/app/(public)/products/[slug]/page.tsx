"use client"

import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import {
  Activity, ArrowRight, Award, BarChart3, Briefcase, Calendar,
  Check, CheckCircle2, Clock, CreditCard, FileText, Globe, LayoutDashboard,
  LogOut, Megaphone, MessageSquare, Scan, Settings, Shield, Star,
  Target, TrendingUp, UserPlus, Users, Zap, Heart, Layers, Network, Lock, ShieldAlert, Cpu
} from "lucide-react"

// Inline styling helpers for Card components to keep page dependency-free
function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-900 text-slate-100 shadow ${className || ""}`} {...props}>
      {children}
    </div>
  )
}

// Inline styling helpers for CardHeader
function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`flex flex-col space-y-1.5 p-6 ${className || ""}`} {...props}>
      {children}
    </div>
  )
}

// Inline styling helpers for CardTitle
function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={`font-semibold leading-none tracking-tight text-white ${className || ""}`} {...props}>
      {children}
    </h3>
  )
}

// Inline styling helpers for CardDescription
function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`text-sm text-slate-400 ${className || ""}`} {...props}>
      {children}
    </p>
  )
}

// Inline styling helpers for CardContent
function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`p-6 pt-0 ${className || ""}`} {...props}>
      {children}
    </div>
  )
}

// Icon mapping helper
const ICON_MAP: Record<string, any> = {
  Users, Clock, FileText, Target, Briefcase, BarChart3,
  LayoutDashboard, Globe, Zap, Settings, Shield, Award,
  CreditCard, Activity, Calendar, LogOut, MessageSquare, Megaphone,
  TrendingUp, Layers, Scan, UserPlus, Heart, Network, Lock, ShieldAlert, Cpu
}

interface FeatureDetails {
  title: string
  category: string
  headline: string
  description: string
  highlights: { name: string; desc: string }[]
  roi: { label: string; value: string }
  gradient: string
  iconName: string
  mockupType: "directory" | "chart" | "vault" | "devices" | "attendance" | "payroll" | "reviews" | "sandbox" | "matrix" | "default"
}

const FEATURES_DATA: Record<string, FeatureDetails> = {
  "employee-directory": {
    title: "Employee Directory",
    category: "Core HR",
    headline: "Your entire workforce, searchable in real-time",
    description: "Say goodbye to scattered spreadsheets. WorkSyncPro's employee directory acts as your single source of truth for employee data, role histories, contact info, and structural mappings.",
    highlights: [
      { name: "Rich Custom Fields", desc: "Add any data point needed for local compliance or company structure." },
      { name: "Time-Travel Audits", desc: "Review complete job histories and historical profiles with exact dates." },
      { name: "Smart Search", desc: "Instant matching by name, skill, role, or department." }
    ],
    roi: { label: "Data retrieval speedup", value: "95%" },
    gradient: "from-blue-600 via-indigo-600 to-purple-600",
    iconName: "Users",
    mockupType: "directory"
  },
  "org-chart": {
    title: "Organization Chart",
    category: "Core HR",
    headline: "Visualize reporting lines automatically",
    description: "An interactive organization chart that dynamically reconstructs reporting structures as departments are updated, candidates hired, or promotions approved.",
    highlights: [
      { name: "Interactive Pan & Zoom", desc: "Navigate deep team structures and departmental subdivisions smoothly." },
      { name: "Export & Share", desc: "Download high-res snapshots for internal design reviews." },
      { name: "Instant Updates", desc: "No manual drawing tools required. Reflects changes in real-time." }
    ],
    roi: { label: "Org mapping overhead", value: "Zero" },
    gradient: "from-indigo-600 via-purple-600 to-pink-600",
    iconName: "LayoutDashboard",
    mockupType: "chart"
  },
  "document-vault": {
    title: "Document Vault",
    category: "Core HR",
    headline: "Secure, encrypted workforce files storage",
    description: "Store contracts, NDAs, health declarations, and legal policies. Full compliance-ready document vault with digital sign-offs and expiry warnings.",
    highlights: [
      { name: "Role-Based Access", desc: "Fine-grained permission rings secure sensitive pay documents." },
      { name: "E-Signatures", desc: "Request digital signatures for policies and onboarding booklets." },
      { name: "Expiry Reminders", desc: "Get notifications before certifications or compliance docs expire." }
    ],
    roi: { label: "Filing speed improvement", value: "80%" },
    gradient: "from-purple-600 via-pink-600 to-rose-600",
    iconName: "FileText",
    mockupType: "vault"
  },
  "asset-management": {
    title: "Asset Management",
    category: "Core HR",
    headline: "Hardware and device lifecycle tracker",
    description: "Monitor hardware assignments, tracking serial numbers, conditions, and custody logs. Integrates with onboarding to provision equipment automatically.",
    highlights: [
      { name: "Auto-Generated Tags", desc: "Unique tags like AST-00001 track device custody records." },
      { name: "Acknowledge Alerts", desc: "Prompt employees to acknowledge receipt of laptops upon delivery." },
      { name: "Return Checklists", desc: "De-provision and return hardware cleanly during exit offboarding." }
    ],
    roi: { label: "Unreturned hardware loss", value: "0%" },
    gradient: "from-pink-600 via-rose-600 to-orange-600",
    iconName: "Zap",
    mockupType: "devices"
  },
  "global-compliance": {
    title: "Global Compliance & Visas",
    category: "Core HR",
    headline: "Multi-entity registry, visa tracker, and GDPR portal",
    description: "Run regional entities in local currencies, track work visa expiration alerts, submit GDPR erasure requests, and pre-seed statutory labor compliance checklists.",
    highlights: [
      { name: "90-Day Visa Warning", desc: "Warns HR admins and employees before work authorization documents expire." },
      { name: "GDPR Right to Be Forgotten", desc: "Scrubs personal data automatically while maintaining relational business history." },
      { name: "Statutory Checklists", desc: "Pre-seeds tax and labor checklists for the US, UK, Germany, and France." }
    ],
    roi: { label: "Compliance audit rating", value: "100%" },
    gradient: "from-violet-600 via-indigo-700 to-blue-900",
    iconName: "Globe",
    mockupType: "default"
  },
  "attendance": {
    title: "Attendance & QR Scan",
    category: "Time & Leave",
    headline: "Geofenced and touch-free time tracking",
    description: "Capture shifts accurately. Features GPS coordinate logging, geofencing, QR code scanning, and biometric device integration.",
    highlights: [
      { name: "Geofenced Boundaries", desc: "Enforce check-ins only when employees are inside the physical workplace." },
      { name: "Contactless QR Check-In", desc: "Set up tablet kiosks at office doors for fast QR entries." },
      { name: "Live Roster View", desc: "See who is currently clocked in, late, or absent from the live dashboard." }
    ],
    roi: { label: "Timecard fraud reduction", value: "99%" },
    gradient: "from-blue-500 via-teal-500 to-emerald-500",
    iconName: "Clock",
    mockupType: "attendance"
  },
  "leave-management": {
    title: "Leave Management",
    category: "Time & Leave",
    headline: "Leave policy engine without the spreadsheets",
    description: "Create custom leave types (Sick, Vacation, Maternity, Study) with custom accruals, carry-over rules, and automated approval workflows.",
    highlights: [
      { name: "Custom Policy Accruals", desc: "Configure complex monthly or annual accrual caps dynamically." },
      { name: "Leave Calendar Sync", desc: "Synchronizes leave requests with Google Calendar and Outlook." },
      { name: "Manager Approval Chains", desc: "Requests are auto-routed to managers based on company reporting structure." }
    ],
    roi: { label: "Admin time saved", value: "12h/mo" },
    gradient: "from-teal-500 via-emerald-500 to-green-500",
    iconName: "Calendar",
    mockupType: "default"
  },
  "shift-scheduling": {
    title: "Shift Scheduling",
    category: "Time & Leave",
    headline: "Drag-and-drop workforce shift scheduler",
    description: "Organize employee shifts. Conflict prevention checks check for double-booking or mandatory rest hour violations automatically.",
    highlights: [
      { name: "Drag-and-Drop Editor", desc: "Build weekly shift grids and assign roles in seconds." },
      { name: "Conflict Flags", desc: "Get warned if a scheduling violation or budget limit occurs." },
      { name: "SMS & Email Notifications", desc: "Notify staff of schedule changes with one click." }
    ],
    roi: { label: "Shift coverage efficiency", value: "+30%" },
    gradient: "from-emerald-500 via-green-500 to-lime-500",
    iconName: "Clock",
    mockupType: "default"
  },
  "timesheets": {
    title: "Timesheets & Overtime",
    category: "Time & Leave",
    headline: "Project-level logging & overtime calculator",
    description: "Link hours worked to specific client projects. Autocalculates overtime rates and routes timesheets to managers for one-click approval.",
    highlights: [
      { name: "Project Hour Mapping", desc: "Distribute hours worked across projects and tasks." },
      { name: "Automatic OT Math", desc: "Calculates standard, 1.5x, or double overtime rates based on regional guidelines." },
      { name: "Payroll Export", desc: "Directly syncs timesheet calculations to payroll runs." }
    ],
    roi: { label: "Billing error reduction", value: "85%" },
    gradient: "from-green-500 via-lime-500 to-yellow-500",
    iconName: "FileText",
    mockupType: "default"
  },
  "payroll": {
    title: "Automated Payroll",
    category: "Payroll & Comp",
    headline: "Run payroll in minutes, not days",
    description: "Calculate base salary, regional tax withholdings, custom allowances, and deductions. Automatically updates when shifts, overtime, or unpaid leave change.",
    highlights: [
      { name: "One-Click Processing", desc: "Calculate, audit, and finalize payroll runs in under 3 minutes." },
      { name: "Unified Allowances", desc: "Handle housing, travel, and custom allowances cleanly." },
      { name: "Automatic Payslip Delivery", desc: "Delivers branded, itemized payslips to employee vaults." }
    ],
    roi: { label: "Payroll processing speedup", value: "10x" },
    gradient: "from-orange-500 via-amber-500 to-yellow-500",
    iconName: "CreditCard",
    mockupType: "payroll"
  },
  "expense-management": {
    title: "Expense Management",
    category: "Payroll & Comp",
    headline: "Receipt OCR and policy compliance checks",
    description: "Submit expenses with OCR receipt scanning, link transactions to business trips, and sync data directly with accounting software.",
    highlights: [
      { name: "OCR Receipt Scanning", desc: "Auto-extracts merchant, amount, date, and category in seconds." },
      { name: "Policy Checks", desc: "Flags items that violate company policy caps automatically." },
      { name: "Corporate Card Sync", desc: "Imports transactions directly to speed up reconciliation." }
    ],
    roi: { label: "Reconciliation speedup", value: "70%" },
    gradient: "from-amber-500 via-red-500 to-pink-500",
    iconName: "FileText",
    mockupType: "default"
  },
  "benefits": {
    title: "Benefits Administration",
    category: "Payroll & Comp",
    headline: "Employee benefit plans and COBRA automation",
    description: "Enroll employees in medical and retirement benefits, compare packages side-by-side, and trigger compliance alerts automatically.",
    highlights: [
      { name: "Comparison Grid", desc: "Let employees review premiums and deductibles side-by-side." },
      { name: "Pension Calculator", desc: "Pre-calculate employee contribution matches dynamically." },
      { name: "COBRA Workflow", desc: "Triggers statutory COBRA coverage alerts automatically upon offboarding." }
    ],
    roi: { label: "COBRA violation risk", value: "0%" },
    gradient: "from-pink-500 via-purple-600 to-indigo-650",
    iconName: "Award",
    mockupType: "default"
  },
  "leave-encashment": {
    title: "Leave Encashment",
    category: "Payroll & Comp",
    headline: "Unused leave cash-out processor",
    description: "Auto-calculate payouts for unused leave balances during annual cycles or offboarding processes, conforming to local compliance guidelines.",
    highlights: [
      { name: "Automatic Balances Check", desc: "Queries live leave ledgers to compute outstanding days." },
      { name: "Custom Rate Modifiers", desc: "Apply company or local standard rate ratios to balances." },
      { name: "Exit Finalization Sync", desc: "Integrates with offboarding to bundle cash-outs with final pay." }
    ],
    roi: { label: "Payout calculation math errors", value: "Zero" },
    gradient: "from-purple-650 via-indigo-600 to-blue-500",
    iconName: "CreditCard",
    mockupType: "default"
  },
  "performance-reviews": {
    title: "Performance Reviews",
    category: "Talent & Performance",
    headline: "Structured reviews, goal tracking, and OKRs",
    description: "Run 360-degree review cycles, track personal goals, align employee key results with corporate priorities, and log professional development plans.",
    highlights: [
      { name: "360° Appraisals", desc: "Incorporate peer feedback, self-reviews, and manager ratings." },
      { name: "Goal Cascading", desc: "Link corporate OKRs directly to team and individual targets." },
      { name: "9-Box Sync", desc: "Ratings sync automatically to Succession Planning matrices." }
    ],
    roi: { label: "Review completion rate", value: "98%" },
    gradient: "from-indigo-600 via-purple-600 to-pink-600",
    iconName: "Target",
    mockupType: "reviews"
  },
  "okr-tracking": {
    title: "Goal & OKR Tracking",
    category: "Talent & Performance",
    headline: "Align objectives with business outcomes",
    description: "Align team and personal goals with overall company priorities. Features real-time goal tracking meters and key results progression.",
    highlights: [
      { name: "Key Results Metrics", desc: "Track progress using percentages, currency values, or numerical targets." },
      { name: "Goal Alignments Map", desc: "Visualize how every personal goal supports overall company objectives." },
      { name: "Automatic Reminders", desc: "Prompts staff to update target progress regularly." }
    ],
    roi: { label: "Goal alignment success", value: "+45%" },
    gradient: "from-purple-600 via-pink-600 to-rose-600",
    iconName: "Target",
    mockupType: "default"
  },
  "succession-planning": {
    title: "Succession Planning",
    category: "Talent & Performance",
    headline: "Leadership bench strength and pipeline builder",
    description: "Identify high-potential successors, map key positions, assess leadership readiness, and design personalized career development pathways.",
    highlights: [
      { name: "9-Box Talent Matrix", desc: "Visualize performance vs potential to classify high-potential stars." },
      { name: "Critical Role Tracking", desc: "Identify key roles lacking readiness-flagged successors." },
      { name: "Development Milestones", desc: "Build paths (mentorships, training) to get candidates ready." }
    ],
    roi: { label: "Vacant role backup coverage", value: "100%" },
    gradient: "from-pink-600 via-purple-600 to-indigo-800",
    iconName: "TrendingUp",
    mockupType: "matrix"
  },
  "workforce-planning": {
    title: "Workforce Planning",
    category: "Talent & Performance",
    headline: "Org sandbox design & budget sandboxing",
    description: "Model department restructures in isolated sandbox scenarios, track recruitment headcount requests, and identify capability skill gaps.",
    highlights: [
      { name: "Sandbox Org Designer", desc: "Draft org restructures in sandboxes and merge to production in one click." },
      { name: "Budget Warning Limits", desc: "See real-time budget warnings when sandbox structures exceed limits." },
      { name: "Collaboration Network Maps", desc: "Identify isolated teams using interaction mapping." }
    ],
    roi: { label: "Budget planning errors", value: "Zero" },
    gradient: "from-indigo-650 via-blue-600 to-teal-500",
    iconName: "Layers",
    mockupType: "sandbox"
  },
  "wellness": {
    title: "Wellness & Engagement",
    category: "Talent & Performance",
    headline: "Manage health initiatives, goals, and surveys",
    description: "Improve employee engagement with health challenges, goal meters, counseling directories, and ROI charts tracking healthcare cost savings.",
    highlights: [
      { name: "Fitness Challenges", desc: "Run step or health initiatives with interactive leaderboards." },
      { name: "Engagement Analytics", desc: "Tracks eNPS, pulse surveys, and engagement indicators." },
      { name: "counseling Directories", desc: "Provides counseling, mental wellness, and health directories." }
    ],
    roi: { label: "Absenteeism reduction", value: "-25%" },
    gradient: "from-teal-500 via-cyan-500 to-blue-600",
    iconName: "Heart",
    mockupType: "default"
  },
  "job-postings": {
    title: "Job Postings (ATS)",
    category: "Talent & Recruitment",
    headline: "A complete applicant tracking system",
    description: "Manage candidate pipelines from application to hiring. Host branded careers portals, schedule interviews, and auto-generate offer letters.",
    highlights: [
      { name: "Kanban Pipeline", desc: "Drag applicants across custom stages from review to hired." },
      { name: "Branded Careers Site", desc: "Publish open roles to your website in one click." },
      { name: "Interview Scheduler", desc: "Allows candidates to book slots based on interviewer availability." }
    ],
    roi: { label: "Time-to-hire reduction", value: "35%" },
    gradient: "from-blue-600 via-indigo-600 to-purple-600",
    iconName: "Briefcase",
    mockupType: "default"
  },
  "hr-analytics": {
    title: "HR Analytics",
    category: "Talent & Performance",
    headline: "Insights to drive workforce decisions",
    description: "Turn employee, payroll, and timesheet data into interactive metrics. Build custom reports, analyze turnover rates, and review audit logs.",
    highlights: [
      { name: "Pre-Built Dashboards", desc: "Analyze metrics like headcount growth, retention, and average salary." },
      { name: "Custom Report Builder", desc: "Select columns and filters to export target reports." },
      { name: "Immutable Audit Log", desc: "Log system actions to meet compliance audit requirements." }
    ],
    roi: { label: "Report prep time saved", value: "90%" },
    gradient: "from-purple-650 via-pink-650 to-rose-650",
    iconName: "BarChart3",
    mockupType: "default"
  }
}

export default function FeatureDetailPage() {
  const params = useParams()
  const router = useRouter()
  const slug = String(params?.slug || "")
  const feature = FEATURES_DATA[slug]

  if (!feature) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white px-6">
        <ShieldAlert className="h-16 w-16 text-rose-500 mb-4 animate-bounce" />
        <h1 className="text-2xl font-bold font-serif mb-2">Feature Not Found</h1>
        <p className="text-slate-400 text-sm max-w-sm text-center mb-6">
          The requested platform feature detail page could not be located in our product index.
        </p>
        <Link href="/products" className="btn-primary">
          Browse Platform Features
        </Link>
      </div>
    )
  }

  const FeatureIcon = ICON_MAP[feature.iconName] || Globe

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden pt-28 pb-20 relative">
      {/* Background decorations */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-gradient-to-b from-indigo-500/10 to-transparent blur-[120px] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:32px_32px] opacity-20 pointer-events-none" />

      <div className="container max-w-6xl mx-auto px-6 space-y-12 relative z-10">
        
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
          <Link href="/products" className="hover:text-white transition-colors">Platform</Link>
          <ArrowRight className="h-3 w-3" />
          <span className="text-indigo-400">{feature.category}</span>
          <ArrowRight className="h-3 w-3" />
          <span className="text-slate-300 font-semibold">{feature.title}</span>
        </div>

        {/* Feature Header */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
          <div className="lg:col-span-3 space-y-4">
            <div className="inline-flex items-center gap-2 bg-indigo-950/60 border border-indigo-500/20 text-indigo-300 px-3 py-1 rounded-full text-xs font-semibold">
              <FeatureIcon className="h-3.5 w-3.5" />
              {feature.category}
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold font-serif tracking-tight text-white leading-tight">
              {feature.headline}
            </h1>
            <p className="text-slate-400 text-base sm:text-lg leading-relaxed">
              {feature.description}
            </p>
          </div>

          {/* ROI Metric Card */}
          <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 to-indigo-950/40 border border-indigo-500/10 rounded-2xl p-6 flex flex-col justify-between min-h-[160px] shadow-lg relative overflow-hidden group">
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl group-hover:scale-125 transition-transform" />
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Estimated ROI Metric</span>
            <div className="space-y-1 mt-4">
              <div className="text-5xl sm:text-6xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                {feature.roi.value}
              </div>
              <p className="text-sm text-slate-300 font-medium">{feature.roi.label}</p>
            </div>
          </div>
        </div>

        {/* Core Layout: Mockup Display & Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4">
          
          {/* Simulated Interactive Mockup (No Placeholders!) */}
          <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 min-h-[350px] shadow-2xl relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-10 bg-slate-800/40 border-b border-slate-800/60 px-4 flex items-center gap-2">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              </div>
              <span className="text-[10px] text-slate-500 font-mono tracking-wider ml-2">WorkSyncPro Console</span>
            </div>

            <div className="pt-10 flex-1 flex flex-col justify-center">
              {feature.mockupType === "directory" && (
                <div className="space-y-3 font-sans text-xs">
                  <div className="flex items-center justify-between bg-slate-850/50 p-2.5 rounded-lg border border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-indigo-500 flex items-center justify-center font-bold text-white">AS</span>
                      <div>
                        <p className="font-semibold text-slate-200">Alice Smith</p>
                        <p className="text-[10px] text-slate-500">Senior Software Engineer</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-400 font-semibold border border-indigo-900">Engineering</span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-850/50 p-2.5 rounded-lg border border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-purple-500 flex items-center justify-center font-bold text-white">JB</span>
                      <div>
                        <p className="font-semibold text-slate-200">John Brown</p>
                        <p className="text-[10px] text-slate-500">HR Director</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-purple-950 text-purple-400 font-semibold border border-purple-900">People Ops</span>
                  </div>
                </div>
              )}

              {feature.mockupType === "chart" && (
                <div className="flex flex-col items-center justify-center text-xs py-4">
                  <div className="bg-indigo-950/80 border border-indigo-500/30 p-2.5 rounded-lg text-center w-36 shadow-lg">
                    <p className="font-bold text-white">Sarah Jenkins</p>
                    <p className="text-[10px] text-indigo-300">CEO & Founder</p>
                  </div>
                  <div className="h-6 w-px bg-indigo-500/20" />
                  <div className="w-56 h-px bg-indigo-500/20" />
                  <div className="flex justify-between w-64 pt-2">
                    <div className="bg-slate-850 border border-slate-800 p-2 rounded text-center w-28">
                      <p className="font-semibold text-slate-200">James Davis</p>
                      <p className="text-[9px] text-slate-500">VP Operations</p>
                    </div>
                    <div className="bg-slate-850 border border-slate-800 p-2 rounded text-center w-28">
                      <p className="font-semibold text-slate-200">Elena Rostova</p>
                      <p className="text-[9px] text-slate-500">CTO</p>
                    </div>
                  </div>
                </div>
              )}

              {feature.mockupType === "vault" && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between bg-slate-850/80 p-2 rounded border border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-rose-400" />
                      <span className="text-slate-300 font-medium">Employment_Contract_2026.pdf</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-900 font-semibold">Signed</span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-850/80 p-2 rounded border border-slate-800">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-blue-400" />
                      <span className="text-slate-300 font-medium">Mutual_Health_Insurance_Form.pdf</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-900 font-semibold">Signed</span>
                  </div>
                </div>
              )}

              {feature.mockupType === "devices" && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between bg-slate-850/70 p-2 rounded border border-slate-800">
                    <div>
                      <p className="font-semibold text-slate-200">MacBook Pro M3 (16-inch)</p>
                      <p className="text-[9px] text-slate-500">Tag: AST-00104 | Serial: C02F87...</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-blue-950 text-blue-400 font-bold border border-blue-900">ASSIGNED</span>
                  </div>
                  <div className="flex items-center justify-between bg-slate-850/70 p-2 rounded border border-slate-800">
                    <div>
                      <p className="font-semibold text-slate-200">iPad Air (6th Gen)</p>
                      <p className="text-[9px] text-slate-500">Tag: AST-00142 | Serial: DM4D91...</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 font-bold border border-emerald-900">AVAILABLE</span>
                  </div>
                </div>
              )}

              {feature.mockupType === "attendance" && (
                <div className="space-y-3 text-xs text-center py-4">
                  <div className="inline-flex flex-col items-center justify-center p-4 bg-emerald-950/40 border border-emerald-500/20 rounded-full w-24 h-24 mx-auto animate-pulse">
                    <Clock className="h-6 w-6 text-emerald-400 mb-1" />
                    <span className="font-mono font-bold text-emerald-300">09:02 AM</span>
                  </div>
                  <p className="text-[10px] text-emerald-400 font-semibold">Shift Checked-In successfully via geofence</p>
                </div>
              )}

              {feature.mockupType === "payroll" && (
                <div className="bg-slate-850/90 border border-slate-800 rounded-lg p-3 text-xs space-y-2">
                  <div className="flex justify-between font-bold border-b border-slate-800 pb-1.5 text-white">
                    <span>Base Salary (Monthly)</span>
                    <span>$6,450.00 USD</span>
                  </div>
                  <div className="flex justify-between text-slate-400 text-[11px]">
                    <span>Overtime Allowance (1.5x)</span>
                    <span className="text-emerald-400 font-semibold">+$325.00</span>
                  </div>
                  <div className="flex justify-between text-slate-400 text-[11px]">
                    <span>Tax Deduction (W-4)</span>
                    <span className="text-rose-400 font-semibold">-$1,245.00</span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-slate-800 pt-1.5 text-white">
                    <span>Net Pay</span>
                    <span>$5,530.00 USD</span>
                  </div>
                </div>
              )}

              {feature.mockupType === "reviews" && (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-medium">
                      <span>Performance Index</span>
                      <span className="text-indigo-400">4.8 / 5.0</span>
                    </div>
                    <div className="w-full bg-slate-850 rounded-full h-2">
                      <div className="bg-indigo-500 h-2 rounded-full" style={{ width: "96%" }} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-medium">
                      <span>Goal Progression (OKRs)</span>
                      <span className="text-emerald-400">85% Completed</span>
                    </div>
                    <div className="w-full bg-slate-850 rounded-full h-2">
                      <div className="bg-emerald-500 h-2 rounded-full" style={{ width: "85%" }} />
                    </div>
                  </div>
                </div>
              )}

              {feature.mockupType === "sandbox" && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2 bg-indigo-950/40 border border-indigo-500/20 rounded">
                    <div>
                      <span className="font-bold text-white">[SANDBOX] Engineering Division</span>
                      <p className="text-[10px] text-slate-400">Modelled Headcount: +5 new slots</p>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] bg-indigo-950 text-indigo-400 border border-indigo-900 font-bold">DRAFT</span>
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-1 p-2 bg-slate-850 rounded border border-slate-800 text-center">
                      <p className="text-[10px] text-slate-500">Payroll Overhead</p>
                      <p className="font-bold text-slate-200">+$30,000/mo</p>
                    </div>
                    <div className="flex-1 p-2 bg-slate-850 rounded border border-slate-800 text-center">
                      <p className="text-[10px] text-slate-500">Recruit Cost</p>
                      <p className="font-bold text-slate-200">$12,500</p>
                    </div>
                  </div>
                </div>
              )}

              {feature.mockupType === "matrix" && (
                <div className="grid grid-cols-3 gap-1.5 py-2">
                  {[
                    "Enigma", "High Potential", "Star Performer",
                    "Dilemma", "Key Contributor", "High Professional",
                    "Underperformer", "Effective", "Solid Professional"
                  ].map((cell, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded text-center border text-[9px] flex flex-col justify-center min-h-[50px] ${
                        idx === 2 ? "bg-indigo-950/60 border-indigo-500/40 text-indigo-300 font-bold" : "bg-slate-850 border-slate-800 text-slate-400"
                      }`}
                    >
                      {cell}
                      {idx === 2 && <span className="text-[7px] text-indigo-400 mt-1">(3 Candidates)</span>}
                    </div>
                  ))}
                </div>
              )}

              {feature.mockupType === "default" && (
                <div className="flex flex-col items-center justify-center text-center py-6">
                  <div className="w-16 h-16 rounded-full bg-slate-850 border border-slate-850 flex items-center justify-center text-indigo-400 shadow-inner mb-4">
                    <FeatureIcon size={30} />
                  </div>
                  <p className="text-xs text-slate-400 font-semibold">{feature.title} Dashboard Overview</p>
                  <p className="text-[10px] text-slate-500 max-w-xs mt-1">Configure compliance rules and track employee status updates securely.</p>
                </div>
              )}
            </div>

            <div className="text-right text-[10px] text-slate-500 font-mono pt-4 border-t border-slate-800/40">
              Interactive console simulation
            </div>
          </div>

          {/* Highlights & Features Breakdown */}
          <div className="space-y-6">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-sm font-semibold uppercase text-slate-400 tracking-wider">Key Capabilities</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {feature.highlights.map((hl) => (
                  <div key={hl.name} className="flex gap-3 items-start text-xs">
                    <CheckCircle2 className="h-4.5 w-4.5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-200 block text-sm font-medium">{hl.name}</strong>
                      <span className="text-slate-400 leading-relaxed block mt-0.5">{hl.desc}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Quick Demo CTA Card */}
            <div className="bg-gradient-to-br from-indigo-950 to-purple-950 border border-indigo-500/20 rounded-2xl p-6 text-white space-y-4 shadow-xl">
              <h4 className="text-md font-bold font-serif">Ready to transform your HR?</h4>
              <p className="text-xs text-indigo-200 leading-relaxed">
                Connect with our team to configure custom dashboards, local tax profiles, and compliance registries tailored for your specific operating markets.
              </p>
              <Link href="/demo" className="btn-primary w-full text-xs py-2 justify-center">
                Request Product Demo
              </Link>
            </div>
          </div>

        </div>

      </div>
    </main>
  )
}
