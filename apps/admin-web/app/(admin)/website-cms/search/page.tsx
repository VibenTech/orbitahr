'use client';

import { useEffect, useMemo, useState } from 'react';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
import { api, type CmsCrawlerSettings } from '@/lib/api';
import { SITE_URL } from '@/lib/site-config';
import { Eye, Globe2, Plus, Save, Trash2 } from 'lucide-react';

export default function CmsSearchAdminPage() {
  const [settings, setSettings] = useState<CmsCrawlerSettings | null>(null);
  const [publishedLinks, setPublishedLinks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    void api.getCmsCrawlerSettings().then(setSettings).catch((e: Error) => setError(e.message));
    void Promise.allSettled([
      api.get<Array<{ route: string; seo: { title?: string; description?: string; canonicalUrl?: string; noIndex?: boolean } }>>('/api/public/content'),
      api.get<Array<{ slug: string; title: string; excerpt: string; noIndex?: boolean }>>('/api/public/content/blog-posts'),
    ]).then(([pagesResult, postsResult]) => {
      const links: string[] = [];
      if (pagesResult.status === 'fulfilled') for (const page of pagesResult.value) if (!page.seo.noIndex) links.push(`- [${page.seo.title || page.route || 'Home'}](${page.seo.canonicalUrl || `${SITE_URL}${page.route}`})${page.seo.description ? `: ${page.seo.description}` : ''}`);
      if (postsResult.status === 'fulfilled') for (const post of postsResult.value) if (!post.noIndex) links.push(`- [${post.title}](${SITE_URL}/blog/${post.slug}): ${post.excerpt}`);
      setPublishedLinks(links);
    });
  }, []);
  const robotsPreview = useMemo(() => settings ? `${settings.robotsGroups.flatMap((group) => [`User-agent: ${group.userAgent}`, ...group.allow.map((path) => `Allow: ${path}`), ...group.disallow.map((path) => `Disallow: ${path}`), '']).join('\n')}Sitemap: ${SITE_URL}/sitemap.xml\n` : '', [settings]);
  const llmsPreview = useMemo(() => settings ? [`# ${settings.llmsTitle}`, '', settings.llmsDescription, '', '## Key pages', ...settings.llmsLinks.map((link) => `- [${link.label}](${SITE_URL}${link.href}): ${link.description}`), ...(settings.includePublishedPages && publishedLinks.length ? ['', '## Published pages', ...publishedLinks] : [])].join('\n') : '', [settings, publishedLinks]);

  async function save() {
    if (!settings || busy) return;
    setBusy(true); setError(''); setMessage('');
    try { setSettings(await api.saveCmsCrawlerSettings(settings)); setMessage('Crawler files saved and published.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save crawler settings'); }
    finally { setBusy(false); }
  }

  if (!settings) return <div><header className="admin-page-header"><div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Manage search and AI crawler files.</p></div></header><CmsWorkspaceNav />{error && <div className="cms-notice error" role="alert">{error}</div>}</div>;

  return <div>
    <header className="admin-page-header"><div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Manage the live robots.txt and llms.txt files, with a preview before saving.</p></div><a className="admin-btn admin-btn-ghost" href="/robots.txt" target="_blank" rel="noreferrer"><Eye size={15} /> View robots.txt</a></header>
    <CmsWorkspaceNav />
    {message && <div className="cms-notice success" role="status">{message}</div>}{error && <div className="cms-notice error" role="alert">{error}</div>}
    <div className="cms-crawler-layout">
      <main className="admin-card"><div className="admin-card-header"><span className="admin-card-title">Crawler settings</span><button className="admin-btn admin-btn-primary" type="button" disabled={busy} onClick={() => void save()}><Save size={15} /> {busy ? 'Saving…' : 'Save and publish'}</button></div><div className="admin-card-body cms-form">
        <section className="cms-form-section"><div className="cms-section-heading"><div><h2>robots.txt rules</h2><p className="cms-field-help">Add crawler groups. Each path must start with `/`. Changes are published to `/robots.txt` after saving.</p></div><button className="admin-btn admin-btn-ghost" type="button" onClick={() => setSettings((v) => v && ({ ...v, robotsGroups: [...v.robotsGroups, { userAgent: '*', allow: [], disallow: [] }] }))}><Plus size={14} /> Add group</button></div>
          {settings.robotsGroups.map((group, index) => <fieldset className="cms-content-section" key={`${group.userAgent}-${index}`}><legend>Group {index + 1}</legend><div className="cms-grid-2"><div className="cms-field"><label>User-agent</label><input className="admin-input" value={group.userAgent} onChange={(e) => setSettings((v) => v && ({ ...v, robotsGroups: v.robotsGroups.map((item, i) => i === index ? { ...item, userAgent: e.target.value } : item) }))} /></div><div className="cms-section-tools"><button type="button" aria-label={`Remove crawler group ${index + 1}`} onClick={() => setSettings((v) => v && ({ ...v, robotsGroups: v.robotsGroups.filter((_, i) => i !== index) }))}><Trash2 size={15} /></button></div></div><div className="cms-grid-2"><div className="cms-field"><label>Allow paths (one per line)</label><textarea className="admin-input cms-textarea" value={group.allow.join('\n')} onChange={(e) => setSettings((v) => v && ({ ...v, robotsGroups: v.robotsGroups.map((item, i) => i === index ? { ...item, allow: e.target.value.split('\n').filter(Boolean) } : item) }))} /></div><div className="cms-field"><label>Disallow paths (one per line)</label><textarea className="admin-input cms-textarea" value={group.disallow.join('\n')} onChange={(e) => setSettings((v) => v && ({ ...v, robotsGroups: v.robotsGroups.map((item, i) => i === index ? { ...item, disallow: e.target.value.split('\n').filter(Boolean) } : item) }))} /></div></div></fieldset>)}
        </section>
        <section className="cms-form-section"><h2>llms.txt</h2><p className="cms-field-help">Write the public AI discovery summary and choose which public links appear in `/llms.txt`.</p><div className="cms-field"><label>Site name</label><input className="admin-input" maxLength={160} value={settings.llmsTitle} onChange={(e) => setSettings((v) => v && ({ ...v, llmsTitle: e.target.value }))} /></div><div className="cms-field"><label>Summary</label><textarea className="admin-input cms-textarea" maxLength={1000} value={settings.llmsDescription} onChange={(e) => setSettings((v) => v && ({ ...v, llmsDescription: e.target.value }))} /></div><div className="cms-section-heading"><h3 className="cms-subheading">Key links</h3><button className="admin-btn admin-btn-ghost" type="button" onClick={() => setSettings((v) => v && ({ ...v, llmsLinks: [...v.llmsLinks, { label: '', href: '/', description: '' }] }))}><Plus size={14} /> Add link</button></div>{settings.llmsLinks.map((link, index) => <fieldset className="cms-content-section" key={`${index}-${link.href}`}><div className="cms-grid-2"><div className="cms-field"><label>Link label</label><input className="admin-input" value={link.label} onChange={(e) => setSettings((v) => v && ({ ...v, llmsLinks: v.llmsLinks.map((item, i) => i === index ? { ...item, label: e.target.value } : item) }))} /></div><div className="cms-field"><label>Local path</label><input className="admin-input" value={link.href} onChange={(e) => setSettings((v) => v && ({ ...v, llmsLinks: v.llmsLinks.map((item, i) => i === index ? { ...item, href: e.target.value } : item) }))} /></div></div><div className="cms-grid-2"><div className="cms-field"><label>Description</label><input className="admin-input" value={link.description} onChange={(e) => setSettings((v) => v && ({ ...v, llmsLinks: v.llmsLinks.map((item, i) => i === index ? { ...item, description: e.target.value } : item) }))} /></div><div className="cms-section-tools"><button type="button" aria-label="Remove AI discovery link" onClick={() => setSettings((v) => v && ({ ...v, llmsLinks: v.llmsLinks.filter((_, i) => i !== index) }))}><Trash2 size={15} /></button></div></div></fieldset>)}<label className="cms-checkbox"><input type="checkbox" checked={settings.includePublishedPages} onChange={(e) => setSettings((v) => v && ({ ...v, includePublishedPages: e.target.checked }))} /> Include published, indexable CMS page links</label></section>
      </div></main>
      <aside className="cms-crawler-previews"><section className="admin-card"><div className="admin-card-header"><span className="admin-card-title">robots.txt preview</span></div><pre>{robotsPreview}</pre></section><section className="admin-card"><div className="admin-card-header"><span className="admin-card-title">llms.txt preview</span></div><pre>{llmsPreview}</pre><a href="/llms.txt" target="_blank" rel="noreferrer">Open generated llms.txt</a></section></aside>
    </div>
  </div>;
}
