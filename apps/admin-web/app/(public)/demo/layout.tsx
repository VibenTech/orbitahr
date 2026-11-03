import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('demo')) ?? {}
}

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children
}
