import type { CmsContent } from './api';
import type { PublishedCmsPage } from './cms-public';
import type { FeatureDetails } from './features-data';
import { FEATURES_DATA } from './features-data';
import originalCopy from './cms-original-copy.json';

type CopyField = { text: string; path?: string; kind?: 'url' };
const copyByTemplate = originalCopy as Record<string, Record<string, CopyField>>;
export const ORIGINAL_COPY_SECTION = 'original-layout-copy';
export const originalTemplate = (route: string) => route.startsWith('/products/') ? 'product-detail' : route.slice(1);
function definitions(route: string): Record<string, CopyField> {
  const template = originalTemplate(route);
  const fields: Record<string, CopyField> = { ...copyByTemplate[template], ...(template === "pricing" ? copyByTemplate.calculator : {}) };
  if (['integrations', 'blog', 'changelog', 'security', 'press', 'cookies', 'gdpr'].includes(template)) {
    fields['shared-updatedPrefix'] = {text: 'Last updated:'};
    fields['shared-actionHeading'] = {text: 'Need more information?'};
    fields['shared-actionDescription'] = {text: 'Our team can help with questions about OrbitaHR and your organization’s needs.'};
  }
  const feature = template === 'product-detail' ? FEATURES_DATA[route.split('/').at(-1)!] : null;
  if (feature) for (const [key, value] of Object.entries({ title: feature.title, category: feature.category, roiValue: feature.roi.value, roiLabel: feature.roi.label })) fields[`feature-${key}`] = { text: value };
  return fields;
}
function readPath(content: CmsContent, path: string): string | undefined {
  let value: unknown = content;
  for (const key of path.split('.')) {
    if (!value || typeof value !== 'object') return undefined;
    value = key.startsWith('@') && Array.isArray(value) ? value.find(item => item.id === key.slice(1)) : (value as Record<string, unknown>)[key];
  }
  return typeof value === 'string' ? value : undefined;
}
/** Add editable defaults without writing, publishing, or replacing stored content. */
export function withOriginalLayoutCopy(content: CmsContent, route: string): CmsContent {
  if (route === '/') {
    const labels = content.sections.filter(section => section.id === 'home-ui-copy' || section.id.startsWith('home-ui-copy-'));
    const items = labels.flatMap(section => section.items ?? []);
    if (labels.length && (items.length > 60 || labels.length > 1)) {
      const groups = [];
      for (let offset = 0; offset < items.length; offset += 60) groups.push({
        ...labels[0]!, id: offset ? `home-ui-copy-${offset / 60 + 1}` : 'home-ui-copy',
        items: items.slice(offset, offset + 60),
      });
      content = { ...content, sections: [...content.sections.filter(section => !labels.includes(section)), ...groups] };
    }
  }
  const fields = definitions(route);
  if (!Object.keys(fields).length) return content;
  const isCopy = (section: CmsContent['sections'][number]) => section.id === ORIGINAL_COPY_SECTION || section.id.startsWith(ORIGINAL_COPY_SECTION + '-');
  const stored = content.sections.filter(isCopy);
  const items = stored.flatMap(section => section.items ?? []);
  const existing = new Set(items.map(item => item.id));
  items.push(...Object.entries(fields).filter(([id, field]) => (!field.path || readPath(content, field.path) === undefined) && !existing.has(id)).map(([id, field]) => ({ id, title: field.text.trim().slice(0, 90), body: field.text })));
  const sections: CmsContent['sections'] = [];
  // Respect the API's 60-item block limit without changing the public layout.
  for (let offset = 0; offset < items.length; offset += 60) {
    const index = offset / 60;
    sections.push(Object.assign({
      id: index ? `${ORIGINAL_COPY_SECTION}-${index + 1}` : ORIGINAL_COPY_SECTION,
      kind: 'form-copy', layout: 'standard', eyebrow: '', imageUrl: '', imageAlt: '', ctaLabel: '', ctaHref: '',
      title: index ? `Original website content (${index + 1})` : 'Original website content',
      body: 'Edit copy in the original website layout. Design and interactions stay fixed.',
    }, stored[index], { items: items.slice(offset, offset + 60) }));
  }
  return { ...content, sections: [...content.sections.filter(section => !isCopy(section)), ...sections] };
}
export function originalText(page: PublishedCmsPage, template: string, key: string): string {
  const field = copyByTemplate[template]?.[key] ?? definitions(page.route)[key];
  const stored = page.content.sections.filter(s => s.id.startsWith(ORIGINAL_COPY_SECTION)).flatMap(s => s.items ?? []).find(item => item.id === key);
  // Bootstrap values belong to the import/editor only. Public readers use the snapshot.
  const value = stored?.body ?? (field?.path ? readPath(page.content, field.path) : undefined) ?? '';
  if (field?.kind === 'url' && !safeContentUrl(value)) return '';
  return value;
}
/** Keep product illustrations and structure while reading the matching CMS snapshot. */
export function originalFeature(page: PublishedCmsPage, feature: FeatureDetails | undefined): FeatureDetails | undefined {
  if (!feature) return undefined;
  const fields = page.content.sections.filter(s => s.id.startsWith(ORIGINAL_COPY_SECTION)).flatMap(s => s.items ?? []);
  const value = (key: string) => fields.find(i => i.id === `feature-${key}`)?.body ?? '';
  const stats = page.content.sections.find(s => s.id === 'feature-stats');
  return {
    ...feature, title: value('title'), category: value('category'),
    headline: page.content.hero.heading, description: page.content.hero.description,
    roi: { ...feature.roi, value: value('roiValue'), label: value('roiLabel') },
    highlights: feature.highlights.map((highlight, index) => {
      const section = page.content.sections.find(s => s.id === `highlight-${index + 1}`);
      return { ...highlight, name: section?.title ?? '', desc: section?.body ?? '' };
    }),
    stats: stats?.items?.map(item => ({label: item.title, value: item.body})) ?? [],
  };
}

/** Copy fields can supply destinations, never executable URLs. */
export function safeContentUrl(value: string): boolean {
  if (!value) return true;
  if (/[\\\u0000-\u0020\u007f]/.test(value)) return false;
  if (value.startsWith('#')) return true;
  if (value.startsWith('/')) return !value.startsWith('//');
  try { return ['https:', 'mailto:', 'tel:'].includes(new URL(value).protocol); } catch { return false; }
}

/** Inspect persisted data without applying bootstrap defaults. Empty editor text is a valid value. */
export function missingOriginalContentFields(content: CmsContent, route: string): string[] {
  const stored = new Set(content.sections.filter(section => section.id.startsWith(ORIGINAL_COPY_SECTION)).flatMap(section => section.items ?? []).map(item => item.id));
  return Object.entries(definitions(route)).filter(([key, field]) => field.path
    ? readPath(content, field.path) === undefined && !stored.has(key)
    : !stored.has(key)).map(([key]) => key);
}


/** Fixed templates expose only hero properties consumed by their renderer. */
export function originalHeroFieldIsEditable(route: string, key: string): boolean {
  if (route === '/') return ['heading','description','eyebrow','primaryCtaLabel','primaryCtaHref','secondaryCtaLabel','secondaryCtaHref'].includes(key);
  if (route.startsWith('/products/')) return ['heading','description'].includes(key);
  return Object.values(definitions(route)).some(field => field.path === `hero.${key}`);
}
