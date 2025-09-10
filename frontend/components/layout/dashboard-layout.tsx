"use client"

import type React from "react"
import { ClientOnly } from "@/components/client-only"
import { DashboardLayout as ResponsiveSidebar } from "./responsive-sidebar"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <ClientOnly>
      <ResponsiveSidebar>
        {children}
      </ResponsiveSidebar>
    </ClientOnly>
  )
}
