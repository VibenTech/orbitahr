import type { Metadata } from "next"
import { notFound } from 'next/navigation'
import OriginalBlogPage from "@/components/original-pages/blog"
import { getPublishedCmsBlogPosts, getPublishedCmsMetadata, getPublishedCmsPage } from "@/lib/cms-public"

export async function generateMetadata(): Promise<Metadata> { return (await getPublishedCmsMetadata('blog')) ?? {} }

export default async function BlogPage() {
  const cms = await getPublishedCmsPage('blog')
  if (!cms?.content.hero.heading) notFound()
  const posts = await getPublishedCmsBlogPosts()
  return <OriginalBlogPage page={cms} posts={posts} />
}
