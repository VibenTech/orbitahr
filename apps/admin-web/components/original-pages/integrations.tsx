import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "integrations", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-16aec167aa02")}
    title={text("copy-7c4d3e3c7559")}
    description={text("copy-83cc78914ecd")}
    sections={[
      { title: text("copy-64fe696a9347"), body: text("copy-8d915b837de5"), link: { href: text("url-9c5544db949c"), label: text("copy-5a756181d2bf") } },
      { title: text("copy-7c1348481ccf"), body: text("copy-2399be2a1a0f") },
      { title: text("copy-30ec258a5ca5"), body: text("copy-ab7957ea42e6") },
      { title: text("copy-5ce1980fd864"), body: text("copy-19dd1607f7f0") },
      { title: text("copy-c0f994fb0432"), body: text("copy-a1eed96b50ae"), link: { href: text("url-4eb950636535"), label: text("copy-836837791d12") } },
    ]}
    action={{ href: text("url-c918c7721b18"), label: text("copy-beae4de3a674") }}
  />
}
  return <OriginalView />
}
