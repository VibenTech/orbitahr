'use client';

import { useEffect, useState } from 'react';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
import { CmsConfirmDialog } from '@/components/cms-confirm-dialog';
import { api, type CmsMediaAsset } from '@/lib/api';
import { Copy, ImagePlus, RefreshCw, Search, Trash2, Upload } from 'lucide-react';

export default function CmsMediaPage() {
  const [assets, setAssets] = useState<CmsMediaAsset[]>([]);
  const [query, setQuery] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAlt, setUploadAlt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pendingDelete, setPendingDelete] = useState<CmsMediaAsset | null>(null);

  async function refresh(search = query) { setAssets(await api.getCmsMedia(search)); }
  useEffect(() => { void refresh('').catch((e: Error) => setError(e.message)); }, []);

  async function upload() {
    if (!uploadFile || busy) return;
    if (uploadFile.size > 8 * 1024 * 1024) { setError('Images must be smaller than 8 MB.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this file')); reader.onerror = () => reject(new Error('Could not read this file')); reader.readAsDataURL(uploadFile); });
      const asset = await api.uploadCmsMedia({ filename: uploadFile.name, dataUrl, altText: uploadAlt });
      setAssets((current) => [asset, ...current]); setUploadFile(null); setUploadAlt(''); setMessage('Image uploaded. Copy its URL or add it from the page editor.');
      const input = document.getElementById('cms-media-file') as HTMLInputElement | null; if (input) input.value = '';
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not upload this image'); }
    finally { setBusy(false); }
  }

  async function updateAlt(asset: CmsMediaAsset, altText: string) {
    try { const updated = await api.updateCmsMedia(asset.id, altText); setAssets((current) => current.map((item) => item.id === asset.id ? updated : item)); setMessage('Alt text saved.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save alt text'); }
  }

  async function remove(asset: CmsMediaAsset) {
    try { await api.deleteCmsMedia(asset.id); setAssets((current) => current.filter((item) => item.id !== asset.id)); setMessage('Image deleted.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete this image'); }
  }

  return <div>
    <header className="admin-page-header"><div><h1 className="admin-page-title">Website CMS</h1><p className="admin-page-sub">Upload and manage reusable website images with accessible alt text.</p></div></header>
    <CmsWorkspaceNav />
    <section className="admin-card cms-media-upload"><div className="admin-card-header"><div><span className="admin-card-title">Upload image</span><p className="cms-field-help">PNG, JPEG, WebP, or GIF · up to 8 MB. Uploaded files are checked against their actual image signature.</p></div><ImagePlus size={20} /></div><div className="admin-card-body cms-form"><div className="cms-grid-2"><div className="cms-field"><label htmlFor="cms-media-file">Choose image</label><input id="cms-media-file" className="admin-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} /></div><div className="cms-field"><label htmlFor="cms-media-alt">Alt text</label><input id="cms-media-alt" className="admin-input" maxLength={300} value={uploadAlt} onChange={(e) => setUploadAlt(e.target.value)} placeholder="Describe the image for people using screen readers" /></div></div><button className="admin-btn admin-btn-primary" type="button" disabled={!uploadFile || busy} onClick={() => void upload()}><Upload size={15} />{busy ? 'Uploading…' : 'Upload image'}</button></div></section>
    <section className="admin-card cms-media-library"><div className="admin-card-header"><span className="admin-card-title">Media library</span><button className="admin-btn admin-btn-ghost" type="button" onClick={() => void refresh().catch((e: Error) => setError(e.message))}><RefreshCw size={14} /> Refresh</button></div><div className="admin-card-body"><form className="cms-media-search" onSubmit={(e) => { e.preventDefault(); void refresh().catch((err: Error) => setError(err.message)); }}><Search size={16} /><input className="admin-input" aria-label="Search media" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search file names and alt text" /><button className="admin-btn admin-btn-ghost" type="submit">Search</button></form>{message && <div className="cms-notice success" role="status">{message}</div>}{error && <div className="cms-notice error" role="alert">{error}</div>}
      {assets.length ? <div className="cms-media-grid">{assets.map((asset) => <article className="cms-media-card" key={asset.id}><img src={asset.previewUrl ?? asset.url} alt={asset.altText} loading="lazy" /><div className="cms-media-card-body"><strong title={asset.filename}>{asset.filename}</strong><small>{asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(0)} KB</small><label className="cms-field"><span>Alt text</span><input className="admin-input" maxLength={300} value={asset.altText} onChange={(e) => setAssets((current) => current.map((item) => item.id === asset.id ? { ...item, altText: e.target.value } : item))} onBlur={(e) => void updateAlt(asset, e.target.value)} /></label><div className="cms-media-actions"><button className="admin-btn admin-btn-ghost" type="button" onClick={() => void navigator.clipboard.writeText(new URL(asset.url, window.location.origin).toString()).then(() => setMessage('Image URL copied.')).catch(() => setError('Could not copy image URL.'))}><Copy size={14} /> Copy URL</button><button className="admin-btn admin-btn-ghost" type="button" aria-label={`Delete ${asset.filename}`} onClick={() => setPendingDelete(asset)}><Trash2 size={14} /></button></div></div></article>)}</div> : <p className="cms-empty">No images found.</p>}
    </div></section>
    {pendingDelete && <CmsConfirmDialog title="Delete this image?" description={`${pendingDelete.filename} will be removed from the media library. Images currently used by a page or post are protected.`} confirmLabel="Delete image" destructive onCancel={() => setPendingDelete(null)} onConfirm={() => { const asset = pendingDelete; setPendingDelete(null); void remove(asset); }} />}
  </div>;
}
