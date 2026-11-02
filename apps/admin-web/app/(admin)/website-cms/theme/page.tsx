'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Palette, Save, Send } from 'lucide-react';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
import { CmsThemeFields } from '@/components/cms-theme-fields';
import { api, type CmsSiteThemeSettings } from '@/lib/api';
import { DEFAULT_CMS_THEME, normalizeCmsTheme, type CmsTheme } from '@/lib/cms-theme';

export default function CmsThemePage() {
  const [settings, setSettings] = useState<CmsSiteThemeSettings | null>(null);
  const [theme, setTheme] = useState<CmsTheme>(DEFAULT_CMS_THEME);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const current = await api.getCmsSiteTheme();
      setSettings(current);
      setTheme(normalizeCmsTheme(current.theme));
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load().catch((reason: Error) => setError(reason.message)); }, [load]);

  const dirty = Boolean(settings && JSON.stringify(theme) !== JSON.stringify(normalizeCmsTheme(settings.theme)));
  function updateTheme(update: (value: CmsTheme) => void) {
    setTheme((current) => { const next = structuredClone(current); update(next); return next; });
  }

  async function saveDraft() {
    if (!settings || busy || !dirty) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await api.saveCmsSiteThemeDraft(settings.draftVersion, theme);
      setSettings(saved); setTheme(normalizeCmsTheme(saved.theme)); setMessage(`Theme draft saved as version ${saved.draftVersion}. It is not live until published.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save the theme draft.'); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!settings || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const current = dirty ? await api.saveCmsSiteThemeDraft(settings.draftVersion, theme) : settings;
      const published = await api.publishCmsSiteTheme(current.draftVersion);
      setSettings(published); setTheme(normalizeCmsTheme(published.theme)); setMessage(`Site-wide theme version ${published.publishedVersion} is published.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not publish the theme.'); }
    finally { setBusy(false); }
  }

  async function restore(version: number) {
    if (!settings || busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await api.restoreCmsSiteSettings('theme', version, settings.draftVersion); await load(); setMessage(`Restored revision ${version} as a new draft. Published content is unchanged.`); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Restore failed'); }
    finally { setBusy(false); }
  }

  return <div>
    <header className="admin-page-header"><div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Manage versioned CMS settings and publishing.</p></div></header>
    <CmsWorkspaceNav />
    <section className="admin-card cms-theme-workspace">
      <div className="admin-card-header cms-editor-header"><div className="cms-editor-title-block"><span className="admin-card-title"><Palette size={20} aria-hidden="true" /> <span>Design &amp; theme</span></span><span className="cms-editor-route">Global settings · Draft v{settings?.draftVersion ?? '—'} · {settings?.publishedVersion ? `Live v${settings.publishedVersion}` : 'Not published yet'}</span></div><div className="cms-actions"><span className={`cms-save-indicator${dirty ? ' unsaved' : ''}`} role="status"><i />{dirty ? 'Unsaved changes' : 'Saved'}</span><button className="admin-btn admin-btn-ghost" type="button" disabled={busy || loading || !dirty} onClick={() => void saveDraft()}><Save size={15} /> Save draft</button><button className="admin-btn admin-btn-primary" type="button" disabled={busy || loading || !settings} onClick={() => void publish()}><Send size={15} /> {busy ? 'Saving…' : 'Publish site theme'}</button></div></div>
      <div className="admin-card-body cms-form cms-theme-form">
        <p className="cms-theme-intro">Legacy theme settings are stored and versioned here. Existing website layouts, colors, typography, animations, and interactions stay controlled by code and are not overridden by these settings.</p>
        {message && <div className="cms-notice success" role="status"><Check size={15} />{message}</div>}
        {error && <div className="cms-theme-error" role="alert"><div><strong>Theme settings couldn’t load</strong><p>{error}</p></div><button className="admin-btn admin-btn-ghost" type="button" disabled={loading} onClick={() => { setLoading(true); void load().catch((reason: Error) => setError(reason.message)); }}>Try again</button></div>}
        {loading && !error && <div className="cms-theme-loading" role="status"><span className="admin-spinner" /> Loading global theme…</div>}
        {settings && <>
          <CmsThemeFields theme={theme} onChange={updateTheme} />
          <section className="cms-form-section cms-history-panel"><div className="cms-panel-heading"><div><span className="cms-panel-kicker">VERSION CONTROL</span><h2>Theme revisions</h2><p>Saved drafts are retained. Publishing updates the global live snapshot.</p></div></div>{settings.revisions?.map((revision) => <div className="cms-revision-row" key={revision.id}><span><strong>Version {revision.version}{revision.version === settings.publishedVersion ? ' · Published' : ''}</strong><small>{revision.changeNote || 'Saved theme'} · {new Date(revision.createdAt).toLocaleString()}</small></span><button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => void restore(revision.version)}>Restore as draft</button></div>)}</section>
        </>}
      </div>
    </section>
  </div>;
}
