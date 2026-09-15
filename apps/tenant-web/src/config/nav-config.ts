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
};

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { id: "dashboard", href: "/", label: "Dashboard", icon: LayoutDashboard, group: "Overview", description: "Executive overview of your organization" },
      { id: "analytics", href: "/analytics", label: "Analytics", icon: BarChart3, group: "Overview", description: "Cross-module HR analytics & reporting" },
    ],
  },
  {
    label: "People",
    items: [
      { id: "employees", href: "/employees", label: "Employees", icon: Users, group: "People", description: "Employee directory & records" },
      { id: "team", href: "/team", label: "Team", icon: UsersRound, group: "People", description: "My team overview" },
      { id: "org-chart", href: "/org-chart", label: "Org Chart", icon: Network, group: "People", description: "Organizational structure" },
      { id: "onboarding", href: "/onboarding", label: "Onboarding", icon: LogIn, group: "People", description: "New hire onboarding workflows", badge: "6", badgeTone: "info" },
      { id: "offboarding", href: "/offboarding", label: "Offboarding", icon: LogOut, group: "People", description: "Exit management" },
    ],
  },
  {
    label: "Time",
    items: [
      { id: "attendance", href: "/attendance", label: "Attendance", icon: Clock, group: "Time", description: "Daily attendance tracking" },
      { id: "biometric", href: "/biometric", label: "Biometric", icon: Fingerprint, group: "Time", description: "Device & biometric sync" },
      { id: "leave", href: "/leave", label: "Leave", icon: CalendarDays, group: "Time", description: "Leave requests & policies", badge: "12", badgeTone: "warning" },
      { id: "overtime", href: "/overtime-approval", label: "Overtime", icon: Timer, group: "Time", description: "Overtime requests & approvals" },
      { id: "schedules", href: "/shifts", label: "Schedules", icon: CalendarClock, group: "Time", description: "Shift & roster management" },
    ],
  },
  {
    label: "Compensation",
    items: [
      { id: "payroll", href: "/payroll", label: "Payroll", icon: Wallet, group: "Compensation", description: "Payroll runs & salary" },
      { id: "expenses", href: "/expenses", label: "Expenses", icon: Receipt, group: "Compensation", description: "Expense claims & approvals", badge: "8", badgeTone: "warning" },
      { id: "leave-encashment", href: "/leave-encashment", label: "Leave Encashment", icon: Banknote, group: "Compensation", description: "Convert leave to payout" },
      { id: "benefits", href: "/benefits", label: "Benefits", icon: HeartHandshake, group: "Compensation", description: "Benefits & perks administration", permission: "benefits:view" },
    ],
  },
  {
    label: "Talent",
    items: [
      { id: "performance", href: "/performance-reviews", label: "Performance Reviews", icon: TrendingUp, group: "Talent", description: "Reviews & OKRs" },
      { id: "succession", href: "/succession", label: "Succession Planning", icon: GitBranch, group: "Talent", description: "Talent pipelines & successors" },
      { id: "workforce", href: "/workforce", label: "Workforce Planning", icon: LineChart, group: "Talent", description: "Headcount & capacity planning" },
      { id: "team-pulse", href: "/pulse", label: "Team Pulse", icon: Activity, group: "Talent", description: "Engagement & sentiment" },
      { id: "recognition", href: "/recognition", label: "Recognition", icon: Award, group: "Talent", description: "Kudos & rewards" },
      { id: "disciplinary", href: "/disciplinary", label: "Disciplinary", icon: Gavel, group: "Talent", description: "Incidents & actions" },
      { id: "wellness", href: "/wellness", label: "Wellness", icon: HeartPulse, group: "Talent", description: "Wellness programs" },
    ],
  },
  {
    label: "Hiring",
    items: [
      { id: "jobs", href: "/jobs", label: "Jobs", icon: Briefcase, group: "Hiring", description: "Open positions & pipelines" },
      { id: "interviews", href: "/my-interviews", label: "Interviews", icon: Video, group: "Hiring", description: "Interview scheduling & feedback" },
    ],
  },
  {
    label: "Work",
    items: [
      { id: "projects", href: "/projects", label: "Projects", icon: FolderKanban, group: "Work", description: "Project & task tracking" },
      { id: "communication", href: "/communication", label: "Communication", icon: MessageSquare, group: "Work", description: "Internal messaging" },
      { id: "announcements", href: "/announcements", label: "Announcements", icon: Megaphone, group: "Work", description: "Company-wide announcements" },
      { id: "marketing", href: "/marketing", label: "Marketing", icon: Mail, group: "Work", description: "Email campaigns, audiences & mailing" },
    ],
  },
  {
    label: "Compliance",
    items: [
      { id: "compliance", href: "/compliance", label: "Compliance", icon: ShieldCheck, group: "Compliance", description: "Policies & regulatory tracking" },
      { id: "notifications", href: "/notifications", label: "Notifications", icon: Bell, group: "Compliance", description: "System & alerts center" },
      { id: "audit-logs", href: "/audit-logs", label: "Audit Logs", icon: ScrollText, group: "Compliance", description: "Activity & change history" },
    ],
  },
  {
    label: "Resources",
    items: [
      { id: "documents", href: "/documents", label: "Documents", icon: FileText, group: "Resources", description: "Document repository" },
      { id: "assets", href: "/assets", label: "Assets", icon: Boxes, group: "Resources", description: "Asset & inventory tracking" },
    ],
  },
  {
    label: "System",
    items: [
      { id: "settings", href: "/settings", label: "Settings", icon: Settings, group: "System", description: "Workspace & system settings" },
      { id: "smtp", href: "/settings/smtp", label: "SMTP Setup", icon: Mail, group: "System", description: "Dedicated mail server & SMTP configuration", permission: "settings:view", badge: "Admin" },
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
