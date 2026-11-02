import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "security", key)


function OriginalView() {
  return <PublicInfoPage actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-cb422f905a3c")}
    title={text("copy-66a30ba4729e")}
    description={text("copy-108dc4ab9271")}
    sections={[
      { title: "Tenant data isolation", body: "Each workspace is provisioned with its own tenant database, keeping one organization’s records separate from another’s." },
      { title: "Access controls and accountability", body: "Role based permissions help administrators control who can access sensitive workflows. Audit history supports review of important changes." },
      { title: "Encryption and infrastructure", body: "OrbitaHR’s published security materials describe encryption at rest and in transit, along with monitoring and regular security reviews." },
      { title: "Security documentation", body: "For current audit reports, security questionnaires, or details about controls relevant to your organization, contact our team." },
      { title: "Privacy", body: "Read how OrbitaHR handles personal information and privacy requests.", link: { href: "/privacy", label: "View the Privacy Policy" } },
    ]}
    action={{ href: "/contact", label: "Contact our team" }}
  />
}
  return <OriginalView />
}
