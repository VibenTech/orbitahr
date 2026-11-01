import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('careers')) ?? {}
}

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return children
}
