import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { StoreProvider } from "@/components/providers/store-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { ConditionalDashboardLayout } from "@/components/layout/conditional-dashboard-layout"
import { Toaster } from "@/components/ui/toaster"

export const metadata: Metadata = {
  title: "WorkSyncPro - Modern HRMS Solution",
  description:
    "Complete HR management system with employee management, attendance tracking, payroll, and project management.",
  generator: "WorkSyncPro",
  keywords: ["HRMS", "Human Resources", "Attendance", "Payroll", "Employee Management"],
  authors: [{ name: "WorkSyncPro Team" }],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="antialiased">
      <head>
        <meta name="theme-color" content="#059669" />
      </head>
      <body className="font-sans">
        <QueryProvider>
          <StoreProvider>
            <ConditionalDashboardLayout>
              {children}
            </ConditionalDashboardLayout>
            <Toaster />
          </StoreProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
