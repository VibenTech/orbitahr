/**
 * Sidebar categories mirror admin-web `(public)/products/page.tsx` MODULES:
 * Core HR → Time & Leave → Payroll → Talent & Performance → Recruitment → Productivity → Analytics & Admin.
 * Item order within a category follows ROLE_NAVIGATION_ITEMS order.
 */

import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Briefcase,
  Clock,
  CreditCard,
  MessageSquare,
  Target,
  Users,
} from "lucide-react"

const CATEGORY_ORDER = [
  "core-hr",
  "time-leave",
  "payroll",
  "talent",
  "recruitment",
  "productivity",
  "analytics",
] as const

export type NavSidebarCategoryId = (typeof CATEGORY_ORDER)[number]

/** Same labels + accent colors as marketing products page (core HR uses tenant theme primary). */
export const SIDEBAR_CATEGORY_DEFS: Record<
  NavSidebarCategoryId,
  { label: string; icon: LucideIcon; color: string; colorMix: string }
> = {
  "core-hr": {
    label: "Core HR",
    icon: Users,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
  },
  "time-leave": {
    label: "Time & Leave",
    icon: Clock,
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
  },
  payroll: {
    label: "Payroll",
    icon: CreditCard,
    color: "#22c55e",
    colorMix: "color-mix(in srgb, #22c55e 12%, transparent)",
  },
  talent: {
    label: "Talent & Performance",
    icon: Target,
    color: "#a855f7",
    colorMix: "color-mix(in srgb, #a855f7 12%, transparent)",
  },
  recruitment: {
    label: "Recruitment",
    icon: Briefcase,
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
  },
  productivity: {
    label: "Productivity",
    icon: MessageSquare,
    color: "#ec4899",
    colorMix: "color-mix(in srgb, #ec4899 12%, transparent)",
  },
  analytics: {
    label: "Analytics & Admin",
    icon: BarChart3,
    color: "#f97316",
    colorMix: "color-mix(in srgb, #f97316 12%, transparent)",
  },
}

const NAME_TO_CATEGORY: Record<string, NavSidebarCategoryId> = {
  Dashboard: "core-hr",
  Employees: "core-hr",
  Team: "core-hr",
  "Org chart": "core-hr",
  "My documents": "core-hr",
  "Company Policies": "core-hr",
  Assets: "core-hr",

  Attendance: "time-leave",
  Biometric: "time-leave",
  "My Attendance": "time-leave",
  "Leave Management": "time-leave",
  "Overtime Approval": "time-leave",
  Timesheet: "time-leave",
  Schedules: "time-leave",
  "My schedule": "time-leave",

  Payroll: "payroll",
  "My Payroll": "payroll",
  Expenses: "payroll",
  Benefits: "payroll",
  Wellness: "payroll",
  "Leave Encashment": "payroll",

  "Performance reviews": "talent",
  Succession: "talent",
  "Workforce Planning": "talent",
  Disciplinary: "talent",
  Recognition: "talent",
  "Team pulse": "talent",

  Jobs: "recruitment",
  "My Interviews": "recruitment",
  Onboarding: "recruitment",
  Offboarding: "recruitment",

  Projects: "productivity",
  Communication: "productivity",
  Announcements: "productivity",

  Analytics: "analytics",
  "Audit Log": "analytics",
  Notifications: "analytics",
  Settings: "analytics",
  Profile: "analytics",
  "Dev Test": "analytics",
  "Jobs API test": "analytics",
  Compliance: "analytics",
}

export type GroupedNavItem<T> = {
  categoryId: NavSidebarCategoryId
  label: string
  icon: LucideIcon
  color: string
  colorMix: string
  items: T[]
}

export function groupNavItemsForSidebar<T extends { name: string; href: string }>(
  items: T[],
): GroupedNavItem<T>[] {
  const buckets = new Map<NavSidebarCategoryId, T[]>()
  for (const id of CATEGORY_ORDER) {
    buckets.set(id, [])
  }

  for (const item of items) {
    const cat = NAME_TO_CATEGORY[item.name] ?? "analytics"
    buckets.get(cat)!.push(item)
  }

  return CATEGORY_ORDER.filter((id) => (buckets.get(id)?.length ?? 0) > 0).map((id) => {
    const def = SIDEBAR_CATEGORY_DEFS[id]
    return {
      categoryId: id,
      label: def.label,
      icon: def.icon,
      color: def.color,
      colorMix: def.colorMix,
      items: buckets.get(id)!,
    }
  })
}
