import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "press", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-5684ab15a91c")}
    title={text("copy-00c011f890db")}
    description={text("copy-3afeb23b177c")}
    sections={[
      { title: text("copy-87e0333c12b1"), body: text("copy-f3dc1fe3ac0e") },
      { title: text("copy-0e3585d944f7"), body: text("copy-d4affd50f3b5"), link: { href: text("url-a96a5867c4ae"), label: text("copy-b53526c527d6") } },
      { title: text("copy-46a84ec52053"), body: text("copy-20f75834e5fa"), link: { href: text("url-979bddc4a8ca"), label: text("copy-87e0333c12b1") } },
    ]}
    action={{ href: text("url-4eb950636535"), label: text("copy-4314f5b56450") }}
  />
}
  return <OriginalView />
}
