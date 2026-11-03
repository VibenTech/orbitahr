import { notFound } from 'next/navigation';
import { CmsPublicPage } from '@/components/cms-public-page';
import { getPublishedCmsPage } from '@/lib/cms-public';

export default async function TermsPage() {
  const cms = await getPublishedCmsPage('terms');
  if (!cms?.content.hero.heading) notFound();
  return <CmsPublicPage page={cms} />;
}
