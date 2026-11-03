import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CmsPublicPage } from '@/components/cms-public-page';
import { getCmsMetadata, getPublishedCmsPageByRoute } from '@/lib/cms-public';

interface Props {
  params: Promise<{ slug: string[] }>;
}

async function resolvePage({ params }: Props) {
  const { slug } = await params;
  const route = `/${slug.join('/')}`;
  if (route === '/careers' || route.startsWith('/careers/')) return null;
  return getPublishedCmsPageByRoute(route);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await resolvePage({ params });
  return page ? getCmsMetadata(page) : { title: 'Page not found', robots: { index: false, follow: false } };
}

export default async function CustomCmsRoute({ params }: Props) {
  const page = await resolvePage({ params });
  if (!page) notFound();
  return <CmsPublicPage page={page} />;
}
