import { notFound } from 'next/navigation';
import { CmsPublicPage } from '@/components/cms-public-page';
import { getPublishedCmsPage } from '@/lib/cms-public';

export default async function PrivacyPage() {
  const cms = await getPublishedCmsPage('privacy');
  if (!cms?.content.hero.heading) notFound();
  return <CmsPublicPage page={cms} />;
}
