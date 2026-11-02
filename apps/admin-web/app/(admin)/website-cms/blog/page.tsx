'use client';
import { CmsIsolatedPreview } from '@/components/cms-isolated-preview';
import { cmsMediaPreviewUrl } from '@/lib/cms-media-preview';

import { useEffect, useRef, useState } from 'react';
import { api, type CmsBlogDraft, type CmsBlogPost, type CmsSiteChromeSettings, type CmsSiteThemeSettings } from '@/lib/api';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
import { CmsBlogArticle } from '@/components/cms-blog-article';
import PublicNavbar from '@/components/public-navbar';
import PublicFooter from '@/components/public-footer';
import { CmsMediaPicker } from '@/components/cms-media-picker';
import { CmsConfirmDialog } from '@/components/cms-confirm-dialog';
import { Bold, Eye, FilePlus2, Globe2, Heading2, ImagePlus, List, Monitor, Moon, Save, Send, Smartphone, Sun, Tablet, Trash2 } from 'lucide-react';

const blankDraft = (): CmsBlogDraft => ({ title: '', excerpt: '', body: '', author: '', category: '', tags: [], coverImageUrl: '', coverImageAlt: '', seoTitle: '', seoDescription: '', noIndex: false });
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function CmsBlogAdminPage() {
  const [posts, setPosts] = useState<CmsBlogPost[]>([]);
  const [post, setPost] = useState<CmsBlogPost | null>(null);
  const [draft, setDraft] = useState<CmsBlogDraft>(blankDraft());
  const [slug, setSlug] = useState('');
  const [newPost, setNewPost] = useState(false);
  const [preview, setPreview] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{ kind: 'archive' } | { kind: 'restore-revision'; version: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [articleLabels, setArticleLabels] = useState<Record<string, string>>({});
  const [siteChrome, setSiteChrome] = useState<CmsSiteChromeSettings | null>(null);
  const [siteTheme, setSiteTheme] = useState<CmsSiteThemeSettings | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewDark, setPreviewDark] = useState(false);
  const bodyInput = useRef<HTMLTextAreaElement>(null);

  async function refresh() { setPosts(await api.getCmsBlogPosts()); }
  useEffect(() => {
    void refresh().catch((e: Error) => setError(e.message));
    void api.getCmsPage('blog').then((page) => {
      const copy = page.draftContent.sections.find((section) => section.id === 'blog-ui-copy');
      setArticleLabels(Object.fromEntries((copy?.items ?? []).map((item) => [item.id, item.body])));
    }).catch(() => undefined);
    void Promise.all([api.getCmsSiteChrome(), api.getCmsSiteTheme()]).then(([chrome, theme]) => {
      setSiteChrome(chrome);
      setSiteTheme(theme);
    }).catch((e: Error) => setError(e.message));
  }, []);

  async function selectPost(item: CmsBlogPost) {
    try {
      const full = await api.getCmsBlogPost(item.id);
      setPost(full); setDraft({ ...blankDraft(), ...full.draft }); setSlug(full.slug); setNewPost(false); setError(''); setMessage('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load this post'); }
  }

  function startNew() { setPost(null); setDraft(blankDraft()); setSlug(''); setNewPost(true); setError(''); setMessage(''); }

  function formatBody(kind: 'bold' | 'heading' | 'list') {
    const input = bodyInput.current;
    if (!input) return;
    const start = input.selectionStart; const end = input.selectionEnd;
    const selected = draft.body.slice(start, end) || (kind === 'heading' ? 'Section heading' : 'text');
    const replacement = kind === 'bold' ? `**${selected}**` : kind === 'heading' ? `## ${selected}` : selected.split('\n').map((line) => `- ${line}`).join('\n');
    const body = `${draft.body.slice(0, start)}${replacement}${draft.body.slice(end)}`;
    setDraft((current) => ({ ...current, body }));
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(start, start + replacement.length); });
  }

  async function save() {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const normalizedSlug = slugify(slug);
      const savedRow = newPost ? await api.createCmsBlogPost({ slug: normalizedSlug, draft }) : await api.saveCmsBlogDraft(post!.id, { slug: normalizedSlug, expectedVersion: post!.draftVersion, draft });
      const saved = await api.getCmsBlogPost(savedRow.id);
      setPost(saved); setDraft({ ...blankDraft(), ...saved.draft }); setSlug(saved.slug); setNewPost(false); await refresh(); setMessage('Draft saved. It is not live until published.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this post'); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!post || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      let current = post;
      if (slugify(slug) !== post.slug || JSON.stringify(draft) !== JSON.stringify(post.draft)) current = await api.saveCmsBlogDraft(post.id, { slug: slugify(slug), expectedVersion: post.draftVersion, draft });
      const published = await api.publishCmsBlogPost(current.id, current.draftVersion);
      setPost(await api.getCmsBlogPost(published.id)); await refresh(); setMessage('Post published.');
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not publish this post'); }
    finally { setBusy(false); }
  }

  async function archive() {
    if (!post || busy) return;
    setBusy(true); setError('');
    try { await api.archiveCmsBlogPost(post.id); setPost(null); setDraft(blankDraft()); setNewPost(false); await refresh(); setMessage('Post archived.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not archive this post'); }
    finally { setBusy(false); }
  }

  async function restorePost() {
    if (!post || busy) return;
    setBusy(true); setError('');
    try { const restored = await api.restoreCmsBlogPost(post.id); setPost(await api.getCmsBlogPost(restored.id)); await refresh(); setMessage('Article restored.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not restore this article'); }
    finally { setBusy(false); }
  }

  return <div>
    <header className="admin-page-header"><div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Write, review, preview, and publish articles.</p></div><a className="admin-btn admin-btn-ghost" href="/blog" target="_blank" rel="noreferrer"><Globe2 size={15} /> View public blog</a></header>
    <CmsWorkspaceNav />
    <div className="cms-blog-admin">
      <aside className="admin-card cms-blog-admin-list"><div className="admin-card-header"><span className="admin-card-title">Articles</span><button className="admin-btn admin-btn-primary" type="button" onClick={startNew}><FilePlus2 size={15} /> New article</button></div>
        <div className="cms-blog-admin-items">{posts.map((item) => <button className={`cms-blog-admin-item${post?.id === item.id ? ' active' : ''}`} type="button" key={item.id} onClick={() => void selectPost(item)}><span><strong>{item.draft.title || 'Untitled article'}</strong><small>/blog/{item.slug}</small></span><small className={`cms-status ${item.status.toLowerCase()}`}>{item.status === 'PUBLISHED' ? 'Published' : item.status === 'ARCHIVED' ? 'Archived' : 'Draft'}</small></button>)}{posts.length === 0 && <p className="cms-empty">No articles yet. Create one to start the blog.</p>}</div>
      </aside>
      <main className="admin-card cms-blog-editor">
        <div className="admin-card-header cms-editor-header"><div><span className="admin-card-title">{newPost ? 'New article' : post?.draft.title || 'Select an article'}</span>{post && <span className="cms-editor-route">Draft: /blog/{post.slug} · v{post.draftVersion}{post.publishedSlug && <> · Live: /blog/{post.publishedSlug} · v{post.publishedVersion}</>}</span>}</div><div className="cms-actions"><button className="admin-btn admin-btn-ghost" type="button" disabled={!draft.title || !draft.body || !siteChrome || !siteTheme} onClick={() => setPreview(true)}><Eye size={15} /> Preview</button><button className="admin-btn admin-btn-ghost" type="button" disabled={busy || (!post && !newPost) || post?.status === 'ARCHIVED'} onClick={() => void save()}><Save size={15} /> Save draft</button><button className="admin-btn admin-btn-primary" type="button" disabled={busy || !post || post.status === 'ARCHIVED'} onClick={() => void publish()}><Send size={15} /> Publish</button></div></div>
        <div className="admin-card-body cms-form">
          {message && <div className="cms-notice success" role="status">{message}</div>}{error && <div className="cms-notice error" role="alert">{error}</div>}
          {!post && !newPost ? <p className="cms-empty">Choose an article or create a new one.</p> : <>
            <section className="cms-form-section"><h2>Article</h2><div className="cms-field"><label>Title</label><input className="admin-input" maxLength={180} value={draft.title} onChange={(e) => { setDraft((v) => ({ ...v, title: e.target.value, seoTitle: v.seoTitle || e.target.value })); if (newPost && !slug) setSlug(slugify(e.target.value)); }} /></div>
              <div className="cms-field"><label>URL path</label><div className="cms-blog-slug"><span>/blog/</span><input className="admin-input" maxLength={120} value={slug} onChange={(e) => setSlug(slugify(e.target.value))} onBlur={() => !slug && setSlug(slugify(draft.title))} /></div></div>
              <div className="cms-field"><label>Excerpt</label><textarea className="admin-input cms-textarea" maxLength={500} value={draft.excerpt} onChange={(e) => setDraft((v) => ({ ...v, excerpt: e.target.value }))} /></div>
              <div className="cms-field"><label htmlFor="cms-blog-body">Article body</label><div className="cms-blog-format-toolbar" role="toolbar" aria-label="Article formatting"><button className="admin-btn admin-btn-ghost" type="button" aria-label="Bold selected text" title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => formatBody('bold')}><Bold size={15} /></button><button className="admin-btn admin-btn-ghost" type="button" aria-label="Add section heading" title="Heading" onMouseDown={(e) => e.preventDefault()} onClick={() => formatBody('heading')}><Heading2 size={15} /></button><button className="admin-btn admin-btn-ghost" type="button" aria-label="Create bullet list" title="Bullet list" onMouseDown={(e) => e.preventDefault()} onClick={() => formatBody('list')}><List size={15} /></button><small>Markdown supported · headings, bold, lists, quotes, links</small></div><textarea id="cms-blog-body" ref={bodyInput} className="admin-input cms-blog-body-input" value={draft.body} onChange={(e) => setDraft((v) => ({ ...v, body: e.target.value }))} placeholder="Write your article. Separate paragraphs with a blank line." /></div>
              <div className="cms-grid-2"><div className="cms-field"><label>Author</label><input className="admin-input" value={draft.author} onChange={(e) => setDraft((v) => ({ ...v, author: e.target.value }))} /></div><div className="cms-field"><label>Category</label><input className="admin-input" value={draft.category} onChange={(e) => setDraft((v) => ({ ...v, category: e.target.value }))} /></div></div>
              <div className="cms-field"><label>Tags (comma-separated)</label><input className="admin-input" value={draft.tags.join(', ')} onChange={(e) => setDraft((v) => ({ ...v, tags: e.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 20) }))} /></div>
            </section>
            <section className="cms-form-section"><h2>Featured image</h2><div className="cms-grid-2"><div className="cms-field"><label>Image URL</label><div className="cms-image-picker-field"><input className="admin-input" value={draft.coverImageUrl} onChange={(e) => setDraft((v) => ({ ...v, coverImageUrl: e.target.value }))} /><button className="admin-btn admin-btn-ghost" type="button" onClick={() => setMediaPickerOpen(true)}><ImagePlus size={14} /> Media</button></div></div><div className="cms-field"><label>Image alt text</label><input className="admin-input" maxLength={300} value={draft.coverImageAlt} onChange={(e) => setDraft((v) => ({ ...v, coverImageAlt: e.target.value }))} /></div></div>{draft.coverImageUrl && <img className="cms-blog-cover-preview" src={cmsMediaPreviewUrl(draft.coverImageUrl)} alt={draft.coverImageAlt} />}</section>
            <section className="cms-form-section"><h2>Search metadata</h2><div className="cms-field"><label>SEO title</label><input className="admin-input" maxLength={70} value={draft.seoTitle} onChange={(e) => setDraft((v) => ({ ...v, seoTitle: e.target.value }))} /></div><div className="cms-field"><label>Meta description</label><textarea className="admin-input cms-textarea" maxLength={320} value={draft.seoDescription} onChange={(e) => setDraft((v) => ({ ...v, seoDescription: e.target.value }))} /></div><label className="cms-checkbox"><input type="checkbox" checked={draft.noIndex} onChange={(e) => setDraft((v) => ({ ...v, noIndex: e.target.checked }))} /> Do not index this post</label></section>
            {post?.revisions && post.revisions.length > 0 && <section className="cms-form-section"><h2>Revision history</h2>{post.revisions.map((revision) => <div className="cms-revision-row" key={revision.id}><span><strong>Version {revision.version}</strong><small>{revision.changeNote || 'Saved draft'} · {new Date(revision.createdAt).toLocaleString()}</small></span><button className="admin-btn admin-btn-ghost" type="button" disabled={busy || revision.version === post.draftVersion} onClick={() => setConfirmation({ kind: 'restore-revision', version: revision.version })}>Restore</button></div>)}</section>}
            {post && <div className="cms-section-tools cms-blog-archive">{post.status === 'ARCHIVED' ? <button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => void restorePost()}>Restore article</button> : <button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => setConfirmation({ kind: 'archive' })}><Trash2 size={14} /> Archive article</button>}</div>}
          </>}
        </div>
      </main>
    </div>
    {preview && siteChrome && siteTheme && <div className="cms-preview-overlay" role="dialog" aria-modal="true" aria-label="Article preview"><div className="cms-preview-window"><header className="cms-preview-toolbar"><div><strong>Actual article preview</strong><span>/blog/{slug || slugify(draft.title)} · draft article · saved theme and header/footer drafts</span></div><div className="cms-preview-toolbar-actions"><div className="cms-preview-viewports" role="group" aria-label="Preview viewport"><button type="button" aria-pressed={previewViewport === 'desktop'} aria-label="Desktop preview" onClick={() => setPreviewViewport('desktop')}><Monitor size={16} /></button><button type="button" aria-pressed={previewViewport === 'tablet'} aria-label="Tablet preview" onClick={() => setPreviewViewport('tablet')}><Tablet size={16} /></button><button type="button" aria-pressed={previewViewport === 'mobile'} aria-label="Mobile preview" onClick={() => setPreviewViewport('mobile')}><Smartphone size={16} /></button></div><div className="cms-preview-viewports" role="group" aria-label="Preview color mode"><button type="button" aria-pressed={!previewDark} aria-label="Light mode preview" onClick={() => setPreviewDark(false)}><Sun size={16} /></button><button type="button" aria-pressed={previewDark} aria-label="Dark mode preview" onClick={() => setPreviewDark(true)}><Moon size={16} /></button></div><button className="admin-btn admin-btn-ghost" type="button" onClick={() => setPreview(false)}>Close preview</button></div></header><div className="cms-preview-content"><CmsIsolatedPreview viewport={previewViewport} dark={previewDark}><div className="public-site-shell"><PublicNavbar siteNavigation={siteChrome.navigation} /><CmsBlogArticle post={{ slug: slug || slugify(draft.title), ...draft, coverImageUrl: cmsMediaPreviewUrl(draft.coverImageUrl), version: post?.draftVersion ?? 1, publishedAt: post?.publishedAt ?? null }} labels={articleLabels} /><PublicFooter siteFooter={siteChrome.footer} /></div></CmsIsolatedPreview></div></div></div>}
    {mediaPickerOpen && <CmsMediaPicker onClose={() => setMediaPickerOpen(false)} onSelect={(asset) => { setDraft((v) => ({ ...v, coverImageUrl: asset.url, coverImageAlt: asset.altText })); setMediaPickerOpen(false); }} />}
    {confirmation && <CmsConfirmDialog
      title={confirmation.kind === 'archive' ? 'Archive this article?' : 'Restore this revision?'}
      description={confirmation.kind === 'archive' ? 'This article will be removed from the public blog. You can restore it later from the archived list.' : 'This revision will become a new draft. The published article stays live until you publish the restored draft.'}
      confirmLabel={confirmation.kind === 'archive' ? 'Archive article' : 'Restore as draft'}
      destructive={confirmation.kind === 'archive'}
      onCancel={() => setConfirmation(null)}
      onConfirm={() => {
        const action = confirmation;
        setConfirmation(null);
        if (action.kind === 'archive') { void archive(); return; }
        if (!post || busy) return;
        setBusy(true);
        void api.restoreCmsBlogRevision(post.id, action.version, post.draftVersion).then(async (restored) => {
          setPost(restored); setDraft({ ...blankDraft(), ...restored.draft }); setSlug(restored.slug); await refresh(); setMessage(`Restored version ${action.version} as a new draft.`);
        }).catch((e) => setError(e instanceof Error ? e.message : 'Could not restore revision')).finally(() => setBusy(false));
      }}
    />}
  </div>;
}
