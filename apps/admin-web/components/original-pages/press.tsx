import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "press", key)


function OriginalView() {
  return <PublicInfoPage actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-5684ab15a91c")}
    title={text("copy-00c011f890db")}
    description={text("copy-3afeb23b177c")}
    sections={[
      { title: "About OrbitaHR", body: "OrbitaHR is a modern HR platform designed to bring people operations, payroll, attendance, hiring, and employee workflows into one place." },
      { title: "Media inquiries", body: "For press questions, interview requests, or approved brand assets, contact our team and include your publication and deadline.", link: { href: "mailto:hello@orbitahr.app", label: "Email hello@orbitahr.app" } },
      { title: "Company information", body: "For product details and company background, visit our About page.", link: { href: "/about", label: "About OrbitaHR" } },
    ]}
    action={{ href: "/contact", label: "Send a media inquiry" }}
  />
}
  return <OriginalView />
}
