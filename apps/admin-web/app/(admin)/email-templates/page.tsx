'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type EmailTemplate } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import { FileText, Plus, Save, Send, Eye, Code2, Blocks, RefreshCw, Archive, Upload } from 'lucide-react';
import { blocksToHtml, htmlToBlocks, type EmailTemplateBlock } from '@/lib/email-template-editor';

type Block = EmailTemplateBlock;
type Variable = { key: string; label: string; required: boolean };
const starterBlocks: Block[] = [
  { type: 'heading', text: 'Hello {{name}},' },
  { type: 'paragraph', text: 'Write your message here. You can use approved variables such as {{name}} and {{tenantName}}.' },
  { type: 'button', text: 'Open workspace', href: 'https://orbitahr.app' },
];
const defaultVariables: Variable[] = [
  { key: 'name', label: 'Recipient name', required: false },
  { key: 'tenantName', label: 'Tenant name', required: false },
];

export default function EmailTemplatesPage() {
  const canView = useHasPlatformPermission('templates.view');
  const canManage = useHasPlatformPermission('templates.manage');
  const canPublish = useHasPlatformPermission('templates.publish');
  const canSend = useHasPlatformPermission('templates.send');
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedId, setSelectedId] = useState('');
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
  const activeTemplate = templates.find((template) => template.id === selectedId);
  const canEdit = canManage;

  useEffect(() => { if (canView) void load(); else setLoading(false); }, [canView]);
  const safePreview = useMemo(() => htmlBody.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ''), [htmlBody]);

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
  function switchToHtml() { setHtmlBody(blocksToHtml(blocks)); setEditorMode('html'); }
  function switchToVisual() {
    const parsed = htmlToBlocks(htmlBody);
    if (!parsed) { setVisualSupported(false); setNotice({ kind: 'error', text: 'This HTML uses structures the visual editor cannot represent. Its content is preserved in HTML mode.' }); return; }
    commitBlocks(parsed); setEditorMode('visual'); setNotice(null);
  }
  function updateVariable(index: number, patch: Partial<Variable>) { setVariables((current) => current.map((variable, i) => i === index ? { ...variable, ...patch } : variable)); }
  function addVariable() { setVariables((current) => [...current, { key: `field${current.length + 1}`, label: 'New field', required: false }]); }

  if (!canView) return <div className="admin-page-container"><div className="admin-empty">You don’t have permission to view email templates.</div></div>;
  return <div className="admin-page-container">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Email Templates</h1><p className="admin-page-sub">Create reusable platform emails, preview them, and send to one recipient. Bulk sends stay in Marketing Hub.</p></div>{canManage && <button type="button" className="admin-btn admin-btn-primary" onClick={startNew}><Plus size={16}/> New template</button>}</div>
    {notice && <div role="status" className={notice.kind === 'error' ? 'admin-alert-error' : 'admin-alert-success'}>{notice.text}</div>}
    <div className="template-workspace">
      <aside className="admin-card template-list"><div className="admin-card-header"><span className="admin-card-title">Templates</span><span>{templates.length}</span></div>{loading ? <div className="admin-empty"><RefreshCw className="admin-spin" size={15}/> Loading…</div> : templates.length ? templates.map((template) => <button key={template.id} type="button" className={`template-list-item${selectedId === template.id ? ' active' : ''}`} onClick={() => select(template)}><span className="template-list-name"><FileText size={15}/>{template.name}</span><span className={`template-status ${template.status.toLowerCase()}`}>{template.status.toLowerCase()}</span><small>{template.category} · v{template.version}</small></button>) : <div className="admin-empty">No templates yet. Create one to get started.</div>}</aside>
      <section className="admin-card template-editor"><div className="admin-card-header"><div><div className="admin-card-title">{selectedId ? 'Edit template' : 'New template'}</div><small>{activeTemplate ? `${activeTemplate.status} · Version ${activeTemplate.version}` : 'Draft'}</small></div><div className="template-header-actions"><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" onClick={() => setShowPreview((value) => !value)}><Eye size={15}/>{showPreview ? 'Hide preview' : 'Preview'}</button>{activeTemplate?.status === 'PUBLISHED' && canManage && <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => { setNotice({ kind: 'success', text: 'Save an edit to create a new draft revision; it will replace the currently published version when you publish.' }); setEditorMode('html'); }}><Code2 size={15}/> Edit as draft</button>}</div></div>
        <div className="admin-card-body template-form">
          <label className="template-field">Template name<input className="admin-input" disabled={!canEdit} value={name} onChange={(event) => setName(event.target.value)} maxLength={120}/></label>
          <div className="template-field-row"><label className="template-field">Category<select className="admin-input" disabled={!canEdit} value={category} onChange={(event) => setCategory(event.target.value)}><option>GENERAL</option><option>TASKS</option><option>PROJECTS</option><option>ASSETS</option><option>ASSESSMENTS</option><option>NOTIFICATIONS</option><option>ONBOARDING</option></select></label><label className="template-field">Email subject<input className="admin-input" disabled={!canEdit} value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={250}/></label></div>
          <label className="template-field">Preview text<input className="admin-input" disabled={!canEdit} value={previewText} onChange={(event) => setPreviewText(event.target.value)} maxLength={250} placeholder="Short summary shown in the inbox"/></label>
          <div className="template-variable-editor"><div><strong>Template variables</strong><button type="button" disabled={!canEdit} onClick={addVariable}><Plus size={14}/> Add variable</button></div>{variables.map((variable, index) => <div className="template-variable-row" key={`${index}-${variable.key}`}><label className="template-field">Key<input className="admin-input" disabled={!canEdit} value={variable.key} onChange={(event) => updateVariable(index, { key: event.target.value })} /></label><label className="template-field">Label<input className="admin-input" disabled={!canEdit} value={variable.label} onChange={(event) => updateVariable(index, { label: event.target.value })} /></label><label className="template-required"><input type="checkbox" disabled={!canEdit} checked={variable.required} onChange={(event) => updateVariable(index, { required: event.target.checked })}/> Required at send time</label><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={!canEdit} aria-label={`Remove ${variable.label} variable`} onClick={() => setVariables((current) => current.filter((_, i) => i !== index))}>Remove</button></div>)}</div>
          <div className="template-editor-bar"><div className="template-mode-tabs"><button type="button" className={editorMode === 'visual' ? 'selected' : ''} disabled={!canEdit || (!visualSupported && editorMode !== 'html')} title={!visualSupported ? 'This HTML contains elements that cannot be represented by the visual blocks.' : undefined} onClick={switchToVisual}><Blocks size={15}/> Visual blocks</button><button type="button" className={editorMode === 'html' ? 'selected' : ''} disabled={!canEdit} onClick={switchToHtml}><Code2 size={15}/> Constrained HTML</button></div>{editorMode === 'visual' && <div className="template-add-actions"><button type="button" disabled={!canEdit} onClick={() => addBlock('heading')}>+ Heading</button><button type="button" disabled={!canEdit} onClick={() => addBlock('paragraph')}>+ Text</button><button type="button" disabled={!canEdit} onClick={() => addBlock('button')}>+ Button</button><button type="button" disabled={!canEdit} onClick={() => addBlock('image')}>+ Image</button><button type="button" disabled={!canEdit} onClick={() => addBlock('divider')}>+ Divider</button></div>}</div>
          {editorMode === 'visual' ? <div className="template-block-list">{blocks.map((block, index) => <div className="template-block" key={`${index}-${block.type}`}><div className="template-block-label">{block.type}<button type="button" disabled={!canEdit || blocks.length < 2} onClick={() => removeBlock(index)} aria-label={`Remove ${block.type} block`}>Remove</button></div>{block.type !== 'divider' && <textarea className="admin-input" disabled={!canEdit} rows={block.type === 'paragraph' ? 3 : 1} value={block.text} aria-label={block.type === 'image' ? 'Image alt text' : `${block.type} text`} onChange={(event) => updateBlock(index, { text: event.target.value })}/>}{['button','image'].includes(block.type) && <label className="template-field">{block.type === 'image' ? 'Image URL' : 'Button URL'}<input className="admin-input" disabled={!canEdit} value={block.href ?? ''} onChange={(event) => updateBlock(index, { href: event.target.value })}/></label>}</div>)}</div> : <label className="template-field">HTML source<textarea className="admin-input template-html-source" disabled={!canEdit} value={htmlBody} onChange={(event) => setHtmlBody(event.target.value)} rows={16} spellCheck={false}/><small>Scripts, forms, event handlers, and unsafe links are removed when saved. Switch to Visual blocks only if this HTML uses supported headings, paragraphs, buttons, images, and dividers.</small></label>}
          <div className="template-token-note"><strong>Use template variables:</strong> {variables.length ? variables.map((variable) => <code key={variable.key}>{`{{${variable.key}}}`}</code>) : 'Add a variable above to personalize the message.'} Values marked required must be entered before sending.</div>
          {showPreview && <div className="template-preview"><div className="template-preview-heading"><strong>Message preview</strong><span>{subject || 'Email subject'}</span></div><iframe title="Email preview" sandbox="" srcDoc={safePreview}/></div>}
          <div className="template-actions">{canManage && <button type="button" className="admin-btn admin-btn-primary" onClick={() => void save()} disabled={busy || !canEdit}><Save size={15}/>{busy ? 'Saving…' : 'Save draft'}</button>}{activeTemplate?.status !== 'PUBLISHED' && canPublish && <button type="button" className="admin-btn admin-btn-secondary" onClick={() => void publish()} disabled={busy || !activeTemplate}><Upload size={15}/> Publish</button>}{activeTemplate && canManage && <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void archive()} disabled={busy}><Archive size={15}/> Archive</button>}</div>
          {activeTemplate?.status === 'PUBLISHED' && canSend && <div className="template-send-box"><h3><Send size={16}/> Send this template</h3><p>One recipient per send. Marketing Hub handles bulk email.</p><div className="template-send-fields"><label className="template-field">Recipient email<input className="admin-input" type="email" required value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="person@example.com"/></label>{activeTemplate.variables.map((variable) => <label className="template-field" key={variable.key}>{variable.label || variable.key}{variable.required && <span aria-hidden="true"> · required</span>}<input className="admin-input" required={Boolean(variable.required)} value={sendVariables[variable.key] ?? ''} onChange={(event) => setSendVariables((current) => ({ ...current, [variable.key]: event.target.value }))} /></label>)}</div><button type="button" className="admin-btn admin-btn-primary" onClick={() => void send()} disabled={busy || !recipient.trim() || variables.some((variable) => variable.required && !sendVariables[variable.key]?.trim())}><Send size={15}/>{busy ? 'Sending…' : 'Send email'}</button></div>}
        </div>
      </section>
    </div>
  </div>;
}
