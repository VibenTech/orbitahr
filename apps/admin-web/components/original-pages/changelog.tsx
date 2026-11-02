import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "changelog", key)


function OriginalView() {
  return <PublicInfoPage actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-ef4c05efaf50")}
    title={text("copy-72c05367b44c")}
    description={text("copy-b3dacc438595")}
    sections={[
      { title: "Release notes are coming soon", body: "We’re preparing a public release notes feed. For current product capabilities, explore the product directory or talk with our team." },
      { title: "What you can explore today", body: "OrbitaHR brings employee records, payroll, time tracking, hiring, talent workflows, and reporting into one platform.", link: { href: "/products", label: "Explore the platform" } },
    ]}
    action={{ href: "/contact", label: "Contact our team" }}
  />
}
  return <OriginalView />
}
