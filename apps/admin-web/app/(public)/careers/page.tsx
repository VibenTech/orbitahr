import { notFound } from 'next/navigation'
import { getPublishedCmsPage } from '@/lib/cms-public'
import CareersClient from './careers-client'

export default async function CareersPage() {
  const page = await getPublishedCmsPage('careers')
  if (!page) notFound()
  return <CareersClient page={page} />
}
