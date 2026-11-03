import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CmsBlogArticle } from '@/components/cms-blog-article';
import { getPublishedCmsBlogPost, getPublishedCmsPage } from '@/lib/cms-public';
import { SITE_URL } from '@/lib/site-config';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedCmsBlogPost(slug);
  if (!post) return { title: 'Article not found | OrbitaHR', robots: { index: false, follow: false } };
  const canonical = `${SITE_URL}/blog/${post.slug}`;
  return {
    title: post.seoTitle || `${post.title} | OrbitaHR`,
    description: post.seoDescription || post.excerpt,
    alternates: { canonical },
    robots: { index: !post.noIndex, follow: true },
    openGraph: { title: post.seoTitle || post.title, description: post.seoDescription || post.excerpt, url: canonical, type: 'article', images: post.coverImageUrl ? [{ url: post.coverImageUrl, alt: post.coverImageAlt || post.title }] : undefined },
  };
}

export default async function CmsBlogPostPage({ params }: Props) {
  const { slug } = await params;
  const [post, blogPage] = await Promise.all([getPublishedCmsBlogPost(slug), getPublishedCmsPage('blog')]);
  if (!post) notFound();
  const labels = Object.fromEntries((blogPage?.content.sections.find((section) => section.id === 'blog-ui-copy')?.items ?? []).map((item) => [item.id, item.body]));
  return <CmsBlogArticle post={post} labels={labels} />;
}
