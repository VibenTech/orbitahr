import type React from "react"
import type { Metadata, Viewport } from "next"
import "./globals.css"
import { StoreProvider } from "@/components/providers/store-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { ConditionalDashboardLayout } from "@/components/layout/conditional-dashboard-layout"
import { Toaster } from "sonner"
import { ThemeProvider, themeInitScript } from "@/components/theme/theme-provider"
import { ServiceWorkerInit } from "@/components/pwa/service-worker-init"
import { InstallPrompt } from "@/components/pwa/install-prompt"
import { ErrorBoundary } from "@/components/error-boundary"
import { I18nProvider } from "@/components/i18n-provider"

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
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:m-4 focus:inline-block focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground focus:shadow focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
        >
          Skip to main content
        </a>
        <QueryProvider>
          <StoreProvider>
            <ThemeProvider>
              <I18nProvider>
                <ErrorBoundary>
                  <ConditionalDashboardLayout>
                    {children}
                  </ConditionalDashboardLayout>
                </ErrorBoundary>
              </I18nProvider>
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
