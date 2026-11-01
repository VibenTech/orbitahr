import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('terms')) ?? {}
}

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children
}
