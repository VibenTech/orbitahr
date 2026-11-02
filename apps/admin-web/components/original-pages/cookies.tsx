import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "cookies", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-fa1a9c947c79")}
    title={text("copy-ee290b3ddbc8")}
    description={text("copy-246112d8bbe6")}
    updated={"October 14, 2026"}
    sections={[
      { title: text("copy-2a5508aa9829"), body: text("copy-3edca5e54ec1") },
      { title: text("copy-94c116ee118a"), body: text("copy-84166a8c9cdd") },
      { title: text("copy-9d9d6acfc021"), body: text("copy-a5cd79451b37"), link: { href: text("url-82651887cbb0"), label: text("copy-c3cecab0b463"), external: true } },
      { title: text("copy-86cb08a84ff4"), body: text("copy-4fcf994aaaf6") },
      { title: text("copy-2b5c3d26721a"), body: text("copy-8fd96b0e0656"), link: { href: text("url-af9a5978efc9"), label: text("copy-d96584a1aa27") } },
    ]}
    action={{ href: text("url-0ece7f7c306b"), label: text("copy-fe22f2b376c9") }}
  />
}
  return <OriginalView />
}
