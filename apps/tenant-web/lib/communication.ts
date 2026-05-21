import { toUserRole } from "@/lib/role-utils"

/** Admin and manager roles may create or modify communication groups. */
export function canCreateGroup(user: { role: string }): boolean {
  const role = toUserRole(user.role)
  return role === "ADMIN" || role === "MANAGER"
}
