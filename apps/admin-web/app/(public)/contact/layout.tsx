import type { Metadata } from 'next'
import { getPublishedCmsMetadata } from '@/lib/cms-public'

export async function generateMetadata(): Promise<Metadata> {
  return (await getPublishedCmsMetadata('contact')) ?? {}
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
