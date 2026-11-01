import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CmsPublicPage } from '@/components/cms-public-page'
import { getPublishedCmsMetadata, getPublishedCmsPage } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('use-cases')) ?? {}
}

export default async function UseCasesPage() {
  const page = await getPublishedCmsPage('use-cases')
  if (!page?.content.hero.heading) notFound()
  return <CmsPublicPage page={page} />
}
