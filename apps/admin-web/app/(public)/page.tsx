import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CmsHomePage } from '@/components/cms-home-page'
import { getPublishedCmsMetadata, getPublishedCmsPage } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('home')) ?? {}
}

export default async function HomePage() {
  const page = await getPublishedCmsPage('home')
  if (!page?.content.hero.heading) notFound()
  return <CmsHomePage page={page} />
}
