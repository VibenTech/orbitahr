import {
  LayoutDashboard,
  Users,
  UsersRound,
  Network,
  FileText,
  Boxes,
  Clock,
  Fingerprint,
  CalendarDays,
  Timer,
  CalendarClock,
  Wallet,
  Receipt,
  Banknote,
  HeartHandshake,
  HeartPulse,
  TrendingUp,
  GitBranch,
  LineChart,
  Activity,
  Award,
  Gavel,
  Briefcase,
  Video,
  LogOut,
  LogIn,
  FolderKanban,
  MessageSquare,
  Megaphone,
  BarChart3,
  ShieldCheck,
  Bell,
  ScrollText,
  Settings,
  Mail,
  Trash2,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  group: string;
  description: string;
  badge?: string;
  badgeTone?: "info" | "warning" | "success" | "destructive";
  permission?: string;
  /** Feature flag ID from tenant.features[] that gates this module. Core modules (dashboard, employees, team, org-chart, settings) have no feature flag and are always visible. */
  feature?: string;
};

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { id: "dashboard", href: "/", label: "Dashboard", icon: LayoutDashboard, group: "Overview", description: "Executive overview of your organization" },
      { id: "analytics", href: "/analytics", label: "Analytics", icon: BarChart3, group: "Overview", description: "Cross-module HR analytics & reporting", feature: "analytics" },
    ],
  },
  {
    label: "People",
    items: [
      { id: "employees", href: "/employees", label: "Employees", icon: Users, group: "People", description: "Employee directory & records" },
      { id: "team", href: "/team", label: "Team", icon: UsersRound, group: "People", description: "My team overview" },
      { id: "org-chart", href: "/org-chart", label: "Org Chart", icon: Network, group: "People", description: "Organizational structure" },
      { id: "onboarding", href: "/onboarding", label: "Onboarding", icon: LogIn, group: "People", description: "New hire onboarding workflows", badge: "6", badgeTone: "info", feature: "onboarding" },
      { id: "offboarding", href: "/offboarding", label: "Offboarding", icon: LogOut, group: "People", description: "Exit management", feature: "offboarding" },
    ],
  },
  {
    label: "Time",
    items: [
      { id: "attendance", href: "/attendance", label: "Attendance", icon: Clock, group: "Time", description: "Daily attendance tracking", feature: "attendance" },
      { id: "biometric", href: "/biometric", label: "Biometric", icon: Fingerprint, group: "Time", description: "Device & biometric sync", feature: "biometric" },
      { id: "leave", href: "/leave", label: "Leave", icon: CalendarDays, group: "Time", description: "Leave requests & policies", badge: "12", badgeTone: "warning", feature: "leave" },
      { id: "overtime", href: "/overtime-approval", label: "Overtime", icon: Timer, group: "Time", description: "Overtime requests & approvals", feature: "overtime" },
      { id: "schedules", href: "/shifts", label: "Schedules", icon: CalendarClock, group: "Time", description: "Shift & roster management", feature: "schedules" },
    ],
  },
  {
    label: "Compensation",
    items: [
      { id: "payroll", href: "/payroll", label: "Payroll", icon: Wallet, group: "Compensation", description: "Payroll runs & salary", feature: "payroll" },
      { id: "expenses", href: "/expenses", label: "Expenses", icon: Receipt, group: "Compensation", description: "Expense claims & approvals", badge: "8", badgeTone: "warning", feature: "expenses" },
      { id: "leave-encashment", href: "/leave-encashment", label: "Leave Encashment", icon: Banknote, group: "Compensation", description: "Convert leave to payout", feature: "leave-encashment" },
      { id: "benefits", href: "/benefits", label: "Benefits", icon: HeartHandshake, group: "Compensation", description: "Benefits & perks administration", permission: "benefits:view", feature: "benefits" },
    ],
  },
  {
    label: "Talent",
    items: [
      { id: "performance", href: "/performance-reviews", label: "Performance Reviews", icon: TrendingUp, group: "Talent", description: "Reviews & OKRs", feature: "performance" },
      { id: "succession", href: "/succession", label: "Succession Planning", icon: GitBranch, group: "Talent", description: "Talent pipelines & successors", feature: "succession" },
      { id: "workforce", href: "/workforce", label: "Workforce Planning", icon: LineChart, group: "Talent", description: "Headcount & capacity planning", feature: "workforce" },
      { id: "team-pulse", href: "/pulse", label: "Team Pulse", icon: Activity, group: "Talent", description: "Engagement & sentiment", feature: "team-pulse" },
      { id: "recognition", href: "/recognition", label: "Recognition", icon: Award, group: "Talent", description: "Kudos & rewards", feature: "recognition" },
      { id: "disciplinary", href: "/disciplinary", label: "Disciplinary", icon: Gavel, group: "Talent", description: "Incidents & actions", feature: "disciplinary" },
      { id: "wellness", href: "/wellness", label: "Wellness", icon: HeartPulse, group: "Talent", description: "Wellness programs", feature: "wellness" },
    ],
  },
  {
    label: "Hiring",
    items: [
      { id: "jobs", href: "/jobs", label: "Jobs", icon: Briefcase, group: "Hiring", description: "Open positions & pipelines", feature: "recruitment" },
      { id: "interviews", href: "/my-interviews", label: "Interviews", icon: Video, group: "Hiring", description: "Interview scheduling & feedback", feature: "interviews" },
    ],
  },
  {
    label: "Work",
    items: [
      { id: "projects", href: "/projects", label: "Projects", icon: FolderKanban, group: "Work", description: "Project & task tracking", feature: "projects" },
      { id: "communication", href: "/communication", label: "Communication", icon: MessageSquare, group: "Work", description: "Internal messaging", feature: "communication" },
      { id: "announcements", href: "/announcements", label: "Announcements", icon: Megaphone, group: "Work", description: "Company-wide announcements", feature: "announcements" },
      { id: "marketing", href: "/marketing", label: "Marketing", icon: Mail, group: "Work", description: "Email campaigns, audiences & mailing", feature: "marketing" },
    ],
  },
  {
    label: "Compliance",
    items: [
      { id: "compliance", href: "/compliance", label: "Compliance", icon: ShieldCheck, group: "Compliance", description: "Policies & regulatory tracking", feature: "compliance" },
      { id: "notifications", href: "/notifications", label: "Notifications", icon: Bell, group: "Compliance", description: "System & alerts center", feature: "notifications" },
      { id: "audit-logs", href: "/audit-logs", label: "Audit Logs", icon: ScrollText, group: "Compliance", description: "Activity & change history", feature: "audit-logs" },
    ],
  },
  {
    label: "Resources",
    items: [
      { id: "documents", href: "/documents", label: "Documents", icon: FileText, group: "Resources", description: "Document repository", feature: "documents" },
      { id: "assets", href: "/assets", label: "Assets", icon: Boxes, group: "Resources", description: "Asset & inventory tracking", feature: "assets" },
    ],
  },
  {
    label: "System",
    items: [
      { id: "settings", href: "/settings", label: "Settings", icon: Settings, group: "System", description: "Workspace & system settings" },
      { id: "smtp", href: "/settings/email", label: "Email notifications", icon: Mail, group: "System", description: "Choose which HR and project emails your workspace sends", permission: "settings:view" },
      { id: "trash", href: "/trash", label: "Trash", icon: Trash2, group: "System", description: "Restore or permanently delete removed records", permission: "settings:view" },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const NAV_ITEM_MAP: Record<string, NavItem> = Object.fromEntries(
  ALL_NAV_ITEMS.map((i) => [i.id, i]),
);

export const NAV_HREF_MAP: Record<string, NavItem> = Object.fromEntries(
  ALL_NAV_ITEMS.map((i) => [i.href, i]),
);

export const DEFAULT_FAVORITES = ["dashboard", "employees", "leave", "payroll", "analytics"];
