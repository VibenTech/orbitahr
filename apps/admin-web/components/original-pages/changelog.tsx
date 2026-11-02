import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "changelog", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-ef4c05efaf50")}
    title={text("copy-72c05367b44c")}
    description={text("copy-b3dacc438595")}
    sections={[
      { title: text("copy-2348e45c0119"), body: text("copy-8734abbacadc") },
      { title: text("copy-c3c034a3564b"), body: text("copy-d160942d920d"), link: { href: text("url-d66ca189b1e7"), label: text("copy-0a187a75c740") } },
    ]}
    action={{ href: text("url-4eb950636535"), label: text("copy-836837791d12") }}
  />
}
  return <OriginalView />
}
