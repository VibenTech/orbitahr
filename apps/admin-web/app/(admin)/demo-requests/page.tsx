'use client';

import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useCallback, useEffect, useState } from 'react';
import { api, type DemoRequest } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, ChevronDown, Loader2, Mail, Phone, RefreshCw, Search } from 'lucide-react';
import { ConvertModal } from './convert-modal';

const STATUSES = [
  { value: 'NEW', label: 'New', badge: 'badge-demo-new' },
  { value: 'CONTACTED', label: 'Contacted', badge: 'badge-demo-contacted' },
  { value: 'APPROVED', label: 'Approved', badge: 'badge-demo-scheduled' },
  { value: 'CONVERTED', label: 'Converted', badge: 'badge-demo-converted' },
  { value: 'REJECTED', label: 'Rejected', badge: 'badge-demo-rejected' },
] as const;
const LIMIT = 20;
const message = (reason: unknown, fallback: string) => reason instanceof Error ? reason.message : fallback;

function DemoRow({ request, onStatusChange, onConvert, onResend }: { request: DemoRequest; onStatusChange: (id: string, status: string) => Promise<void>; onConvert: (request: DemoRequest) => void; onResend: (request: DemoRequest) => Promise<void> }) {
  const canUpdate = useHasPlatformPermission('demo_requests.update'), canResend = useHasPlatformPermission('demo_requests.resend_confirmation'), canConvert = useHasPlatformPermission('demo_requests.convert');
  const [expanded, setExpanded] = useState(false), [updating, setUpdating] = useState(false), [resending, setResending] = useState(false);
  const status = STATUSES.find((item) => item.value === request.status) || STATUSES[0];
  const canAct = !['CONVERTED', 'REJECTED'].includes(request.status);
  const date = new Date(request.createdAt);
  return <article className={`demo-request-item${expanded ? ' is-expanded' : ''}`}>
    <div className="demo-request-row">
      <div className="demo-request-company"><span className="demo-request-avatar" aria-hidden="true"><Building2 size={18}/></span><div><h2>{request.companyName}</h2><small>{request.companySize ? `${request.companySize} employees` : 'Company size not provided'}</small></div></div>
      <div className="demo-request-contact"><strong>{request.contactName}</strong><a href={`mailto:${request.email}`} title={request.email}>{request.email}</a></div>
      <time className="demo-request-date" dateTime={request.createdAt} title={date.toLocaleString()}>{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time>
      <div className="demo-request-status">{canAct && canUpdate ? <label><span className="demo-request-sr-only">Status for {request.companyName}</span><select className={`admin-input ${status.badge}`} value={request.status} disabled={updating} onChange={async (event) => { setUpdating(true); try { await onStatusChange(request.id, event.target.value); } finally { setUpdating(false); } }}>{STATUSES.filter((item) => item.value !== 'CONVERTED').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label> : <span className={`admin-badge ${status.badge}`}>{status.label}</span>}</div>
      <div className="demo-request-controls"><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm demo-details-toggle" aria-expanded={expanded} aria-controls={`demo-details-${request.id}`} onClick={() => setExpanded(!expanded)}>Details <ChevronDown size={14}/></button>{canResend && <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm demo-icon-button" disabled={resending} aria-label={`Resend confirmation to ${request.contactName}`} title="Resend confirmation email" onClick={async () => { setResending(true); try { await onResend(request); } finally { setResending(false); } }}>{resending ? <Loader2 size={15} className="admin-spin"/> : <Mail size={15}/>}</button>}{canAct && canConvert && <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => onConvert(request)}>Convert <ArrowRight size={14}/></button>}</div>
    </div>
    {expanded && <div className="demo-request-details" id={`demo-details-${request.id}`}><div className="demo-request-detail-meta"><span><Mail size={14}/><a href={`mailto:${request.email}`}>{request.email}</a></span>{request.phone && <span><Phone size={14}/><a href={`tel:${request.phone}`}>{request.phone}</a></span>}<span>Received {date.toLocaleString()}</span></div><div className="demo-request-detail-columns"><section><h3>Prospect message</h3><p>{request.message || 'No message provided.'}</p></section><section><h3>Internal notes</h3><p>{request.notes || 'No internal notes yet.'}</p></section></div></div>}
  </article>;
}

export default function DemoRequestsPage() {
  const canView = useHasPlatformPermission('demo_requests.view');
  const [items, setItems] = useState<DemoRequest[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState(''), [search, setSearch] = useState(''), [statusFilter, setStatusFilter] = useState(''), [convertTarget, setConvertTarget] = useState<DemoRequest | null>(null), [page, setPage] = useState(1), [total, setTotal] = useState(0), [revision, setRevision] = useState(0);
  const debouncedSearch = useDebouncedValue(search);
  const fetchRequests = useCallback(() => {
    const qs = new URLSearchParams({ page: String(page), limit: String(LIMIT), ...(statusFilter ? { status: statusFilter } : {}), ...(debouncedSearch ? { q: debouncedSearch } : {}) });
    return api.get<{ data: DemoRequest[]; pagination: { total: number } }>(`/api/platform/demo-requests?${qs}`);
  }, [page, statusFilter, debouncedSearch]);
  const reload = () => { setLoading(true); setRevision((value) => value + 1); };
  useEffect(() => {
    if (!canView) return;
    let cancelled = false;
    fetchRequests().then((result) => { if (!cancelled) { setItems(result.data); setTotal(result.pagination.total); setError(''); } }).catch((reason) => { if (!cancelled) setError(message(reason, 'Failed to load demo requests.')); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [canView, fetchRequests, revision]);
  const handleStatusChange = async (id: string, status: string) => {
    setError(''); setNotice('');
    try { const updated = await api.put<DemoRequest>(`/api/platform/demo-requests/${id}`, { status }); setItems((current) => current.map((item) => item.id === id ? updated : item)); setNotice('Request status updated.'); if (statusFilter && status !== statusFilter) reload(); }
    catch (reason) { setError(message(reason, 'Could not update this request.')); }
  };
  const handleResend = async (request: DemoRequest) => {
    setError(''); setNotice('');
    try { const result = await api.resendDemoConfirmation(request.id); setNotice(result.message || 'Confirmation email sent.'); }
    catch (reason) { setError(message(reason, 'Failed to resend confirmation email.')); }
  };
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  if (!canView) return <div className="admin-page-container"><div className="admin-empty">You don’t have permission to view demo requests.</div></div>;
  return <div className="admin-page-container demo-requests-page">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Demo Requests</h1><p className="admin-page-sub">Review enquiries, follow up with prospects, and convert them into customers.</p></div><button type="button" className="admin-btn admin-btn-secondary" disabled={loading} onClick={reload}><RefreshCw size={15} className={loading ? 'admin-spin' : ''}/> Refresh</button></div>
    {error && <div className="admin-alert-error" role="alert"><AlertTriangle size={16}/>{error}</div>}{notice && <div className="admin-alert-success" role="status"><CheckCircle2 size={16}/>{notice}</div>}
    <section className="admin-card demo-requests-list" aria-label="Demo requests" aria-busy={loading}>
      <div className="demo-requests-toolbar"><div className="demo-requests-search"><Search size={16} aria-hidden="true"/><input className="admin-input" type="search" placeholder="Search company, contact, or email" aria-label="Search demo requests" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }}/></div><select className="admin-input demo-requests-filter" aria-label="Filter demo request status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); setLoading(true); }}><option value="">All statuses</option>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><span className="demo-requests-count">{total} {total === 1 ? 'request' : 'requests'}</span></div>
      <div className="demo-requests-column-labels" aria-hidden="true"><span>Company</span><span>Contact</span><span>Received</span><span>Status</span><span>Actions</span></div>
      {loading ? <div className="demo-requests-loading" role="status"><Loader2 size={17} className="admin-spin"/> Loading demo requests…</div> : !items.length ? <div className="admin-empty">{search || statusFilter ? 'No requests match your filters.' : 'No demo requests yet. Share your demo page to start receiving enquiries.'}</div> : items.map((request) => <DemoRow key={request.id} request={request} onStatusChange={handleStatusChange} onConvert={setConvertTarget} onResend={handleResend}/>)}
      <div className="demo-requests-pagination"><span>{total ? `${(page - 1) * LIMIT + 1}–${Math.min(page * LIMIT, total)} of ${total} requests` : '0 requests'}</span><div><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={page <= 1 || loading} onClick={() => { setPage(page - 1); setLoading(true); }}>Previous</button><span>Page {page} of {totalPages}</span><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={page >= totalPages || loading} onClick={() => { setPage(page + 1); setLoading(true); }}>Next</button></div></div>
    </section>
    {convertTarget && <ConvertModal demoRequest={convertTarget} onClose={() => setConvertTarget(null)} onConverted={() => { setConvertTarget(null); setNotice('Request converted to a tenant.'); reload(); }}/>}
  </div>;
}
