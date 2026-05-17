import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { StoreProvider } from "@/components/providers/store-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { ConditionalDashboardLayout } from "@/components/layout/conditional-dashboard-layout"
import { Toaster } from "sonner"
import { ThemeProvider, themeInitScript } from "@/components/theme/theme-provider"
import { ThemeSwitcher } from "@/components/theme/theme-switcher"
import { ServiceWorkerInit } from "@/components/pwa/service-worker-init"
import { InstallPrompt } from "@/components/pwa/install-prompt"
import { ErrorBoundary } from "@/components/error-boundary"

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
  themeColor: "#059669",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="scroll-smooth antialiased" suppressHydrationWarning data-theme="electric-indigo">
      <head>
        {/* Anti-flicker: applies saved theme + mode before first paint */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <QueryProvider>
          <StoreProvider>
            <ThemeProvider>
              <ErrorBoundary>
                <ConditionalDashboardLayout>
                  {children}
                </ConditionalDashboardLayout>
              </ErrorBoundary>
              <ThemeSwitcher />
              <Toaster />
              <ServiceWorkerInit />
              <InstallPrompt />
            </ThemeProvider>
          </StoreProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
