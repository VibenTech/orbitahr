import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Integrations | OrbitaHR",
  description: "Connect OrbitaHR to your existing tools with APIs, webhooks, calendar connections, and workflow integrations.",
}

export default function IntegrationsPage() {
  return <PublicInfoPage
    eyebrow="Connected workflows"
    title="Bring your tools together."
    description="Connect HR workflows with the systems your team already uses, and keep people data moving where it needs to go."
    sections={[
      { title: "REST API and webhooks", body: "Build connections to accounting, ERP, CRM, and internal systems using the OrbitaHR API and event driven webhooks.", link: { href: "/products/webhooks-api", label: "Explore API and webhook capabilities" } },
      { title: "Calendars and interviews", body: "Connect scheduling workflows with Google and Outlook calendars to coordinate interviews and team events." },
      { title: "Attendance devices", body: "Bring time records into your attendance workflows through supported biometric and device sync options." },
      { title: "Email and notifications", body: "Use workspace email settings and notification workflows to keep employees and admins informed." },
      { title: "Need a specific connection?", body: "Tell us which systems your team uses. We can discuss the available integration path for your workspace.", link: { href: "/contact", label: "Discuss an integration" } },
    ]}
    action={{ href: "/demo", label: "See OrbitaHR in action" }}
  />
}
