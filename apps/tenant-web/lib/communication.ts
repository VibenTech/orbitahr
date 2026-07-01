import { toUserRole } from "@/lib/role-utils"

/** Admin, Manager, HR, and Employee roles may create or modify communication groups. */
export function canCreateGroup(user: { role: string }): boolean {
  return true
}
