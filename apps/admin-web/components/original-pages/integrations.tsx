import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "integrations", key)


function OriginalView() {
  return <PublicInfoPage actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-16aec167aa02")}
    title={text("copy-7c4d3e3c7559")}
    description={text("copy-83cc78914ecd")}
    sections={[
      { title: "REST API and webhooks", body: "Build connections to accounting, ERP, CRM, and internal systems using the OrbitaHR API and event driven webhooks.", link: { href: "/products/webhooks-api", label: "Explore API and webhook capabilities" } },
      { title: "Calendars and interviews", body: "Connect scheduling workflows with Google and Outlook calendars to coordinate interviews and team events." },
      { title: "Attendance devices", body: "Bring time records into your attendance workflows through supported biometric and device sync options." },
      { title: "Email and notifications", body: "Use workspace email settings and notification workflows to keep employees and admins informed." },
      { title: "Need a specific connection?", body: "Tell us which systems your team uses. We can discuss the available integration path for your workspace.", link: { href: "/contact", label: "Contact our team" } },
    ]}
    action={{ href: "/demo", label: "Book a Demo" }}
  />
}
  return <OriginalView />
}
