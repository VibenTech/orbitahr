import { notFound } from 'next/navigation'
import { CmsPublicPage } from '@/components/cms-public-page'
import { getPublishedCmsPage } from '@/lib/cms-public'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params
  const page = await getPublishedCmsPage(slug)
  if (!page?.content.hero.heading || page.route !== `/products/${slug}`) notFound()
  return <CmsPublicPage page={page} />
}
