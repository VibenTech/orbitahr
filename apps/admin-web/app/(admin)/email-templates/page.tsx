'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api, type EmailBranding, type EmailTemplate } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import { FileText, Plus, Save, Send, Eye, Code2, Blocks, RefreshCw, Archive, Upload, ImagePlus, RotateCcw, Search, X } from 'lucide-react';
import { EmailImageLibrary, EmailImageThumb, UploadImageButton } from './image-library';
import { blocksToHtml, htmlToBlocks, type EmailTemplateBlock } from '@/lib/email-template-editor';

type Block = EmailTemplateBlock;
type Variable = { key: string; label: string; required: boolean };
/** Filled at send time with the logo chosen under Brand logo. */
const LOGO_PLACEHOLDER = '{{brandLogoUrl}}';
const starterBlocks: Block[] = [
  { type: 'image', text: 'OrbitaHR', href: LOGO_PLACEHOLDER },
  { type: 'heading', text: 'Hello {{name}},' },
  { type: 'paragraph', text: 'Write your message here. You can use approved variables such as {{name}} and {{tenantName}}.' },
  { type: 'button', text: 'Open workspace', href: 'https://orbitahr.app' },
];
const TEMPLATE_CATEGORIES = ['GENERAL', 'ACCOUNT', 'SALES', 'MARKETING', 'LEAVE', 'PAYROLL', 'EXPENSES', 'ASSETS', 'PROJECTS', 'TASKS', 'HIRING', 'ONBOARDING', 'COMPLIANCE', 'ASSESSMENTS', 'NOTIFICATIONS'];
const defaultVariables: Variable[] = [
  { key: 'name', label: 'Recipient name', required: false },
  { key: 'tenantName', label: 'Tenant name', required: false },
];

export default function EmailTemplatesPage() {
  const canView = useHasPlatformPermission('templates.view');
  const canCreate = useHasPlatformPermission('templates.create');
  const canUpdate = useHasPlatformPermission('templates.edit');
  const canArchive = useHasPlatformPermission('templates.archive');
  const canBrand = useHasPlatformPermission('templates.manage_branding');
  const canUpload = useHasPlatformPermission('templates.upload_images');
  const canPublish = useHasPlatformPermission('templates.publish');
  const canSend = useHasPlatformPermission('templates.send');
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [variables, setVariables] = useState<Variable[]>(defaultVariables);
  const [blocks, setBlocks] = useState<Block[]>(starterBlocks);
  const [visualSupported, setVisualSupported] = useState(true);
  const [htmlBody, setHtmlBody] = useState(blocksToHtml(starterBlocks));
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');
  const [recipient, setRecipient] = useState('');
  const [sendVariables, setSendVariables] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [branding, setBranding] = useState<EmailBranding | null>(null);
  const [brandingBusy, setBrandingBusy] = useState(false);
  /** Where a picked library image goes: an image block, or the HTML source at the cursor. */
  const [libraryTarget, setLibraryTarget] = useState<{ kind: 'block'; index: number } | { kind: 'html' } | null>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const htmlSourceRef = useRef<HTMLTextAreaElement>(null);
  const activeTemplate = templates.find((template) => template.id === selectedId);
  const canEdit = selectedId ? canUpdate : canCreate;
  const filteredTemplates = templates.filter((template) =>
    (statusFilter === 'ALL' || template.status === statusFilter) &&
    `${template.name} ${template.category} ${template.subject}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (!canView) { setLoading(false); return; }
    void load();
    api.getEmailBranding().then(setBranding).catch(() => setBranding(null));
  }, [canView]);
  useEffect(() => {
    const dialog = previewDialogRef.current;
    if (!showPreview || !dialog) return;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [showPreview]);
  const logoForPreview = branding?.effectiveLogoUrl ?? 'https://orbitahr.app/brand/orbithr-email-logo-480x144.png';
  const safePreview = useMemo(() => htmlBody
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/\{\{\s*brandLogoUrl\s*\}\}/g, logoForPreview.replace(/"/g, '&quot;')), [htmlBody, logoForPreview]);

  async function saveBrandLogo(logoUrl: string | null) {
    setBrandingBusy(true); setNotice(null);
    try {
      setBranding(await api.updateEmailBranding(logoUrl));
      setNotice({ kind: 'success', text: logoUrl ? 'Brand logo updated. Every email now uses it.' : 'Brand logo reset to the default OrbitaHR logo.' });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not update the brand logo.' }); }
    finally { setBrandingBusy(false); }
  }

  function insertImage(image: { url: string; alt: string }) {
    const target = libraryTarget;
    setLibraryTarget(null);
    if (!target) return;
    if (target.kind === 'block') { updateBlock(target.index, { href: image.url, text: blocks[target.index]?.text || image.alt }); return; }
    const alt = image.alt.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const snippet = `<p style="margin:16px 0"><img src="${image.url.replace(/"/g, '&quot;')}" alt="${alt}" style="display:block;max-width:100%;height:auto;border-radius:8px" /></p>`;
    const el = htmlSourceRef.current;
    const start = el?.selectionStart ?? htmlBody.length;
    const end = el?.selectionEnd ?? htmlBody.length;
    setHtmlBody(htmlBody.slice(0, start) + snippet + htmlBody.slice(end));
  }

  async function load(keepId?: string) {
    setLoading(true);
    try {
      const rows = await api.getEmailTemplates();
      setTemplates(rows);
      const id = keepId ?? selectedId;
      if (id && rows.some((row) => row.id === id)) select(rows.find((row) => row.id === id)!);
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not load templates.' }); }
    finally { setLoading(false); }
  }

  function select(template: EmailTemplate) {
    setSelectedId(template.id); setName(template.name); setCategory(template.category); setSubject(template.subject);
    setPreviewText(template.previewText ?? ''); setHtmlBody(template.htmlBody);
    const loadedBlocks = Array.isArray(template.blocks) ? template.blocks.filter((block) => ['heading','paragraph','button','image','divider'].includes(block.type)) as Block[] : [];
    const parsedBlocks = loadedBlocks.length ? loadedBlocks : htmlToBlocks(template.htmlBody) ?? [];
    setBlocks(parsedBlocks.length ? parsedBlocks : starterBlocks); setVisualSupported(parsedBlocks.length > 0); setEditorMode('html');
    setVariables(Array.isArray(template.variables) ? template.variables.map((item) => ({ key: item.key, label: item.label ?? item.key, required: Boolean(item.required) })) : []);
    setSendVariables({});
    setNotice(null);
  }

  function startNew() {
    setSelectedId(''); setName('New email template'); setCategory('GENERAL'); setSubject(''); setPreviewText('');
    setBlocks(starterBlocks); setVisualSupported(true); setHtmlBody(blocksToHtml(starterBlocks)); setEditorMode('visual'); setVariables(defaultVariables); setSendVariables({}); setNotice(null);
  }

  async function save() {
    if (!name.trim() || !subject.trim() || !htmlBody.trim()) { setNotice({ kind: 'error', text: 'Add a template name, subject, and message body.' }); return; }
    setBusy(true); setNotice(null);
    try {
      const data = { name, category, subject, previewText, htmlBody, blocks: editorMode === 'visual' ? blocks : [], variables };
      const saved = selectedId ? await api.updateEmailTemplate(selectedId, data) : await api.createEmailTemplate(data);
      setSelectedId(saved.id); await load(saved.id); setNotice({ kind: 'success', text: 'Draft saved. Review the preview before publishing.' });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not save this template.' }); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!activeTemplate) return;
    setBusy(true); setNotice(null);
    try { await api.publishEmailTemplate(activeTemplate.id); await load(activeTemplate.id); setNotice({ kind: 'success', text: 'Template published and ready to send.' }); }
    catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not publish template.' }); }
    finally { setBusy(false); }
  }

  async function send() {
    if (!activeTemplate || !recipient.trim()) return;
    const missing = variables.find((variable) => variable.required && !sendVariables[variable.key]?.trim());
    if (missing) { setNotice({ kind: 'error', text: `Enter a value for ${missing.label || missing.key}.` }); return; }
    setBusy(true); setNotice(null);
    try { await api.sendEmailTemplate(activeTemplate.id, recipient.trim(), sendVariables); setNotice({ kind: 'success', text: `Email sent to ${recipient.trim()}. See SMTP & Mailing → Logs for its delivery record.` }); }
    catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Email could not be sent.' }); }
    finally { setBusy(false); }
  }

  async function archive() {
    if (!activeTemplate) return;
    setBusy(true);
    try { await api.archiveEmailTemplate(activeTemplate.id); setSelectedId(''); startNew(); await load(''); setNotice({ kind: 'success', text: 'Template archived.' }); }
    catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not archive template.' }); }
    finally { setBusy(false); }
  }

  function commitBlocks(next: Block[]) { setBlocks(next); setHtmlBody(blocksToHtml(next)); setVisualSupported(true); }
  function addBlock(type: Block['type']) { commitBlocks([...blocks, { type, text: type === 'heading' ? 'New heading' : type === 'button' ? 'Button label' : type === 'image' ? 'Image description' : type === 'divider' ? '' : 'Write a paragraph.' , ...(['button','image'].includes(type) ? { href: type === 'button' ? 'https://orbitahr.app' : '' } : {}) }]); }
  function updateBlock(index: number, patch: Partial<Block>) { commitBlocks(blocks.map((block, i) => i === index ? { ...block, ...patch } : block)); }
  function removeBlock(index: number) { commitBlocks(blocks.filter((_, i) => i !== index)); }
  function switchToHtml() { if (editorMode === 'html') return; setHtmlBody(blocksToHtml(blocks)); setEditorMode('html'); }
  function switchToVisual() {
    const parsed = htmlToBlocks(htmlBody);
    if (!parsed) { setVisualSupported(false); setNotice({ kind: 'error', text: 'This HTML uses structures the visual editor cannot represent. Its content is preserved in HTML mode.' }); return; }
    commitBlocks(parsed); setEditorMode('visual'); setNotice(null);
  }
  function updateVariable(index: number, patch: Partial<Variable>) { setVariables((current) => current.map((variable, i) => i === index ? { ...variable, ...patch } : variable)); }
  function addVariable() { setVariables((current) => [...current, { key: `field${current.length + 1}`, label: 'New field', required: false }]); }

  if (!canView) return <div className="admin-page-container"><div className="admin-empty">You don’t have permission to view email templates.</div></div>;
  return <div className="admin-page-container email-templates-page">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Email Templates</h1><p className="admin-page-sub">Design, personalize, and manage your platform emails.</p></div>{canCreate && <button type="button" className="admin-btn admin-btn-primary" onClick={startNew}><Plus size={16}/> New template</button>}</div>
    {notice && <div role="status" className={notice.kind === 'error' ? 'admin-alert-error' : 'admin-alert-success'}>{notice.text}</div>}
    <section className="admin-card template-brand-card" aria-labelledby="brand-logo-title">
      <div className="template-brand-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoForPreview} alt="Current email logo" />
      </div>
      <div className="template-brand-copy">
        <h2 id="brand-logo-title">Brand logo</h2>
        <p>Shown at the top of every email — platform emails, tenant notifications and these templates. {branding?.logoUrl ? 'Using your uploaded logo.' : 'Using the default OrbitaHR logo.'} For best results upload a PNG about 480 × 144 px.</p>
      </div>
      {canBrand && <div className="template-brand-actions">
        <UploadImageButton label="Upload logo" disabled={brandingBusy || !canUpload} className="admin-btn admin-btn-primary admin-btn-sm" onUploaded={(asset) => void saveBrandLogo(asset.url)} onError={(text) => setNotice({ kind: 'error', text })} />
        {branding?.logoUrl && <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={brandingBusy} onClick={() => void saveBrandLogo(null)}><RotateCcw size={14} /> Use default</button>}
      </div>}
    </section>
    <div className="template-workspace">
      <aside className="admin-card template-list" aria-label="Template library">
        <div className="admin-card-header"><span className="admin-card-title">Template library</span><span className="template-count">{templates.length}</span></div>
        <div className="template-list-tools">
          <div className="template-search"><Search size={16} aria-hidden="true"/><input className="admin-input" aria-label="Search templates" placeholder="Search templates…" value={search} onChange={(event) => setSearch(event.target.value)}/></div>
          <select className="admin-input" aria-label="Filter templates by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">All statuses</option><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select>
        </div>
        <div className="template-list-items" aria-busy={loading}>
          {loading ? <div className="admin-empty"><RefreshCw className="admin-spin" size={15}/> Loading…</div> : filteredTemplates.length ? filteredTemplates.map((template) => <button key={template.id} type="button" aria-pressed={selectedId === template.id} className={`template-list-item${selectedId === template.id ? ' active' : ''}`} onClick={() => select(template)}><span className="template-list-name"><FileText size={16}/>{template.name}</span><span className="template-list-meta"><small>{template.category.toLowerCase().replaceAll('_', ' ')} · v{template.version}</small><span className={`template-status ${template.status.toLowerCase()}`}>{template.status.toLowerCase()}</span></span></button>) : <div className="admin-empty">{templates.length ? 'No matching templates. Try another search or status.' : 'No templates yet. Create one to get started.'}</div>}
        </div>
      </aside>
      <section className="admin-card template-editor"><div className="admin-card-header"><div><div className="admin-card-title">{selectedId ? 'Edit template' : 'New template'}</div><small>{activeTemplate ? `${activeTemplate.status} · Version ${activeTemplate.version}` : 'Draft'}</small></div><div className="template-header-actions"><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" aria-haspopup="dialog" onClick={() => setShowPreview(true)}><Eye size={15}/>Preview</button>{activeTemplate?.status === 'PUBLISHED' && canUpdate && <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => { setNotice({ kind: 'success', text: 'Save an edit to create a new draft revision; it will replace the currently published version when you publish.' }); setEditorMode('html'); }}><Code2 size={15}/> Edit as draft</button>}</div></div>
        <div className="admin-card-body template-form">
          <label className="template-field">Template name<input className="admin-input" disabled={!canEdit} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="e.g. Welcome to your workspace"/></label>
          <div className="template-field-row"><label className="template-field">Category<select className="admin-input" disabled={!canEdit} value={category} onChange={(event) => setCategory(event.target.value)}>{TEMPLATE_CATEGORIES.map((option) => <option key={option}>{option}</option>)}{!TEMPLATE_CATEGORIES.includes(category) && <option>{category}</option>}</select></label><label className="template-field">Email subject<input className="admin-input" disabled={!canEdit} value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={250} placeholder="e.g. Welcome aboard, {{name}}"/></label></div>
          <label className="template-field">Preview text<input className="admin-input" disabled={!canEdit} value={previewText} onChange={(event) => setPreviewText(event.target.value)} maxLength={250} placeholder="Short summary shown in the inbox"/></label>
          <div className="template-variable-editor"><div><strong>Personalization variables</strong><button type="button" disabled={!canEdit} onClick={addVariable}><Plus size={14}/> Add variable</button></div>{variables.map((variable, index) => <div className="template-variable-row" key={index}><label className="template-field">Key<input className="admin-input" disabled={!canEdit} value={variable.key} onChange={(event) => updateVariable(index, { key: event.target.value })} /></label><label className="template-field">Label<input className="admin-input" disabled={!canEdit} value={variable.label} onChange={(event) => updateVariable(index, { label: event.target.value })} /></label><label className="template-required"><input type="checkbox" disabled={!canEdit} checked={variable.required} onChange={(event) => updateVariable(index, { required: event.target.checked })}/> Required at send time</label><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={!canEdit} aria-label={`Remove ${variable.label} variable`} onClick={() => setVariables((current) => current.filter((_, i) => i !== index))}>Remove</button></div>)}</div>
          <div className="template-editor-bar"><div className="template-mode-tabs"><button type="button" className={editorMode === 'visual' ? 'selected' : ''} disabled={!canEdit || (!visualSupported && editorMode !== 'html')} title={!visualSupported ? 'This HTML contains elements that cannot be represented by the visual blocks.' : undefined} onClick={switchToVisual}><Blocks size={15}/> Visual blocks</button><button type="button" className={editorMode === 'html' ? 'selected' : ''} disabled={!canEdit} onClick={switchToHtml}><Code2 size={15}/> HTML source</button></div>{editorMode === 'visual' && <div className="template-add-actions"><button type="button" disabled={!canEdit} onClick={() => addBlock('heading')}>+ Heading</button><button type="button" disabled={!canEdit} onClick={() => addBlock('paragraph')}>+ Text</button><button type="button" disabled={!canEdit} onClick={() => addBlock('button')}>+ Button</button><button type="button" disabled={!canEdit} onClick={() => addBlock('image')}>+ Image</button><button type="button" disabled={!canEdit} onClick={() => addBlock('divider')}>+ Divider</button></div>}</div>
          {editorMode === 'visual' ? <div className="template-block-list">{blocks.map((block, index) => <div className="template-block" key={`${index}-${block.type}`}><div className="template-block-label">{block.type}<button type="button" disabled={!canEdit || blocks.length < 2} onClick={() => removeBlock(index)} aria-label={`Remove ${block.type} block`}>Remove</button></div>{block.type !== 'divider' && <textarea className="admin-input" disabled={!canEdit} rows={block.type === 'paragraph' ? 3 : 1} value={block.text} aria-label={block.type === 'image' ? 'Image alt text' : `${block.type} text`} onChange={(event) => updateBlock(index, { text: event.target.value })}/>}{['button','image'].includes(block.type) && <label className="template-field">{block.type === 'image' ? 'Image URL' : 'Button URL'}<input className="admin-input" disabled={!canEdit} value={block.href ?? ''} onChange={(event) => updateBlock(index, { href: event.target.value })}/></label>}{block.type === 'image' && <div className="template-image-block-actions">{block.href && <EmailImageThumb src={block.href.replace(/\{\{\s*brandLogoUrl\s*\}\}/g, logoForPreview)} />}<button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={!canEdit} onClick={() => setLibraryTarget({ kind: 'block', index })}><ImagePlus size={14}/> Choose or upload image</button>{block.href !== LOGO_PLACEHOLDER && <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={!canEdit} onClick={() => updateBlock(index, { href: LOGO_PLACEHOLDER, text: block.text || 'OrbitaHR' })}>Use brand logo</button>}</div>}</div>)}</div> : <label className="template-field"><span className="template-html-label">HTML source{canEdit && <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={(event) => { event.preventDefault(); setLibraryTarget({ kind: 'html' }); }}><ImagePlus size={14}/> Insert image</button>}</span><textarea ref={htmlSourceRef} className="admin-input template-html-source" disabled={!canEdit} value={htmlBody} onChange={(event) => setHtmlBody(event.target.value)} rows={16} spellCheck={false}/><small>Scripts, forms, event handlers, and unsafe links are removed when saved. Switch to Visual blocks only if this HTML uses supported headings, paragraphs, buttons, images, and dividers.</small></label>}
          <div className="template-token-note"><strong>Use template variables:</strong> {variables.length ? variables.map((variable) => <code key={variable.key}>{`{{${variable.key}}}`}</code>) : 'Add a variable above to personalize the message.'} Values marked required must be entered before sending. <code>{'{{brandLogoUrl}}'}</code> is filled in automatically with the brand logo.</div>
          <div className="template-actions">{canEdit && <button type="button" className="admin-btn admin-btn-primary" onClick={() => void save()} disabled={busy || !canEdit}><Save size={15}/>{busy ? 'Saving…' : 'Save draft'}</button>}{activeTemplate?.status !== 'PUBLISHED' && canPublish && <button type="button" className="admin-btn admin-btn-secondary" onClick={() => void publish()} disabled={busy || !activeTemplate}><Upload size={15}/> Publish</button>}{activeTemplate && canArchive && <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void archive()} disabled={busy}><Archive size={15}/> Archive</button>}</div>
          {activeTemplate?.status === 'PUBLISHED' && canSend && <div className="template-send-box"><h3><Send size={16}/> Send this template</h3><p>One recipient per send. Marketing Hub handles bulk email.</p><div className="template-send-fields"><label className="template-field">Recipient email<input className="admin-input" type="email" required value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="person@example.com"/></label>{activeTemplate.variables.map((variable) => <label className="template-field" key={variable.key}>{variable.label || variable.key}{variable.required && <span aria-hidden="true"> · required</span>}<input className="admin-input" required={Boolean(variable.required)} value={sendVariables[variable.key] ?? ''} onChange={(event) => setSendVariables((current) => ({ ...current, [variable.key]: event.target.value }))} /></label>)}</div><button type="button" className="admin-btn admin-btn-primary" onClick={() => void send()} disabled={busy || !recipient.trim() || variables.some((variable) => variable.required && !sendVariables[variable.key]?.trim())}><Send size={15}/>{busy ? 'Sending…' : 'Send email'}</button></div>}
        </div>
      </section>
    </div>
    {showPreview && <dialog ref={previewDialogRef} className="template-preview-modal" aria-labelledby="email-preview-title" onCancel={() => setShowPreview(false)} onClick={(event) => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) setShowPreview(false); } }}>
      <div className="admin-modal-header"><div><h2 id="email-preview-title" className="admin-modal-title">Email preview</h2><p className="template-preview-subject">{subject || 'Email subject'}</p></div><button type="button" className="admin-modal-close" aria-label="Close email preview" onClick={() => setShowPreview(false)} autoFocus><X size={18}/></button></div>
      <iframe title="Email preview" sandbox="" srcDoc={safePreview}/>
    </dialog>}
    <EmailImageLibrary open={libraryTarget !== null} canUpload={canUpload} onClose={() => setLibraryTarget(null)} onSelect={insertImage} />
  </div>;
}
