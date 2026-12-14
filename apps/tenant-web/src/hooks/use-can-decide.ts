import { useAuthStore } from "@/lib/stores/auth-store";

/**
 * Whether the signed-in user may decide a given person's request. Mirrors the
 * API: nobody approves or rejects their own, except a Super Admin.
 */
export function useCanDecide(): (employeeId: string | null | undefined) => boolean {
  const user = useAuthStore((s) => s.user);
  return (employeeId) => !!user?.isSuperAdmin || !user?.employeeId || user.employeeId !== employeeId;
}
