'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type CmsContent, type CmsPage, type CmsSeo, type CmsPricingPlan } from '@/lib/api';
import { getWebsiteCmsSeed } from '@/lib/cms-seed';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
import { CmsMediaPicker } from '@/components/cms-media-picker';
import { CmsConfirmDialog } from '@/components/cms-confirm-dialog';
import { ArrowDown, ArrowUp, Eye, Globe2, ImagePlus, Monitor, Plus, Save, Send, Smartphone, Tablet, Trash2 } from 'lucide-react';

const blankContent = (): CmsContent => ({ hero: { heading: '', description: '' }, sections: [] });
const blankSeo = (title = ''): CmsSeo => ({ title, description: '', canonicalUrl: '', noIndex: false, noFollow: false, openGraphTitle: '', openGraphDescription: '', openGraphImageUrl: '', openGraphImageAlt: '', twitterTitle: '', twitterDescription: '', twitterImageUrl: '', twitterCard: 'summary_large_image' });
const newSection = (kind: 'content' | 'feature-grid' | 'stats' | 'faq' | 'bullet-list' | 'form-copy' = 'content') => ({ id: crypto.randomUUID(), kind, layout: 'standard' as const, eyebrow: '', title: '', body: '', imageUrl: '', imageAlt: '', ctaLabel: '', ctaHref: '', items: [] });
const blockOptions = [
  { kind: 'content', label: 'Text & call to action', description: 'Editorial copy with an optional button' },
  { kind: 'feature-grid', label: 'Feature cards', description: 'A grid of linked or illustrated cards' },
  { kind: 'stats', label: 'Statistics', description: 'Highlight metrics and key numbers' },
  { kind: 'faq', label: 'Questions & answers', description: 'Build an expandable FAQ group' },
  { kind: 'bullet-list', label: 'Bullet list', description: 'A concise list of supporting details' },
  { kind: 'form-copy', label: 'Form labels & messages', description: 'Editable form labels, helper text, and submission states' },
] as const;
const homeVisualSectionIds = new Set(['audiences', 'workflow', 'integrations', 'testimonials', 'faq', 'closing-cta', 'home-ui-copy']);
function pageDraftIsDirty(page: CmsPage, title: string, content: CmsContent, seo: CmsSeo) {
  const storedContent = { ...blankContent(), ...page.draftContent, hero: { ...blankContent().hero, ...page.draftContent.hero } };
  delete (storedContent as CmsContent & { theme?: unknown }).theme;
  delete storedContent.navigation;
  delete storedContent.footer;
  const storedSeo = { ...blankSeo(page.title), ...page.draftSeo, noFollow: page.draftSeo.noFollow ?? false };
  return title !== page.title || JSON.stringify(content) !== JSON.stringify(storedContent) || JSON.stringify(seo) !== JSON.stringify(storedSeo);
}

const basePageGroups = [
  { id: 'home', label: 'Home', matches: (page: CmsPage) => page.route === '/' },
  { id: 'platform', label: 'Platform', matches: (page: CmsPage) => ['/products', '/platform'].includes(page.route) || ['/products/', '/platform/'].some((prefix) => page.route.startsWith(prefix)) },
  { id: 'services', label: 'Solutions & Services', matches: (page: CmsPage) => ['/use-cases', '/solutions', '/services'].includes(page.route) || ['/use-cases/', '/solutions/', '/services/'].some((prefix) => page.route.startsWith(prefix)) || page.template === 'service' || page.template === 'solution' },
  { id: 'pricing', label: 'Pricing', matches: (page: CmsPage) => page.route === '/pricing' },
  { id: 'resources', label: 'Resources', matches: (page: CmsPage) => ['/blog', '/changelog', '/integrations', '/resources'].includes(page.route) || ['/blog/', '/resources/'].some((prefix) => page.route.startsWith(prefix)) },
  { id: 'company', label: 'Company', matches: (page: CmsPage) => ['/about', '/contact', '/demo', '/press'].includes(page.route) || page.route.startsWith('/company/') },
  { id: 'trust', label: 'Trust & Legal', matches: (page: CmsPage) => ['/security', '/privacy', '/terms', '/cookies', '/gdpr', '/legal'].includes(page.route) || page.route.startsWith('/legal/') },
];
const pageGroups = [...basePageGroups, { id: 'custom', label: 'Custom pages', matches: (page: CmsPage) => page.template === 'custom-page' || !basePageGroups.some((group) => group.matches(page)) }];
type CmsConfirmation = { kind: 'switch-page'; slug: string } | { kind: 'restore-revision'; version: number };

export default function WebsiteCmsPage() {
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [pageQuery, setPageQuery] = useState('');
  const [pagesLoaded, setPagesLoaded] = useState(false);
  const [activeSlug, setActiveSlug] = useState('home');
  const [activeEditorTab, setActiveEditorTab] = useState<'content' | 'hero' | 'layout' | 'seo' | 'history'>('content');
  const [page, setPage] = useState<CmsPage | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<CmsContent>(blankContent());
  const [seo, setSeo] = useState<CmsSeo>(blankSeo());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showCreatePage, setShowCreatePage] = useState(false);
  const [showBlockInserter, setShowBlockInserter] = useState(false);
  const [blockInserterPosition, setBlockInserterPosition] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const blockInserterButtonRef = useRef<HTMLButtonElement>(null);
  const blockInserterMenuRef = useRef<HTMLDivElement>(null);
  const [confirmation, setConfirmation] = useState<CmsConfirmation | null>(null);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageRoute, setNewPageRoute] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewToken, setPreviewToken] = useState('');
  const [mediaPickerTarget, setMediaPickerTarget] = useState<{ sectionIndex: number; itemIndex?: number } | 'og' | 'twitter' | 'hero' | null>(null);

  const loadPages = useCallback(async () => {
    const data = (await api.getCmsPages()).filter((item) => item.route !== '/careers' && !item.route.startsWith('/careers/'));
    setPages(data);
    setPagesLoaded(true);
    if (!data.some((item) => item.slug === activeSlug) && data[0]) setActiveSlug(data[0].slug);
  }, [activeSlug]);

  const loadPage = useCallback(async (slug: string) => {
    const data = await api.getCmsPage(slug);
    setActiveEditorTab('content');
    setPage(data);
    const seed = getWebsiteCmsSeed(data);
    const needsStarterImport = data.draftVersion === 1 && (!data.draftContent.hero?.heading || (data.slug === 'pricing' && !data.draftContent.pricing));
    if (needsStarterImport && seed) {
      setTitle(seed.title);
      const pageContent = structuredClone(seed.content);
      delete pageContent.navigation; delete pageContent.footer; delete (pageContent as CmsContent & { theme?: unknown }).theme;
      setContent(pageContent);
      setSeo(seed.seo);
    } else {
      setTitle(data.title);
      const pageContent = { ...blankContent(), ...(data.draftContent as CmsContent), hero: { ...blankContent().hero, ...data.draftContent?.hero } };
      delete pageContent.navigation; delete pageContent.footer; delete (pageContent as CmsContent & { theme?: unknown }).theme;
      setContent(pageContent);
      setSeo({ ...blankSeo(data.title), ...data.draftSeo, noFollow: data.draftSeo.noFollow ?? false });
    }
    setMessage(needsStarterImport ? 'Current page copy is prefilled. Save the draft to store this imported starting point.' : '');
    setError('');
  }, []);

  useEffect(() => { void loadPages().catch((e: Error) => setError(e.message)); }, [loadPages]);
  useEffect(() => { if (pagesLoaded) void loadPage(activeSlug).catch((e: Error) => setError(e.message)); }, [activeSlug, pagesLoaded, loadPage]);
  const visiblePages = pages.filter((item) => `${item.title} ${item.route} ${item.template}`.toLowerCase().includes(pageQuery.trim().toLowerCase()));
  const groupedPages = pageGroups.map((group) => ({ ...group, pages: visiblePages.filter(group.matches) })).filter((group) => group.pages.length > 0);
  const hasUnsavedChanges = Boolean(page && pageDraftIsDirty(page, title, content, seo));

  function changeSection(index: number, key: keyof CmsContent['sections'][number], value: string | CmsContent['sections'][number]['layout']) {
    setContent((current) => ({ ...current, sections: current.sections.map((section, i) => i === index ? { ...section, [key]: value } : section) }));
  }

  function changePlan(index: number, key: keyof CmsPricingPlan, value: string | boolean | number | null | string[]) {
    setContent((current) => ({
      ...current,
      pricing: current.pricing && { ...current.pricing, plans: current.pricing.plans.map((plan, i) => i === index ? { ...plan, [key]: value } as CmsPricingPlan : plan) },
    }));
  }

  function mutatePricing(update: (pricing: NonNullable<CmsContent['pricing']>) => void) {
    setContent((current) => {
      if (!current.pricing) return current;
      const pricing = structuredClone(current.pricing);
      update(pricing);
      return { ...current, pricing };
    });
  }

  function changeComparisonValue(groupIndex: number, featureIndex: number, planId: string, raw: string) {
    const value: boolean | string = raw === 'true' ? true : raw === 'false' ? false : raw;
    mutatePricing((pricing) => {
      const feature = pricing.comparisonGroups?.[groupIndex]?.features[featureIndex];
      if (feature) feature.values[planId] = value;
    });
  }


  function moveSection(index: number, delta: -1 | 1) {
    setContent((current) => {
      const sections = [...current.sections];
      const target = index + delta;
      if (target < 0 || target >= sections.length) return current;
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...current, sections };
    });
  }

  function addSectionBlock(kind: typeof blockOptions[number]['kind']) {
    setContent((current) => ({ ...current, sections: [...current.sections, newSection(kind)] }));
    setShowBlockInserter(false);
  }

  function toggleBlockInserter(button: HTMLButtonElement) {
    if (showBlockInserter) {
      setShowBlockInserter(false);
      return;
    }
    const rect = button.getBoundingClientRect();
    const menuWidth = Math.min(320, window.innerWidth - 32);
    const maxHeight = Math.min(460, window.innerHeight - 32);
    const left = Math.min(Math.max(16, rect.left), window.innerWidth - menuWidth - 16);
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const opensBelow = below >= Math.min(360, maxHeight) || below >= above;
    const availableHeight = Math.max(160, Math.min(maxHeight, opensBelow ? below : above));
    const top = opensBelow ? rect.bottom + 8 : Math.max(16, rect.top - availableHeight - 8);
    setBlockInserterPosition({ top, left, maxHeight: availableHeight });
    setShowBlockInserter(true);
  }

  useEffect(() => {
    if (!showBlockInserter) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (blockInserterButtonRef.current?.contains(target) || blockInserterMenuRef.current?.contains(target)) return;
      setShowBlockInserter(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowBlockInserter(false);
    };
    const closeOnScroll = () => setShowBlockInserter(false);
    document.addEventListener('pointerdown', closeOnOutsidePress);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [showBlockInserter]);

  async function saveDraft() {
    if (!page || busy) return;
    setBusy(true); setMessage(''); setError('');
    try {
      await api.saveCmsPageDraft(page.slug, { expectedVersion: page.draftVersion, title, content, seo });
      const saved = await api.getCmsPage(page.slug);
      setPage(saved);
      setPages((current) => current.map((item) => item.slug === saved.slug ? { ...item, title: saved.title, status: saved.status, draftVersion: saved.draftVersion, updatedAt: saved.updatedAt } : item));
      setMessage('Draft saved. It is not live until published.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this draft.'); }
    finally { setBusy(false); }
  }

  async function restoreRevision(version: number) {
    if (!page || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const restored = await api.restoreCmsPageRevision(page.slug, version, page.draftVersion);
      setPage(restored); setTitle(restored.title);
      const pageContent = { ...blankContent(), ...restored.draftContent, hero: { ...blankContent().hero, ...restored.draftContent.hero } };
      delete pageContent.navigation; delete pageContent.footer; delete (pageContent as CmsContent & { theme?: unknown }).theme;
      setContent(pageContent);
      setSeo({ ...blankSeo(restored.title), ...restored.draftSeo, noFollow: restored.draftSeo.noFollow ?? false });
      setPages((current) => current.map((item) => item.slug === restored.slug ? { ...item, title: restored.title, draftVersion: restored.draftVersion, updatedAt: restored.updatedAt } : item));
      setMessage(`Revision ${version} restored as draft ${restored.draftVersion}.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not restore this revision'); }
    finally { setBusy(false); }
  }

  async function openPreview() {
    if (!page || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const preview = await api.createCmsPagePreview(page.slug, { title, content, seo });
      const cookieResponse = await fetch('/api/cms-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: preview.token }) });
      if (!cookieResponse.ok) throw new Error('Could not open the private preview');
      setPreviewToken(preview.token);
      setPreviewOpen(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not prepare preview'); }
    finally { setBusy(false); }
  }

  function closePreview() {
    void fetch('/api/cms-preview', { method: 'DELETE' });
    setPreviewOpen(false); setPreviewToken('');
  }

  function selectMedia(asset: { url: string; altText: string }) {
    const target = mediaPickerTarget;
    if (target === 'og') {
      setSeo((current) => ({ ...current, openGraphImageUrl: asset.url, openGraphImageAlt: asset.altText }));
    } else if (target === 'twitter') {
      setSeo((current) => ({ ...current, twitterImageUrl: asset.url }));
    } else if (target === 'hero') {
      setContent((current) => ({ ...current, hero: { ...current.hero, imageUrl: asset.url, imageAlt: asset.altText } }));
    } else if (target) {
      setContent((current) => ({ ...current, sections: current.sections.map((section, index) => index !== target.sectionIndex ? section : target.itemIndex === undefined
        ? { ...section, imageUrl: asset.url, imageAlt: asset.altText }
        : { ...section, items: (section.items ?? []).map((item, itemIndex) => itemIndex === target.itemIndex ? { ...item, imageUrl: asset.url, imageAlt: asset.altText } : item) }) }));
    }
    setMediaPickerTarget(null);
  }

  async function publish() {
    if (!page || busy) return;
    if (!content.hero.heading.trim()) {
      setError('Add a hero heading before publishing this page.');
      setMessage('');
      return;
    }
    setBusy(true); setMessage(''); setError('');
    try {
      let current = page;
      if (pageDraftIsDirty(page, title, content, seo)) {
        current = await api.saveCmsPageDraft(page.slug, { expectedVersion: page.draftVersion, title, content, seo });
      }
      const published = await api.publishCmsPage(current.slug);
      setPage(await api.getCmsPage(published.slug));
      await loadPages();
      setMessage(`Published ${published.route}.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not publish this page.'); }
    finally { setBusy(false); }
  }

  async function createPage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const created = await api.createCmsPage({ title: newPageTitle, route: newPageRoute });
      setNewPageTitle(''); setNewPageRoute(''); setShowCreatePage(false);
      await loadPages();
      setActiveSlug(created.slug);
      setMessage(`Created draft page at ${created.route}. Add content, preview it, then publish.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create this page.'); }
    finally { setBusy(false); }
  }

  async function importCurrentWebsiteContent() {
    if (busy) return;
    const candidates = pages.filter((item) => item.draftVersion === 1 && item.publishedVersion === null && item.status !== 'ARCHIVED' && getWebsiteCmsSeed(item));
    if (!candidates.length) {
      setMessage('All available static page content has already been imported.');
      return;
    }
    setBusy(true); setError(''); setMessage('Importing current website copy into page drafts…');
    let imported = 0;
    const failures: string[] = [];
    try {
      for (let offset = 0; offset < candidates.length; offset += 5) {
        const batch = candidates.slice(offset, offset + 5);
        const results = await Promise.allSettled(batch.map((item) => {
          const seed = getWebsiteCmsSeed(item)!;
          return api.saveCmsPageDraft(item.slug, { expectedVersion: item.draftVersion, title: seed.title, content: seed.content, seo: seed.seo });
        }));
        results.forEach((result, index) => result.status === 'fulfilled' ? imported++ : failures.push(batch[index]!.route));
        setMessage(`Imported ${imported} of ${candidates.length} pages…`);
      }
      await loadPages();
      await loadPage(activeSlug);
      setMessage(failures.length ? `Imported ${imported} pages. Could not import: ${failures.join(', ')}.` : `Imported current website content into ${imported} page drafts. Review each page before publishing.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not import website content.'); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <div className="admin-page-header">
        <div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Build pages, edit site content, preview drafts, and publish reviewed changes.</p></div>
        <button type="button" className="admin-btn admin-btn-ghost" disabled={busy || !pagesLoaded} onClick={() => void importCurrentWebsiteContent()}><Globe2 size={15} /> Import current site copy</button>
      </div>
      <CmsWorkspaceNav />

      <div className="cms-workspace">
        <aside className="admin-card cms-page-list" aria-label="Website pages">
          <div className="admin-card-header cms-page-list-header"><span className="admin-card-title">Pages</span><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setShowCreatePage((value) => !value)}><Plus size={14} /> New page</button></div>
          {showCreatePage && <form className="cms-create-page" onSubmit={(event) => void createPage(event)}>
            <div className="cms-field"><label htmlFor="cms-new-title">Page title</label><input id="cms-new-title" className="admin-input" required maxLength={160} value={newPageTitle} onChange={(event) => setNewPageTitle(event.target.value)} /></div>
            <div className="cms-field"><label htmlFor="cms-new-route">URL path</label><input id="cms-new-route" className="admin-input" required placeholder="/company/our-story" pattern="/[a-z0-9-]+(/[a-z0-9-]+)*" value={newPageRoute} onChange={(event) => setNewPageRoute(event.target.value)} /></div>
            <p className="cms-field-help">New pages use the flexible page builder. Existing product, blog, and admin routes are reserved.</p>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>Create draft page</button>
          </form>}
          <div className="cms-page-search"><input aria-label="Search website pages" className="admin-input" placeholder="Search pages and routes" value={pageQuery} onChange={(event) => setPageQuery(event.target.value)} /><span>{visiblePages.length} pages</span></div>
          <nav className="cms-page-nav">
            {groupedPages.map((group) => <details className="cms-page-group" key={group.id} open>
              <summary><span>{group.label}</span><small>{group.pages.length}</small></summary>
              <div className="cms-page-group-items">{group.pages.map((item) => <button key={item.slug} type="button" disabled={busy} onClick={() => {
                if (item.slug === activeSlug) return;
                const dirty = page && pageDraftIsDirty(page, title, content, seo);
                if (dirty) { setConfirmation({ kind: 'switch-page', slug: item.slug }); return; }
                setActiveSlug(item.slug);
              }} className={`cms-page-choice${activeSlug === item.slug ? ' active' : ''}`}>
                <span><strong>{item.title}</strong><small>{item.route}</small></span><span className={`cms-status ${item.status.toLowerCase()}`}>{item.status === 'ARCHIVED' ? 'Archived' : item.publishedVersion === item.draftVersion ? 'Live' : item.publishedVersion ? 'Unpublished edits' : 'Draft'}</span>
              </button>)}</div>
            </details>)}
            {visiblePages.length === 0 && <p className="cms-empty">No matching pages.</p>}
          </nav>
        </aside>

        {page && <main className="admin-card cms-editor">
          <div className="admin-card-header cms-editor-header">
            <div className="cms-editor-title-block"><span className="admin-card-title">{page.title}</span><span className="cms-editor-route"><span className={`cms-status ${page.status.toLowerCase()}`}>{page.publishedVersion === page.draftVersion ? 'Live' : page.publishedVersion ? 'Changes pending' : 'Draft'}</span><span>{page.route}</span><span>·</span><span>{page.template.replaceAll('-', ' ')}</span><span>·</span><span>Draft v{page.draftVersion}{page.publishedVersion ? ` · Live v${page.publishedVersion}` : ' · Not published yet'}</span></span></div>
            <div className="cms-actions"><span className={`cms-save-indicator${hasUnsavedChanges ? ' unsaved' : ''}`} role="status"><i />{hasUnsavedChanges ? 'Unsaved changes' : 'Saved'}</span><button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => void openPreview()}><Eye size={15} /> Preview</button><button className="admin-btn admin-btn-ghost" type="button" disabled={busy || !hasUnsavedChanges} onClick={() => void saveDraft()}><Save size={15} /> Save draft</button><button className="admin-btn admin-btn-primary" type="button" disabled={busy} onClick={() => void publish()}><Send size={15} /> {busy ? 'Saving…' : page.publishedVersion ? 'Update live page' : 'Publish'}</button></div>
          </div>
          <div className="admin-card-body cms-form">
            {message && <div className="cms-notice success" role="status">{message}</div>}{error && <div className="cms-notice error" role="alert">{error}</div>}
            <div className="cms-editor-tabs" role="group" aria-label="Page editing panels">
              {([
                { id: 'content', label: 'Content' },
                { id: 'hero', label: 'Hero & design' },
                { id: 'layout', label: 'Page layout' },
                { id: 'seo', label: 'SEO & social' },
                { id: 'history', label: 'Revisions' },
              ] as const).map((tab) => <button key={tab.id} type="button" aria-pressed={activeEditorTab === tab.id} className={`cms-editor-tab${activeEditorTab === tab.id ? ' active' : ''}`} onClick={() => setActiveEditorTab(tab.id)}>{tab.label}</button>)}
            </div>
            <section className="cms-form-section cms-panel-content" hidden={activeEditorTab !== 'content'}><div className="cms-panel-heading"><div><span className="cms-panel-kicker">PAGE BUILDER</span><h2>Page content</h2><p>Edit this page’s title and structured content.</p></div></div><div className="cms-field"><label htmlFor="cms-title">Page title</label><input id="cms-title" className="admin-input" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} /></div>
            </section>
            <section className="cms-form-section cms-panel-content" hidden={activeEditorTab !== 'hero'}><div className="cms-panel-heading"><div><span className="cms-panel-kicker">HERO SECTION</span><h2>Hero content and design</h2><p>Edit the first section visitors see, including layout, appearance, image, and buttons.</p></div></div>
              <div className="cms-field"><label htmlFor="cms-hero-eyebrow">Eyebrow</label><input id="cms-hero-eyebrow" className="admin-input" value={content.hero.eyebrow ?? ''} placeholder="One workspace for every part of HR" onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, eyebrow: e.target.value } }))} /></div>
              <div className="cms-field"><label htmlFor="cms-hero-heading">Hero heading</label><textarea id="cms-hero-heading" className="admin-input cms-textarea" value={content.hero.heading} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, heading: e.target.value } }))} /></div>
              <div className="cms-field"><label htmlFor="cms-hero-description">Hero description</label><textarea id="cms-hero-description" className="admin-input cms-textarea" value={content.hero.description} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, description: e.target.value } }))} /></div>
              <fieldset className="cms-content-section"><legend>Hero layout and style</legend><div className="cms-grid-2">
                <div className="cms-field"><label>Layout</label><select className="admin-input" value={content.hero.layout ?? 'centered'} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, layout: e.target.value as NonNullable<CmsContent['hero']['layout']> } }))}><option value="centered">Centered</option><option value="split">Text with image</option></select></div>
                <div className="cms-field"><label>Text alignment</label><select className="admin-input" value={content.hero.alignment ?? 'center'} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, alignment: e.target.value as NonNullable<CmsContent['hero']['alignment']> } }))}><option value="center">Centered</option><option value="left">Left aligned</option></select></div>
                <div className="cms-field"><label>Color style</label><select className="admin-input" value={content.hero.tone ?? 'default'} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, tone: e.target.value as NonNullable<CmsContent['hero']['tone']> } }))}><option value="default">Default</option><option value="soft">Soft brand background</option><option value="brand">Primary brand background</option></select></div>
                <div className="cms-field"><label>Hero height</label><select className="admin-input" value={content.hero.size ?? 'standard'} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, size: e.target.value as NonNullable<CmsContent['hero']['size']> } }))}><option value="compact">Compact</option><option value="standard">Standard</option><option value="large">Large</option></select></div>
              </div></fieldset>
              <div className="cms-field"><label>Hero image</label><div className="cms-image-picker-field"><input className="admin-input" value={content.hero.imageUrl ?? ''} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, imageUrl: e.target.value } }))} /><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setMediaPickerTarget('hero')}><ImagePlus size={14} /> Media</button></div></div>
              <div className="cms-field"><label>Hero image alt text</label><input className="admin-input" value={content.hero.imageAlt ?? ''} onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, imageAlt: e.target.value } }))} /></div>
              <fieldset className="cms-content-section"><legend>Hero buttons</legend><div className="cms-grid-2"><div className="cms-field"><label>Primary button label</label><input className="admin-input" value={content.hero.primaryCtaLabel ?? ''} placeholder="Book a demo" onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, primaryCtaLabel: e.target.value } }))} /></div><div className="cms-field"><label>Primary button destination</label><input className="admin-input" value={content.hero.primaryCtaHref ?? ''} placeholder="/demo" onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, primaryCtaHref: e.target.value } }))} /></div><div className="cms-field"><label>Secondary button label</label><input className="admin-input" value={content.hero.secondaryCtaLabel ?? ''} placeholder="Explore the platform" onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, secondaryCtaLabel: e.target.value } }))} /></div><div className="cms-field"><label>Secondary button destination</label><input className="admin-input" value={content.hero.secondaryCtaHref ?? ''} placeholder="#platform" onChange={(e) => setContent((v) => ({ ...v, hero: { ...v.hero, secondaryCtaHref: e.target.value } }))} /></div></div></fieldset>
            </section>
            {page.slug === 'pricing' && content.pricing && <section className="cms-form-section" hidden={activeEditorTab !== 'content'}>
              <div className="cms-section-heading"><div><h2>Pricing plans</h2><p className="cms-field-help">Published plans power the pricing cards and team cost calculator.</p></div><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setContent((current) => ({ ...current, pricing: current.pricing && { ...current.pricing, plans: [...current.pricing.plans, { id: `plan-${crypto.randomUUID()}`, name: 'New plan', tag: '', monthlyPrice: null, annualMonthlyPrice: null, currency: 'USD', billingBasis: 'PER_EMPLOYEE', maxSeats: null, features: [], cta: 'Contact Sales', href: '/contact', featured: false }] } }))}><Plus size={15} /> Add plan</button></div>
              {content.pricing.plans.map((plan, index) => <fieldset className="cms-content-section" key={plan.id}><legend>{plan.name || `Plan ${index + 1}`}</legend>
                <div className="cms-section-tools"><button type="button" aria-label={`Remove ${plan.name || 'plan'}`} disabled={content.pricing!.plans.length <= 1} onClick={() => mutatePricing((pricing) => { pricing.plans = pricing.plans.filter((_, i) => i !== index); for (const group of pricing.comparisonGroups ?? []) for (const feature of group.features) delete feature.values[plan.id]; })}><Trash2 size={15} /></button></div>
                <div className="cms-field"><label>Plan name</label><input className="admin-input" value={plan.name} onChange={(e) => changePlan(index, 'name', e.target.value)} /></div>
                <div className="cms-field"><label>Audience label</label><input className="admin-input" value={plan.tag} onChange={(e) => changePlan(index, 'tag', e.target.value)} /></div>
                <div className="cms-grid-2"><div className="cms-field"><label>Monthly price</label><input className="admin-input" type="number" min="0" step="0.01" value={plan.monthlyPrice ?? ''} onChange={(e) => changePlan(index, 'monthlyPrice', e.target.value === '' ? null : Number(e.target.value))} /></div><div className="cms-field"><label>Annual price per month</label><input className="admin-input" type="number" min="0" step="0.01" value={plan.annualMonthlyPrice ?? ''} onChange={(e) => changePlan(index, 'annualMonthlyPrice', e.target.value === '' ? null : Number(e.target.value))} /></div></div>
                <div className="cms-grid-2"><div className="cms-field"><label>Currency</label><input className="admin-input" maxLength={3} value={plan.currency} onChange={(e) => changePlan(index, 'currency', e.target.value.toUpperCase())} /></div><div className="cms-field"><label>Billing basis</label><select className="admin-input" value={plan.billingBasis} onChange={(e) => changePlan(index, 'billingBasis', e.target.value as CmsPricingPlan['billingBasis'])}><option value="PER_EMPLOYEE">Per employee</option><option value="FLAT_FEE">Flat fee</option></select></div></div>
                <div className="cms-field"><label>Maximum seats (leave blank for unlimited)</label><input className="admin-input" type="number" min="1" step="1" value={plan.maxSeats ?? ''} onChange={(e) => changePlan(index, 'maxSeats', e.target.value === '' ? null : Number(e.target.value))} /></div>
                <div className="cms-field"><label>Plan features (one per line)</label><textarea className="admin-input cms-textarea" value={plan.features.join('\n')} onChange={(e) => changePlan(index, 'features', e.target.value.split('\n'))} /></div>
                <div className="cms-grid-2"><div className="cms-field"><label>Button label</label><input className="admin-input" value={plan.cta} onChange={(e) => changePlan(index, 'cta', e.target.value)} /></div><div className="cms-field"><label>Button destination</label><input className="admin-input" value={plan.href} onChange={(e) => changePlan(index, 'href', e.target.value)} /></div></div>
                <label className="cms-checkbox"><input type="checkbox" checked={plan.featured} onChange={(e) => changePlan(index, 'featured', e.target.checked)} /> Feature this plan</label>
              </fieldset>)}
              <div className="cms-section-heading"><div><h3 className="cms-subheading">Plan comparison</h3><p className="cms-field-help">Edit the feature matrix shown below the pricing cards.</p></div><button type="button" className="admin-btn admin-btn-ghost" onClick={() => mutatePricing((pricing) => { pricing.comparisonGroups ??= []; pricing.comparisonGroups.push({ id: `category-${crypto.randomUUID()}`, category: 'New category', features: [] }); })}><Plus size={14} /> Add category</button></div>
              {(content.pricing.comparisonGroups ?? []).map((group, groupIndex) => <fieldset className="cms-content-section" key={group.id}><legend>{group.category || `Category ${groupIndex + 1}`}</legend>
                <div className="cms-grid-2"><div className="cms-field"><label>Category heading</label><input className="admin-input" value={group.category} onChange={(e) => mutatePricing((pricing) => { pricing.comparisonGroups![groupIndex]!.category = e.target.value; })} /></div><div className="cms-section-tools"><button type="button" className="admin-btn admin-btn-ghost" onClick={() => mutatePricing((pricing) => { pricing.comparisonGroups![groupIndex]!.features.push({ id: `feature-${crypto.randomUUID()}`, name: 'New feature', values: Object.fromEntries(pricing.plans.map((item) => [item.id, false])) }); })}><Plus size={14} /> Add feature</button><button type="button" aria-label="Remove comparison category" onClick={() => mutatePricing((pricing) => { pricing.comparisonGroups!.splice(groupIndex, 1); })}><Trash2 size={15} /></button></div></div>
                {group.features.map((feature, featureIndex) => <div className="cms-link-editor" key={feature.id}><div className="cms-grid-2"><div className="cms-field"><label>Feature name</label><input className="admin-input" value={feature.name} onChange={(e) => mutatePricing((pricing) => { pricing.comparisonGroups![groupIndex]!.features[featureIndex]!.name = e.target.value; })} /></div><div className="cms-section-tools"><button type="button" aria-label="Remove comparison feature" onClick={() => mutatePricing((pricing) => { pricing.comparisonGroups![groupIndex]!.features.splice(featureIndex, 1); })}><Trash2 size={15} /></button></div></div>
                  <div className="cms-grid-2">{content.pricing!.plans.map((item) => <div className="cms-field" key={item.id}><label>{item.name} value</label><input className="admin-input" value={String(feature.values[item.id] ?? false)} onChange={(e) => changeComparisonValue(groupIndex, featureIndex, item.id, e.target.value)} /></div>)}</div>
                </div>)}
              </fieldset>)}
              <div className="cms-section-heading"><div><h3 className="cms-subheading">Pricing FAQs</h3><p className="cms-field-help">Questions and answers displayed on the pricing page.</p></div><button type="button" className="admin-btn admin-btn-ghost" onClick={() => mutatePricing((pricing) => { pricing.faqs ??= []; pricing.faqs.push({ id: `faq-${crypto.randomUUID()}`, question: 'New question', answer: '' }); })}><Plus size={14} /> Add question</button></div>
              {(content.pricing.faqs ?? []).map((faq, faqIndex) => <fieldset className="cms-content-section" key={faq.id}><legend>{faq.question || `Question ${faqIndex + 1}`}</legend><div className="cms-section-tools"><button type="button" aria-label="Remove pricing question" onClick={() => mutatePricing((pricing) => { pricing.faqs!.splice(faqIndex, 1); })}><Trash2 size={15} /></button></div><div className="cms-field"><label>Question</label><input className="admin-input" value={faq.question} onChange={(e) => mutatePricing((pricing) => { pricing.faqs![faqIndex]!.question = e.target.value; })} /></div><div className="cms-field"><label>Answer</label><textarea className="admin-input cms-textarea" value={faq.answer} onChange={(e) => mutatePricing((pricing) => { pricing.faqs![faqIndex]!.answer = e.target.value; })} /></div></fieldset>)}
            </section>}
            <section className="cms-form-section" hidden={activeEditorTab !== 'layout'}><div className="cms-section-heading"><div><span className="cms-panel-kicker">PAGE LAYOUT</span><h2>Page sections</h2><p className="cms-field-help">Arrange reusable content blocks in the order they appear on the page. The hero is edited separately under Hero &amp; design.</p></div><div className="cms-block-inserter-wrap"><button ref={blockInserterButtonRef} type="button" className="admin-btn admin-btn-ghost" aria-expanded={showBlockInserter} aria-haspopup="menu" onClick={(event) => toggleBlockInserter(event.currentTarget)}><Plus size={15} /> Add block</button></div>{showBlockInserter && blockInserterPosition && typeof document !== 'undefined' && createPortal(<div ref={blockInserterMenuRef} style={{ top: blockInserterPosition.top, left: blockInserterPosition.left, maxHeight: blockInserterPosition.maxHeight }} className="cms-block-inserter" role="menu" aria-label="Choose a content block">{blockOptions.map((option) => <button type="button" role="menuitem" key={option.kind} onClick={() => addSectionBlock(option.kind)}><strong>{option.label}</strong><small>{option.description}</small></button>)}</div>, document.body)}</div>
              <div className="cms-content-section cms-hero-editor-card"><span className="cms-block-number">H</span><span><strong>Hero · {content.hero.heading || 'Add a hero heading'}</strong><small>First section on the page · content, layout, image, buttons, and style</small></span><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setActiveEditorTab('hero')}>Edit hero</button></div>
              {content.sections.map((section, index) => <details className="cms-content-section cms-block-card" key={section.id}><summary className="cms-block-summary"><span className="cms-block-number">{index + 1}</span><span className="cms-block-title"><strong>{section.title || `Untitled section ${index + 1}`}</strong><small>{page.slug === 'home' && homeVisualSectionIds.has(section.id) ? 'Purpose-built Home section' : `${(section.kind ?? 'content').replaceAll('-', ' ')} · ${section.layout ?? 'standard'} layout`}</small></span><span className="cms-block-expand">Edit</span></summary><div className="cms-section-tools"><button type="button" aria-label={`Move section ${index + 1} up`} disabled={index === 0} onClick={() => moveSection(index, -1)}><ArrowUp size={15} /></button><button type="button" aria-label={`Move section ${index + 1} down`} disabled={index === content.sections.length - 1} onClick={() => moveSection(index, 1)}><ArrowDown size={15} /></button><button type="button" aria-label={`Remove section ${index + 1}`} onClick={() => setContent((v) => ({ ...v, sections: v.sections.filter((_, i) => i !== index) }))}><Trash2 size={15} /></button></div>
                {section.kind !== 'form-copy' && !(page.slug === 'home' && homeVisualSectionIds.has(section.id)) && <div className="cms-field"><label>Section layout</label><select className="admin-input" value={section.layout ?? 'standard'} onChange={(e) => changeSection(index, 'layout', e.target.value as 'standard' | 'split' | 'banner')}><option value="standard">Standard content</option><option value="split">Image beside content</option><option value="banner">Emphasized callout</option></select></div>}
                {!(page.slug === 'home' && homeVisualSectionIds.has(section.id)) && <div className="cms-field"><label>Block type</label><select className="admin-input" value={section.kind ?? 'content'} onChange={(e) => changeSection(index, 'kind', e.target.value as 'content' | 'feature-grid' | 'stats' | 'faq' | 'bullet-list' | 'form-copy')}><option value="content">Content</option><option value="feature-grid">Feature cards</option><option value="stats">Statistics</option><option value="faq">Questions and answers</option><option value="bullet-list">Bullet list</option><option value="form-copy">Form labels and messages</option></select></div>}
                {section.kind !== 'form-copy' && <><div className="cms-field"><label>Eyebrow</label><input className="admin-input" value={section.eyebrow} onChange={(e) => changeSection(index, 'eyebrow', e.target.value)} /></div>
                <div className="cms-field"><label>Heading</label><input className="admin-input" value={section.title} onChange={(e) => changeSection(index, 'title', e.target.value)} /></div>
                <div className="cms-field"><label>Text</label><textarea className="admin-input cms-textarea" value={section.body} onChange={(e) => changeSection(index, 'body', e.target.value)} /></div></>}
                {!(page.slug === 'home' && homeVisualSectionIds.has(section.id)) && !['feature-grid', 'stats', 'faq', 'form-copy'].includes(section.kind ?? 'content') && <><div className="cms-field"><label>Image URL</label><div className="cms-image-picker-field"><input className="admin-input" type="url" value={section.imageUrl} onChange={(e) => changeSection(index, 'imageUrl', e.target.value)} /><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setMediaPickerTarget({ sectionIndex: index })}><ImagePlus size={14} /> Media</button></div></div>
                <div className="cms-field"><label>Image alt text</label><input className="admin-input" value={section.imageAlt} onChange={(e) => changeSection(index, 'imageAlt', e.target.value)} /></div></>}
                {section.kind !== 'form-copy' && (!(page.slug === 'home' && homeVisualSectionIds.has(section.id)) || section.id === 'closing-cta') && <><div className="cms-field"><label>Button label</label><input className="admin-input" value={section.ctaLabel} onChange={(e) => changeSection(index, 'ctaLabel', e.target.value)} /></div>
                <div className="cms-field"><label>Button destination</label><input className="admin-input" value={section.ctaHref} onChange={(e) => changeSection(index, 'ctaHref', e.target.value)} /></div></>}
                {(section.kind === 'feature-grid' || section.kind === 'stats' || section.kind === 'faq' || section.kind === 'bullet-list' || section.kind === 'form-copy' || section.id === 'workflow') && <div className="cms-section-items"><div className="cms-section-heading"><h3 className="cms-subheading">{section.kind === 'faq' ? 'Questions and answers' : section.kind === 'stats' ? 'Statistics' : section.kind === 'form-copy' ? (section.id === 'pricing-ui-copy' ? 'Pricing interface labels' : section.id === 'blog-ui-copy' ? 'Article display labels' : 'Form labels and messages') : section.kind === 'bullet-list' ? 'List items' : section.id === 'workflow' ? 'Workflow preview tabs' : 'Cards'}</h3>{section.kind !== 'form-copy' && section.id !== 'workflow' && <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setContent((v) => ({ ...v, sections: v.sections.map((item, i) => i === index ? { ...item, items: [...(item.items ?? []), { id: crypto.randomUUID(), title: '', body: '', imageUrl: '', imageAlt: '', href: '' }] } : item) }))}><Plus size={14} /> Add item</button>}</div>
                {(section.items ?? []).map((item, itemIndex) => <div className="cms-link-editor" key={item.id}><div className="cms-field"><label>{section.kind === 'faq' ? 'Question' : section.kind === 'stats' ? 'Label' : section.kind === 'form-copy' ? 'Stable copy key' : section.kind === 'bullet-list' ? 'List item' : section.id === 'workflow' ? 'Tab label' : 'Card title'}</label><input className="admin-input" value={section.kind === 'form-copy' ? item.id : item.title} readOnly={section.kind === 'form-copy'} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, title: e.target.value } : entry) } : s) }))} /></div><div className="cms-field"><label>{section.kind === 'stats' ? 'Value' : section.kind === 'faq' ? 'Answer' : section.kind === 'form-copy' ? 'Displayed text' : section.kind === 'bullet-list' ? 'Optional detail' : 'Description'}</label><textarea className="admin-input cms-textarea" value={item.body} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, body: e.target.value } : entry) } : s) }))} /></div>{section.id === 'workflow' && <div className="cms-field"><label>Tab eyebrow</label><input className="admin-input" value={item.eyebrow ?? ''} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, eyebrow: e.target.value } : entry) } : s) }))} /></div>}{section.kind === 'feature-grid' && <><div className="cms-field"><label>Eyebrow / label</label><input className="admin-input" value={item.eyebrow ?? ''} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, eyebrow: e.target.value } : entry) } : s) }))} /></div><div className="cms-grid-2"><div className="cms-field"><label>Image URL</label><div className="cms-image-picker-field"><input className="admin-input" value={item.imageUrl ?? ''} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, imageUrl: e.target.value } : entry) } : s) }))} /><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setMediaPickerTarget({ sectionIndex: index, itemIndex })}><ImagePlus size={14} /> Media</button></div></div><div className="cms-field"><label>Image alt text</label><input className="admin-input" value={item.imageAlt ?? ''} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, imageAlt: e.target.value } : entry) } : s) }))} /></div><div className="cms-field"><label>Link destination</label><input className="admin-input" value={item.href ?? ''} onChange={(e) => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).map((entry, ei) => ei === itemIndex ? { ...entry, href: e.target.value } : entry) } : s) }))} /></div></div></>}<button type="button" className="admin-btn admin-btn-ghost cms-remove-link" onClick={() => setContent((v) => ({ ...v, sections: v.sections.map((s, si) => si === index ? { ...s, items: (s.items ?? []).filter((_, ei) => ei !== itemIndex) } : s) }))}><Trash2 size={14} /> Remove item</button></div>)}</div>}
              </details>)}
              {content.sections.length === 0 && <p className="cms-empty">No editable sections yet. Add a section to start building this page.</p>}
            </section>
            <section className="cms-form-section cms-seo-panel" hidden={activeEditorTab !== 'seo'}><div className="cms-panel-heading"><div><span className="cms-panel-kicker">DISCOVERABILITY</span><h2>Search and social sharing</h2><p>Control how this page appears in search results and link previews.</p></div></div><div className="cms-search-preview"><span>{seo.canonicalUrl || `https://orbitahr.app${page.route}`}</span><strong>{seo.title || title}</strong><p>{seo.description || 'Add a description to help people understand this page before they visit.'}</p></div><div className="cms-field"><label htmlFor="cms-seo-title">SEO title</label><input id="cms-seo-title" className="admin-input" maxLength={70} value={seo.title} onChange={(e) => setSeo((v) => ({ ...v, title: e.target.value }))} /><small>{seo.title.length}/70 characters</small></div>
              <div className="cms-field"><label htmlFor="cms-seo-description">Meta description</label><textarea id="cms-seo-description" className="admin-input cms-textarea" maxLength={320} value={seo.description} onChange={(e) => setSeo((v) => ({ ...v, description: e.target.value }))} /><small>{seo.description.length}/320 characters</small></div>
              <div className="cms-field"><label htmlFor="cms-canonical">Canonical URL</label><input id="cms-canonical" className="admin-input" type="url" placeholder="https://orbitahr.app/…" value={seo.canonicalUrl} onChange={(e) => setSeo((v) => ({ ...v, canonicalUrl: e.target.value }))} /></div>
              <h3 className="cms-subheading">Social sharing</h3>
              <div className="cms-field"><label>Open Graph title</label><input className="admin-input" maxLength={120} value={seo.openGraphTitle ?? ''} onChange={(e) => setSeo((v) => ({ ...v, openGraphTitle: e.target.value }))} /></div>
              <div className="cms-field"><label>Open Graph description</label><textarea className="admin-input cms-textarea" maxLength={320} value={seo.openGraphDescription ?? ''} onChange={(e) => setSeo((v) => ({ ...v, openGraphDescription: e.target.value }))} /></div>
              <div className="cms-grid-2"><div className="cms-field"><label>Open Graph image URL</label><div className="cms-image-picker-field"><input className="admin-input" value={seo.openGraphImageUrl ?? ''} onChange={(e) => setSeo((v) => ({ ...v, openGraphImageUrl: e.target.value }))} /><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setMediaPickerTarget('og')}><ImagePlus size={14} /> Media</button></div></div><div className="cms-field"><label>Open Graph image alt text</label><input className="admin-input" maxLength={300} value={seo.openGraphImageAlt ?? ''} onChange={(e) => setSeo((v) => ({ ...v, openGraphImageAlt: e.target.value }))} /></div></div>
              <div className="cms-field"><label>Twitter title</label><input className="admin-input" maxLength={120} value={seo.twitterTitle ?? ''} onChange={(e) => setSeo((v) => ({ ...v, twitterTitle: e.target.value }))} /></div>
              <div className="cms-field"><label>Twitter description</label><textarea className="admin-input cms-textarea" maxLength={320} value={seo.twitterDescription ?? ''} onChange={(e) => setSeo((v) => ({ ...v, twitterDescription: e.target.value }))} /></div>
              <div className="cms-grid-2"><div className="cms-field"><label>Twitter image URL</label><div className="cms-image-picker-field"><input className="admin-input" value={seo.twitterImageUrl ?? ''} onChange={(e) => setSeo((v) => ({ ...v, twitterImageUrl: e.target.value }))} /><button type="button" className="admin-btn admin-btn-ghost" onClick={() => setMediaPickerTarget('twitter')}><ImagePlus size={14} /> Media</button></div></div><div className="cms-field"><label>Twitter card type</label><select className="admin-input" value={seo.twitterCard ?? 'summary_large_image'} onChange={(e) => setSeo((v) => ({ ...v, twitterCard: e.target.value as CmsSeo['twitterCard'] }))}><option value="summary_large_image">Large image</option><option value="summary">Summary</option></select></div></div>
              <label className="cms-checkbox"><input type="checkbox" checked={seo.noIndex} onChange={(e) => setSeo((v) => ({ ...v, noIndex: e.target.checked }))} /> Ask search engines not to index this page</label>
              <label className="cms-checkbox"><input type="checkbox" checked={seo.noFollow ?? false} onChange={(e) => setSeo((v) => ({ ...v, noFollow: e.target.checked }))} /> Ask search engines not to follow links on this page</label>
            </section>
            <section className="cms-form-section cms-history-panel" hidden={activeEditorTab !== 'history'}><div className="cms-panel-heading"><div><span className="cms-panel-kicker">VERSION CONTROL</span><h2>Revision history</h2><p>Restore an earlier version as a new draft. The live page changes only when you publish.</p></div><span className="cms-template-pill">Draft v{page.draftVersion}</span></div>{(page.revisions ?? []).map((revision) => <div className="cms-revision-row" key={revision.id}><span><strong>Version {revision.version}{revision.version === page.publishedVersion ? ' · Published' : ''}</strong><small>{revision.changeNote || 'Saved draft'} · {new Date(revision.createdAt).toLocaleString()}</small></span><button className="admin-btn admin-btn-ghost" type="button" disabled={busy || revision.version === page.draftVersion} onClick={() => setConfirmation({ kind: 'restore-revision', version: revision.version })}>Restore</button></div>)}{!page.revisions?.length && <p className="cms-empty">Revision details appear after the page is saved.</p>}</section>
          </div>
        </main>}
      </div>
      {previewOpen && page && previewToken && <div className="cms-preview-overlay" role="dialog" aria-modal="true" aria-label={`Preview ${title}`}>
        <div className="cms-preview-window">
          <header className="cms-preview-toolbar"><div><strong>Actual page preview</strong><span>{page.route} · private draft · saved theme and header/footer drafts · expires in 10 minutes</span></div><div className="cms-preview-toolbar-actions"><div className="cms-preview-viewports" role="group" aria-label="Preview viewport"><button type="button" aria-pressed={previewViewport === 'desktop'} aria-label="Desktop preview" onClick={() => setPreviewViewport('desktop')}><Monitor size={16} /></button><button type="button" aria-pressed={previewViewport === 'tablet'} aria-label="Tablet preview" onClick={() => setPreviewViewport('tablet')}><Tablet size={16} /></button><button type="button" aria-pressed={previewViewport === 'mobile'} aria-label="Mobile preview" onClick={() => setPreviewViewport('mobile')}><Smartphone size={16} /></button></div><button type="button" className="admin-btn admin-btn-ghost" onClick={closePreview}>Close preview</button></div></header>
          <div className="cms-preview-content"><iframe key={previewToken} className={`cms-preview-frame ${previewViewport}`} src={page.route} title={`Actual page preview for ${title}`} /></div>
        </div>
      </div>}
      {mediaPickerTarget && <CmsMediaPicker onClose={() => setMediaPickerTarget(null)} onSelect={selectMedia} />}
      {confirmation && <CmsConfirmDialog
        title={confirmation.kind === 'switch-page' ? 'Discard unsaved changes?' : 'Restore this revision?'}
        description={confirmation.kind === 'switch-page' ? 'Your unsaved edits will be lost if you open another page.' : 'This revision will become a new draft. The live page stays unchanged until you publish it.'}
        confirmLabel={confirmation.kind === 'switch-page' ? 'Discard changes' : 'Restore as draft'}
        destructive={confirmation.kind === 'switch-page'}
        cancelLabel={confirmation.kind === 'switch-page' ? 'Keep editing' : 'Cancel'}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          const action = confirmation;
          setConfirmation(null);
          if (action.kind === 'switch-page') setActiveSlug(action.slug);
          else void restoreRevision(action.version);
        }}
      />}
    </div>
  );
}
