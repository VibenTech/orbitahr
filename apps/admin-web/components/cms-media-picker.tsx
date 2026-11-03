'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, type CmsMediaAsset } from '@/lib/api';
import { Search } from 'lucide-react';

export function CmsMediaPicker({ onSelect, onClose }: { onSelect: (asset: CmsMediaAsset) => void; onClose: () => void }) {
  const [assets, setAssets] = useState<CmsMediaAsset[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { void api.getCmsMedia().then(setAssets).catch((e: Error) => setError(e.message)); }, []);

  async function search(event: FormEvent) {
    event.preventDefault();
    try { setAssets(await api.getCmsMedia(query)); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not search media'); }
  }

  return <div className="cms-preview-overlay" role="dialog" aria-modal="true" aria-label="Choose media"><div className="cms-media-picker-window"><header className="cms-preview-toolbar"><div><strong>Choose an image</strong><span>Select an image from your website media library.</span></div><button className="admin-btn admin-btn-ghost" type="button" onClick={onClose}>Close</button></header><form className="cms-media-search" onSubmit={(e) => void search(e)}><Search size={16} /><input className="admin-input" aria-label="Search media" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search file names and alt text" /><button className="admin-btn admin-btn-ghost" type="submit">Search</button></form>{error && <div className="cms-notice error" role="alert">{error}</div>}{assets.length ? <div className="cms-media-grid cms-media-picker-grid">{assets.map((asset) => <button className="cms-media-picker-item" type="button" key={asset.id} onClick={() => onSelect(asset)}><img src={asset.previewUrl ?? asset.url} alt="" loading="lazy" /><span><strong>{asset.filename}</strong><small>{asset.altText || 'No alt text'}</small></span></button>)}</div> : !error && <p className="cms-empty">No images found. Upload one in the Media tab first.</p>}</div></div>;
}
