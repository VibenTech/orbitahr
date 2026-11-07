'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Search, Upload, X } from 'lucide-react';
import { api, type CmsMediaAsset } from '@/lib/api';

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

/** Emails are opened outside this site, so image links must be absolute. */
export function absoluteImageUrl(url: string): string {
  if (typeof window === 'undefined') return url;
  return new URL(url, window.location.origin).href;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });
}

/** Upload one image file to the email image library. Returns the stored asset with an absolute URL. */
export async function uploadEmailImageFile(file: File, altText = ''): Promise<CmsMediaAsset> {
  if (!ACCEPT.split(',').includes(file.type)) throw new Error('Choose a PNG, JPEG, WebP, or GIF image.');
  if (file.size > MAX_BYTES) throw new Error('Images must be smaller than 8 MB.');
  const asset = await api.uploadEmailImage({ filename: file.name, dataUrl: await readAsDataUrl(file), altText: altText || file.name.replace(/\.[^.]+$/, '') });
  return { ...asset, url: absoluteImageUrl(asset.url) };
}

/** Hidden file input + button that uploads an image and hands back its URL. */
export function UploadImageButton({ label, disabled, onUploaded, onError, className = 'admin-btn admin-btn-secondary admin-btn-sm' }: {
  label: string; disabled?: boolean; className?: string;
  onUploaded: (asset: CmsMediaAsset) => void; onError: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return <>
    <input ref={input} type="file" accept={ACCEPT} hidden onChange={async (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      setBusy(true);
      try { onUploaded(await uploadEmailImageFile(file)); }
      catch (error) { onError(error instanceof Error ? error.message : 'Upload failed.'); }
      finally { setBusy(false); }
    }} />
    <button type="button" className={className} disabled={disabled || busy} onClick={() => input.current?.click()}>
      {busy ? <RefreshCw size={14} className="admin-spin" /> : <Upload size={14} />}{busy ? 'Uploading…' : label}
    </button>
  </>;
}

/** Small preview of an email image (external URLs, so next/image optimisation doesn't apply). */
export function EmailImageThumb({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="template-image-thumb"><img src={src} alt="" /></span>;
}

/** Modal listing uploaded images; pick one or upload a new one. */
export function EmailImageLibrary({ open, canUpload, onClose, onSelect }: {
  open: boolean; canUpload: boolean;
  onClose: () => void; onSelect: (image: { url: string; alt: string }) => void;
}) {
  const [images, setImages] = useState<CmsMediaAsset[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true); setError(null);
      api.getEmailImages(query.trim())
        .then((rows) => { if (!cancelled) setImages(rows); })
        .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load images.'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, query ? 250 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const choose = (asset: CmsMediaAsset) => onSelect({ url: absoluteImageUrl(asset.url), alt: asset.altText || asset.filename });

  return <div className="admin-modal-overlay" onClick={onClose}>
    <div className="admin-modal template-image-modal" role="dialog" aria-modal="true" aria-labelledby="email-image-library-title" onClick={(event) => event.stopPropagation()}>
      <div className="admin-modal-header">
        <div><div id="email-image-library-title" className="admin-modal-title">Image library</div><div className="template-image-modal-sub">Images are public so email clients can display them.</div></div>
        <button type="button" className="admin-modal-close" onClick={onClose} aria-label="Close image library"><X size={16} /></button>
      </div>
      <div className="admin-modal-body">
        <div className="template-image-toolbar">
          <label className="template-image-search"><Search size={14} aria-hidden="true" /><input className="admin-input" placeholder="Search images" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          {canUpload && <UploadImageButton label="Upload image" className="admin-btn admin-btn-primary admin-btn-sm" onUploaded={choose} onError={setError} />}
        </div>
        {error && <div role="alert" className="admin-alert-error">{error}</div>}
        {loading ? <div className="admin-empty"><RefreshCw size={15} className="admin-spin" /> Loading images…</div>
          : images.length ? <div className="template-image-grid">{images.map((image) => (
            <button key={image.id} type="button" className="template-image-tile" onClick={() => choose(image)} title={image.filename}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.altText || image.filename} loading="lazy" />
              <span>{image.filename}</span>
            </button>
          ))}</div>
          : <div className="admin-empty"><ImagePlus size={18} /> {query ? 'No images match your search.' : 'No images yet. Upload one to use it in your emails.'}</div>}
      </div>
    </div>
  </div>;
}
