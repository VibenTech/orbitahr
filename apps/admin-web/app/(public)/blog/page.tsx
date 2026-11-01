import type { Metadata } from "next"
import { notFound } from 'next/navigation'
import { CmsPublicPage } from "@/components/cms-public-page"
import { getPublishedCmsBlogPosts, getPublishedCmsMetadata, getPublishedCmsPage } from "@/lib/cms-public"
import Link from 'next/link'

export async function generateMetadata(): Promise<Metadata> { return (await getPublishedCmsMetadata('blog')) ?? {} }

export default async function BlogPage() {
  const cms = await getPublishedCmsPage('blog')
  if (!cms?.content.hero.heading) notFound()
  const posts = await getPublishedCmsBlogPosts()
  const blogCopy = Object.fromEntries((cms.content.sections.find((section) => section.id === 'blog-ui-copy')?.items ?? []).map((item) => [item.id, item.body]))
  return <><CmsPublicPage page={cms} />{posts.length > 0 && <section className="cms-blog-list container" aria-labelledby="cms-blog-list-title"><div className="cms-blog-list-heading"><div><p className="home-eyebrow">{blogCopy.articleListEyebrow ?? ''}</p><h2 id="cms-blog-list-title">{blogCopy.articleListHeading ?? ''}</h2></div></div><div className="cms-blog-grid">{posts.map((post) => <article className="cms-blog-card" key={post.slug}>{post.coverImageUrl && <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true"><img src={post.coverImageUrl} alt={post.coverImageAlt || ''} loading="lazy" /></Link>}<div className="cms-blog-card-copy"><span className="cms-blog-category">{post.category}</span><h3><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3><p>{post.excerpt}</p><div className="cms-blog-byline">{post.author && <span>{post.author}</span>}{post.publishedAt && <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' })}</time>}</div></div></article>)}</div></section>}</>
}
