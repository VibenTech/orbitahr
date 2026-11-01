import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('products')) ?? {}
}

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  return children
}
