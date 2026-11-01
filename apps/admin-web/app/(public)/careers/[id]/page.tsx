import { notFound } from 'next/navigation'
import { getPublishedCmsPage } from '@/lib/cms-public'
import JobDetailClient from './job-detail-client'

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, page] = await Promise.all([params, getPublishedCmsPage('careers')])
  if (!page) notFound()
  return <JobDetailClient id={id} page={page} />
}
