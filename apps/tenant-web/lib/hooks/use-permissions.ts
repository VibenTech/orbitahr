'use client'

import { useAuthStore } from '@/lib/stores/auth-store'
import { hasPermission } from '@/lib/role-utils'

export function usePermissions() {
  const user = useAuthStore((s) => s.user)
  const permissions: string[] = user?.permissions ?? []

  return {
    can: (permission: string) => hasPermission(permissions, permission),
    role: user?.role,
    permissions,
  }
}
