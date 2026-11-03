import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return (await getPublishedCmsMetadata(slug)) ?? {}
}

export default function ProductDetailLayout({ children }: { children: React.ReactNode }) {
  return children
}
