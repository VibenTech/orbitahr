import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { StoreProvider } from "@/components/providers/store-provider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "OrbitaHR",
  description:
    "Modern AI-powered HRMS platform for managing people, time, payroll, performance, and compliance.",
  openGraph: {
    title: "OrbitaHR",
    description:
      "Modern AI-powered HRMS platform for managing people, time, payroll, performance, and compliance.",
  },
  keywords: ["HRMS", "HR Software", "OrbitaHR", "Human Resources", "Payroll", "Attendance", "Performance"],
  authors: [{ name: "OrbitaHR" }],
  // Favicon + apple-touch icon come from the file convention: src/app/icon.png
  // and src/app/apple-icon.png (generated from the brand mark). No manual
  // `icons` entry — the old one pointed at a non-existent /logo.svg.
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${geistMono.variable} font-sans antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <StoreProvider>
              {children}
              <Toaster />
              <SonnerToaster position="bottom-right" richColors closeButton />
            </StoreProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
