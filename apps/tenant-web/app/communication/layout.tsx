"use client"

import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"

export default function CommunicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <FeatureGuard feature="communication">
        {children}
      </FeatureGuard>
    </ProtectedRoute>
  )
}
