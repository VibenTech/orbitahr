import { notFound } from 'next/navigation'
import { getPublishedCmsPage } from '@/lib/cms-public'
import ContactClient from '@/components/original-pages/contact'

export default async function ContactPage() {
  const page = await getPublishedCmsPage('contact')
  if (!page) notFound()
  return <ContactClient page={page} />
}
