import type { Metadata } from 'next'
import { getCmsMetadata, getPublishedCmsPage } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPublishedCmsPage('pricing')
  return page ? getCmsMetadata(page) : {}
}

export default async function PricingLayout({ children }: { children: React.ReactNode }) {
  return children
}
