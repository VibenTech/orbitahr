import {
  Info,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  MessageCircle,
  type LucideIcon,
} from "lucide-react"

export type RowType = "info" | "success" | "warning" | "error"

export type RowCategory =
  | "attendance"
  | "leave"
  | "payroll"
  | "system"
  | "general"
  | "communication"
  | "interview"
  | "task"
  | "project"
  | "asset"
  | "disciplinary"
  | "offboarding"
  | "performance"

export interface InAppNotificationRow {
  id: string
  title: string
  message: string
  type: RowType
  category: RowCategory
  actionUrl?: string | null
  isRead: boolean
  createdAt: string
}

const VALID_CATEGORIES: RowCategory[] = [
  "attendance", "leave", "payroll", "system", "general",
  "communication", "interview", "task", "project",
  "asset", "disciplinary", "offboarding", "performance",
]

function coerceType(t: string | undefined): RowType {
  if (t === "success" || t === "warning" || t === "error" || t === "info") return t
  return "info"
}

function coerceCategory(c: string | undefined): RowCategory {
  return VALID_CATEGORIES.includes(c as RowCategory) ? (c as RowCategory) : "general"
}

export function mapApiToRow(raw: Record<string, unknown>): InAppNotificationRow {
  const createdAt =
    typeof raw.createdAt === "string"
      ? raw.createdAt
      : raw.createdAt instanceof Date
        ? raw.createdAt.toISOString()
        : new Date().toISOString()
  return {
    id: String(raw.id ?? ""),
    title: String(raw.title ?? "Notification"),
    message: String(raw.message ?? ""),
    type: coerceType(raw.type as string | undefined),
    category: coerceCategory(raw.category as string | undefined),
    actionUrl: (raw.actionUrl as string | null | undefined) ?? undefined,
    isRead: Boolean(raw.isRead),
    createdAt,
  }
}

export function toRows(rawList: unknown): InAppNotificationRow[] {
  return Array.isArray(rawList)
    ? (rawList as Record<string, unknown>[]).map(mapApiToRow)
    : []
}

export function iconFor(type: RowType, category?: RowCategory): LucideIcon {
  if (category === "communication") return MessageCircle
  switch (type) {
    case "success": return CheckCircle
    case "warning": return AlertTriangle
    case "error": return AlertCircle
    default: return Info
  }
}

export function iconColors(type: RowType, category?: RowCategory): string {
  if (category === "communication")
    return "text-violet-500 bg-violet-500/10 border-violet-500/20"
  switch (type) {
    case "success": return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
    case "warning": return "text-amber-500 bg-amber-500/10 border-amber-500/20"
    case "error":   return "text-rose-500 bg-rose-500/10 border-rose-500/20"
    default:        return "text-sky-500 bg-sky-500/10 border-sky-500/20"
  }
}

export function accentColor(type: RowType, category?: RowCategory): string {
  if (category === "communication") return "bg-violet-500"
  switch (type) {
    case "success": return "bg-emerald-500"
    case "warning": return "bg-amber-500"
    case "error":   return "bg-rose-500"
    default:        return "bg-sky-500"
  }
}
