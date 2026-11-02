import { PublicInfoPage } from "@/components/public-info-page"
import type { PublishedCmsBlogPost, PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page, posts = [] }: { page: PublishedCmsPage; posts?: PublishedCmsBlogPost[] }) {
  const text = (key: string) => originalText(page, "blog", key)


function OriginalView() {
  return <PublicInfoPage actionHeading={text("shared-actionHeading")} actionDescription={text("shared-actionDescription")}
    eyebrow={text("copy-7f5a7ccd11ed")}
    title={text("copy-e23837657004")}
    description={text("copy-764cbf0903ab")}
    sections={posts.length ? posts.map(post => ({title: post.title, body: post.excerpt, link: {href: `/blog/${post.slug}`, label: post.title}})) : [
      { title: "Articles are on the way", body: "We’re putting together our first collection of guides and perspectives for HR and people operations teams. In the meantime, explore the platform or get in touch with our team." },
      { title: "Topics we’ll cover", items: ["Simplifying recurring HR administration", "Designing thoughtful onboarding experiences", "Building reliable payroll and attendance workflows", "Using people data to make better decisions"] },
    ]}
    action={{ href: "/products", label: "Explore the platform" }}
  />
}
  return <OriginalView />
}
