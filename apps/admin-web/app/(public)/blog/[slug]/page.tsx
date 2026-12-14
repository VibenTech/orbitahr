import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CmsBlogArticle } from '@/components/cms-blog-article';
import { getPublishedCmsBlogPost, getPublishedCmsPage } from '@/lib/cms-public';
import { DEFAULT_OG_IMAGE, SITE_URL, brandedTitle } from '@/lib/site-config';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedCmsBlogPost(slug);
  if (!post) return { title: 'Article not found', robots: { index: false, follow: false } };
  const canonical = `${SITE_URL}/blog/${post.slug}`;
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt;
  const image = post.coverImageUrl ? { url: post.coverImageUrl, alt: post.coverImageAlt || post.title } : { url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'OrbitaHR' };
  return {
    title: brandedTitle(title),
    description,
    alternates: { canonical },
    robots: { index: !post.noIndex, follow: true },
    openGraph: { title, description, url: canonical, siteName: 'OrbitaHR', type: 'article', publishedTime: post.publishedAt ?? undefined, authors: post.author ? [post.author] : undefined, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export default async function CmsBlogPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, blogPage] = await Promise.all([getPublishedCmsBlogPost(slug), getPublishedCmsPage('blog')]);
  if (!post) notFound();
  const labels = Object.fromEntries((blogPage?.content.sections.find((section) => section.id === 'blog-ui-copy')?.items ?? []).map((item) => [item.id, item.body]));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    image: post.coverImageUrl ? [new URL(post.coverImageUrl, SITE_URL).toString()] : undefined,
    datePublished: post.publishedAt ?? undefined,
    author: post.author ? { '@type': 'Person', name: post.author } : { '@id': `${SITE_URL}/#organization` },
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
    <CmsBlogArticle post={post} labels={labels} />
  </>;
}
