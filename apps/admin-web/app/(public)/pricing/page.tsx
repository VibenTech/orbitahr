import { notFound } from 'next/navigation'
import { CmsPublicPage } from '@/components/cms-public-page'
import { getPublishedCmsPage } from '@/lib/cms-public'

export default async function PricingPage() {
  const page = await getPublishedCmsPage('pricing')
  if (!page?.content.hero.heading || !page.content.pricing?.plans.length) notFound()
  return <CmsPublicPage page={page} />
}
