"use client"

import React from "react"
import { useUser } from "@/lib/stores/auth-store"
import { hasPermission } from "@/lib/role-utils"

/**
 * Hook to check if the current logged-in user has specific permissions.
 * Admins always bypass all permission checks.
 */
export function useHasPermission() {
  const user = useUser()
  
  return (permissions: string | string[]) => {
    if (!user) return false
    if (user.role === "ADMIN" || user.isSuperAdmin) return true
    
    const required = Array.isArray(permissions) ? permissions : [permissions]
    return required.some(p => hasPermission(user.permissions ?? [], p))
  }
}

interface PermissionGuardProps {
  permission: string | string[]
  fallback?: React.ReactNode
  children: React.ReactNode
}

/**
 * Guard component that only renders its children if the user has at least one of the specified permissions.
 */
export function PermissionGuard({
  permission,
  fallback = null,
  children
}: PermissionGuardProps) {
  const hasPermission = useHasPermission()
  
  if (hasPermission(permission)) {
    return <>{children}</>
  }
  
  return <>{fallback}</>
}
