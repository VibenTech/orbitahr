'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LoaderCircle, Search, X } from 'lucide-react';
export function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [version, setVersion] = useState(0);
  const reload = useCallback(() => { setLoading(true); setVersion((value) => value + 1); }, []);
  useEffect(() => { let cancelled = false; loader().then((value) => { if (!cancelled) { setData(value); setError(''); } }).catch((reason) => { if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not load data'); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; }; }, [loader, version]);
  return { data, error, loading, reload };
}
export function Modal({ title, subtitle, children, onClose, wide = false }: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { dialog?.close(); document.body.style.overflow = overflow; }; }, []);
  return <dialog ref={ref} className={`growth-modal${wide ? ' growth-modal-wide' : ''}`} aria-labelledby="growth-modal-title" onCancel={onClose} onClick={(event) => { if (event.target !== event.currentTarget) return; const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); }}><div className="growth-modal-heading"><div><h2 id="growth-modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" aria-label="Close dialog" onClick={onClose}><X size={18}/></button></div><div className="growth-modal-body">{children}</div></dialog>;
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) { return <label className="growth-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
export function Empty({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) { return <div className="growth-empty"><strong>{title}</strong>{detail && <p>{detail}</p>}{children}</div>; }
export function Loading() { return <div className="growth-loading" role="status"><LoaderCircle size={18} className="admin-spin"/> Loading workspace…</div>; }
export function Badge({ value }: { value: string }) { return <span className={`growth-badge growth-badge-${value.toLowerCase()}`}>{value.toLowerCase().replaceAll('_', ' ')}</span>; }
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) { return <div className="growth-search"><Search size={16} aria-hidden="true"/><input className="admin-input" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder}/></div>; }
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong';
export function dateTime(value: string | null | undefined) { return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
export function localInput(value: string | null | undefined) { if (!value) return ''; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
export function Notice({ text, error = false }: { text: string; error?: boolean }) { return text ? <div role={error ? 'alert' : 'status'} className={error ? 'admin-alert-error' : 'admin-alert-success'}>{text}</div> : null; }
