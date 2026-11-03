import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsBlogPost, PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page, posts = [] }: { page: PublishedCmsPage; posts?: PublishedCmsBlogPost[] }) {
  const text = (key: string) => originalText(page, "blog", key)


function OriginalView() {
  return <PublicInfoPage updatedPrefix={text("shared-updatedPrefix")} actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-7f5a7ccd11ed")}
    title={text("copy-e23837657004")}
    description={text("copy-764cbf0903ab")}
    sections={posts.length ? posts.map(post => ({title: post.title, body: post.excerpt, link: {href: `/blog/${post.slug}`, label: post.title}})) : [
      { title: text("copy-f0c8acfd990b"), body: text("copy-e7b04ac5f96f") },
      { title: text("copy-82d131a43d8e"), items: [text("copy-47da9e8d98d8"), text("copy-0dab8f2382b5"), text("copy-75945165ca10"), text("copy-da1196e32e5c")] },
    ]}
    action={{ href: text("url-d66ca189b1e7"), label: text("copy-0a187a75c740") }}
  />
}
  return <OriginalView />
}
