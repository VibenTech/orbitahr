import { notFound } from 'next/navigation'
import { getPublishedCmsPage } from '@/lib/cms-public'
import DemoClient from '@/components/original-pages/demo'

export default async function DemoPage() {
  const page = await getPublishedCmsPage('demo')
  if (!page) notFound()
  return <DemoClient page={page} />
}
