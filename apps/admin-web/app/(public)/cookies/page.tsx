import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CmsPublicPage } from '@/components/cms-public-page'
import { getPublishedCmsMetadata, getPublishedCmsPage } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('cookies')) ?? {}
}

export default async function CookiePolicyPage() {
  const page = await getPublishedCmsPage('cookies')
  if (!page?.content.hero.heading) notFound()
  return <CmsPublicPage page={page} />
}
