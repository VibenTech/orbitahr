import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Changelog | OrbitaHR",
  description: "Product updates and release notes for the OrbitaHR platform.",
}

export default function ChangelogPage() {
  return <PublicInfoPage
    eyebrow="Product updates"
    title="What’s new at OrbitaHR."
    description="A home for product improvements, new capabilities, and platform updates."
    sections={[
      { title: "Release notes are coming soon", body: "We’re preparing a public release notes feed. For current product capabilities, explore the product directory or talk with our team." },
      { title: "What you can explore today", body: "OrbitaHR brings employee records, payroll, time tracking, hiring, talent workflows, and reporting into one platform.", link: { href: "/products", label: "Browse product modules" } },
    ]}
    action={{ href: "/contact", label: "Ask about a platform update" }}
  />
}
