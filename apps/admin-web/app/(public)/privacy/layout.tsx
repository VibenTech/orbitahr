import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('privacy')) ?? {}
}

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children
}
