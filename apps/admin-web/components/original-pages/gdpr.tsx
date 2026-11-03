import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "gdpr", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-b8c21e4adfb3")}
    title={text("copy-354d8121cde2")}
    description={text("copy-e7eaf24443c5")}
    updated={"October 14, 2026"}
    sections={[
      { title: text("copy-d576d8843f9a"), body: text("copy-198e7dc7400a") },
      { title: text("copy-f40c2493f97b"), body: text("copy-e79f8417e089") },
      { title: text("copy-1d2685b19510"), body: text("copy-6b114f3229aa") },
      { title: text("copy-8e8006398d0f"), body: text("copy-167d8ec569a7"), link: { href: text("url-b70dd85399ae"), label: text("copy-5739752b9064"), external: true } },
      { title: text("copy-f2d6f2822808"), body: text("copy-64f8bc54224c"), link: { href: text("url-0ece7f7c306b"), label: text("copy-d018205194dd") } },
    ]}
    action={{ href: text("url-af9a5978efc9"), label: text("copy-e5de533f1077") }}
  />
}
  return <OriginalView />
}
