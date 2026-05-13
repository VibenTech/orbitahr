'use client'

import { useAuthStore } from '@/lib/stores/auth-store'

export function usePermissions() {
  const user = useAuthStore((s) => s.user)
  const permissions: string[] = user?.permissions ?? []

  return {
    can: (permission: string) => permissions.includes(permission),
    role: user?.role,
    permissions,
  }
}
