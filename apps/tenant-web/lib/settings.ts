// Settings persistence for WorkSyncPro
// Stores per-user settings and organization settings in localStorage

import { type User } from "@/lib/auth"

const USER_SETTINGS_KEY = "worksyncpro_user_settings_v1"
const ORG_SETTINGS_KEY = "worksyncpro_org_settings_v1"

export interface UserSettings {
  theme: "light" | "dark" | "system"
  notifications: {
    email: boolean
    inApp: boolean
    sound: boolean
    weeklySummary: boolean
  }
  profile: {
    firstName?: string
    lastName?: string
    avatar?: string
  }
}

export interface OrganizationSettings {
  companyName: string
  timezone: string
  workWeek: ("Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun")[]
  workingHours: { start: string; end: string }
  attendance: {
    allowRemoteCheckIn: boolean
    lateThresholdMinutes: number
  }
}

const defaultUserSettings: UserSettings = {
  theme: "system",
  notifications: {
    email: true,
    inApp: true,
    sound: false,
    weeklySummary: true,
  },
  profile: {},
}

const defaultOrgSettings: OrganizationSettings = {
  companyName: "Your Company",
  timezone: "UTC",
  workWeek: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  workingHours: { start: "09:00", end: "17:00" },
  attendance: {
    allowRemoteCheckIn: true,
    lateThresholdMinutes: 10,
  },
}

export function getUserSettings(userId: string): UserSettings {
  if (typeof window === "undefined") return defaultUserSettings
  const raw = localStorage.getItem(`${USER_SETTINGS_KEY}:${userId}`)
  if (!raw) return defaultUserSettings
  try {
    return { ...defaultUserSettings, ...(JSON.parse(raw) as UserSettings) }
  } catch {
    return defaultUserSettings
  }
}

export function saveUserSettings(userId: string, settings: Partial<UserSettings>) {
  if (typeof window === "undefined") return
  const current = getUserSettings(userId)
  const next: UserSettings = { ...current, ...settings, notifications: { ...current.notifications, ...(settings.notifications || {}) }, profile: { ...current.profile, ...(settings.profile || {}) } }
  localStorage.setItem(`${USER_SETTINGS_KEY}:${userId}`, JSON.stringify(next))
}

export function getOrganizationSettings(companyId: string): OrganizationSettings {
  if (typeof window === "undefined") return defaultOrgSettings
  const raw = localStorage.getItem(`${ORG_SETTINGS_KEY}:${companyId}`)
  if (!raw) return defaultOrgSettings
  try {
    return { ...defaultOrgSettings, ...(JSON.parse(raw) as OrganizationSettings) }
  } catch {
    return defaultOrgSettings
  }
}

export function saveOrganizationSettings(user: User, settings: Partial<OrganizationSettings>) {
  if (user.role !== "ADMIN") throw new Error("Only admin can update organization settings")
  if (typeof window === "undefined") return
  const orgKey = user.companyId ?? "default-org"
  const current = getOrganizationSettings(orgKey)
  const next: OrganizationSettings = {
    ...current,
    ...settings,
    attendance: { ...current.attendance, ...(settings.attendance || {}) },
  }
  localStorage.setItem(`${ORG_SETTINGS_KEY}:${orgKey}`, JSON.stringify(next))
}


