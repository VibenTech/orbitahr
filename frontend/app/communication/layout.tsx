"use client"

import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { DashboardLayout } from "@/components/layout/dashboard-layout"

export default function CommunicationLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  )
}


