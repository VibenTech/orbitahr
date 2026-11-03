import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "security", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-cb422f905a3c")}
    title={text("copy-66a30ba4729e")}
    description={text("copy-108dc4ab9271")}
    sections={[
      { title: text("copy-0e664e7396ea"), body: text("copy-c5dc80779a22") },
      { title: text("copy-22869285a72b"), body: text("copy-986b8ba29b3e") },
      { title: text("copy-39cf86359977"), body: text("copy-f12c5695aaeb") },
      { title: text("copy-9cfd4fea13c3"), body: text("copy-11ec0cfe16fd") },
      { title: text("copy-54a57c3147c4"), body: text("copy-aa94e3b6b795"), link: { href: text("url-0ece7f7c306b"), label: text("copy-d018205194dd") } },
    ]}
    action={{ href: text("url-4eb950636535"), label: text("copy-836837791d12") }}
  />
}
  return <OriginalView />
}
