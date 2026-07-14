// Role utilities — canonical role type + normalization helpers.
// RBAC / permission-based navigation is intentionally NOT ported here; roles are
// used only for display and the auth user shape until the permission model lands.

export type UserRole = "ADMIN" | "MANAGER" | "HR" | "EMPLOYEE";

const USER_ROLES = ["ADMIN", "MANAGER", "HR", "EMPLOYEE"] as const satisfies readonly UserRole[];

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

/** Normalize API/user input to the canonical uppercase `UserRole`. */
export function toUserRole(role: string | undefined | null): UserRole {
  const u = (role ?? "EMPLOYEE").trim().toUpperCase();
  return isUserRole(u) ? u : "EMPLOYEE";
}

export const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  HR: "HR",
  EMPLOYEE: "Employee",
};

export function getRoleDisplayName(role: string): string {
  return ROLE_DISPLAY_NAMES[toUserRole(role)] ?? role;
}
