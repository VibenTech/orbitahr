'use client';
import { useEffect, useState, useCallback } from 'react';
import { CmsWorkspaceNav } from '@/components/cms-workspace-nav';
type Target = {
    target: string;
    title: string;
    version: number;
    publishedVersion: number | null;
};
interface State {
    role: 'OWNER' | 'EDITOR' | 'PUBLISHER';
    targets: Target[];
    reviews: any[];
    jobs: any[];
    deliveries: any[];
    events: any[];
    redirects: any[];
    admins: any[];
}
async function call(path = '', method = 'GET', body?: unknown) {
    const r = await fetch(`/api/platform/cms/governance${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok)
        throw new Error(data.error ?? data.message ?? 'Request failed');
    return data.data;
}
export default function PublishingPage() {
    const [state, setState] = useState<State | null>(null), [target, setTarget] = useState(''), [note, setNote] = useState(''), [dueAt, setDueAt] = useState(''), [source, setSource] = useState(''), [destination, setDestination] = useState(''), [statusCode, setStatusCode] = useState(308), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    const load = useCallback(async () => { const value = await call(); setState(value); setTarget(current => current || value.targets[0]?.target || ''); }, []);
    useEffect(() => { void load().catch(e => setError(e.message)); }, [load]);
    const selected = state?.targets.find(t => t.target === target), review = state?.reviews.find(r => r.target === target), publisher = state?.role === 'OWNER' || state?.role === 'PUBLISHER';
    async function run(fn: () => Promise<unknown>, success: string) {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await fn();
            await load();
            setMessage(success);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Request failed');
        }
        finally {
            setBusy(false);
        }
    }
    async function publish() {
        if (!selected)
            return;
        const [kind, id] = selected.target.split(':');
        const path = kind === 'page' ? `pages/${id}` : kind === 'blog' ? `blog/posts/${id}` : kind;
        const r = await fetch(`/api/platform/cms/${path}/publish`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expectedVersion: selected.version }) });
        const value = await r.json();
        if (!r.ok)
            throw new Error(value.error ?? 'Publication failed');
    }
    return <div><div className="admin-page-header"><div><h1 className="admin-page-title">Publishing</h1><p className="admin-page-sub">Review drafts, schedule publication, and track delivery.</p></div><button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => void run(load, 'Status refreshed')}>Refresh</button></div><CmsWorkspaceNav />
 {error && <div className="cms-notice error" role="alert">{error}</div>}{message && <div className="cms-notice success" role="status">{message}</div>}
 {state && <><p className="cms-field-help">Your CMS role: {state.role}. All times below use your browser timezone. Website layout and styling stay controlled by code.</p>
 <section className="admin-card"><div className="admin-card-body cms-form"><h2 className="cms-subheading">Review & publication</h2><label className="cms-field">Content<select className="admin-input" value={target} onChange={e => setTarget(e.target.value)}>{state.targets.map(t => <option key={t.target} value={t.target}>{t.title} · draft v{t.version}</option>)}</select></label>
 <p>Draft v{selected?.version} · Published v{selected?.publishedVersion ?? '—'} · Review: {review?.version === selected?.version ? review.state : 'Not submitted'}</p>
 <label className="cms-field">Review note<textarea className="admin-input" maxLength={1000} value={note} onChange={e => setNote(e.target.value)}/></label>
 <div className="cms-actions">{state.role !== 'PUBLISHER' && <button className="admin-btn admin-btn-ghost" disabled={busy || !selected} onClick={() => void run(() => call('/review', 'POST', { target, version: selected?.version, decision: 'submit', note }), 'Submitted for review')}>Submit for review</button>}{publisher && <><button className="admin-btn admin-btn-ghost" disabled={busy || review?.state !== 'IN_REVIEW' || review?.version !== selected?.version} onClick={() => void run(() => call('/review', 'POST', { target, version: selected?.version, decision: 'approve', note }), 'Version approved')}>Approve</button><button className="admin-btn admin-btn-ghost" disabled={busy || review?.state !== 'IN_REVIEW'} onClick={() => void run(() => call('/review', 'POST', { target, version: selected?.version, decision: 'reject', note }), 'Changes requested')}>Request changes</button><button className="admin-btn admin-btn-primary" disabled={busy || !selected || (state.role === 'PUBLISHER' && (review?.state !== 'APPROVED' || review.version !== selected.version))} onClick={() => void run(publish, 'Published. Cache delivery is tracked separately below.')}>Publish approved version</button></>}</div>
 {publisher && <div className="cms-grid-2"><label className="cms-field">Publish at (local time)<input className="admin-input" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)}/></label><button className="admin-btn admin-btn-ghost" disabled={busy || !dueAt || review?.state !== 'APPROVED' || review?.version !== selected?.version} onClick={() => void run(() => call('/schedule', 'POST', { target, version: selected?.version, dueAt: new Date(dueAt).toISOString() }), 'Scheduled approved version')}>Schedule approved version</button></div>}
 </div></section>
 <section className="admin-card"><div className="admin-card-body"><h2 className="cms-subheading">Scheduled publications</h2>{!state.jobs.length && <p>No scheduled publications.</p>}{state.jobs.map(j => <div className="cms-link-editor" key={j.id}><strong>{j.target} · v{j.version} · {j.state}</strong><span>{new Date(j.dueAt).toLocaleString()}</span>{j.error && <p role="status">{j.error}</p>}{publisher && <div className="cms-actions">{j.state === 'FAILED' && <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => void run(() => call(`/jobs/${j.id}/retry`, 'POST'), 'Job queued')}>Retry</button>}{['PENDING', 'FAILED'].includes(j.state) && <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => void run(() => call(`/jobs/${j.id}/cancel`, 'POST'), 'Schedule cancelled')}>Cancel</button>}</div>}</div>)}</div></section>
 <section className="admin-card"><div className="admin-card-body"><h2 className="cms-subheading">Cache delivery</h2>{!state.deliveries.length && <p>No delivery jobs yet.</p>}{state.deliveries.map(d => <div className="cms-link-editor" key={d.id}><strong>{d.target} · v{d.version} · {d.state}</strong><span>Attempts: {d.attempts}{d.deliveredAt ? ` · Delivered ${new Date(d.deliveredAt).toLocaleString()}` : ''}</span>{d.error && <p role="status">{d.error}</p>}{publisher && d.state !== 'DELIVERED' && <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => void run(() => call(`/deliveries/${d.id}/retry`, 'POST'), 'Delivery queued')}>Retry delivery</button>}</div>)}</div></section>
 <section className="admin-card"><div className="admin-card-body cms-form"><h2 className="cms-subheading">Redirects</h2>{publisher && <form className="cms-grid-2" onSubmit={e => { e.preventDefault(); void run(() => call('/redirects', 'POST', { source, destination, statusCode }), 'Redirect added'); }}><label className="cms-field">From<input className="admin-input" required placeholder="/old-page" value={source} onChange={e => setSource(e.target.value)}/></label><label className="cms-field">To<input className="admin-input" required placeholder="/new-page" value={destination} onChange={e => setDestination(e.target.value)}/></label><label className="cms-field">HTTP status<select className="admin-input" value={statusCode} onChange={e => setStatusCode(Number(e.target.value))}>{[301, 302, 307, 308].map(code => <option key={code}>{code}</option>)}</select></label><button className="admin-btn admin-btn-ghost" disabled={busy}>Add redirect</button></form>}{state.redirects.map(r => <div className="cms-link-editor" key={r.id}><span>{r.source} → {r.destination} ({r.statusCode})</span>{publisher && <button className="admin-btn admin-btn-ghost" disabled={busy} onClick={() => void run(() => call(`/redirects/${r.id}`, 'DELETE'), 'Redirect removed')}>Remove redirect</button>}</div>)}</div></section>
 {state.role === 'OWNER' && <section className="admin-card"><div className="admin-card-body"><h2 className="cms-subheading">CMS access</h2>{state.admins.map(a => <label className="cms-field" key={a.id}>{a.name} · {a.email}{!a.isActive ? ' (inactive)' : ''}<select className="admin-input" disabled={busy} value={a.cmsRole} onChange={e => void run(() => call(`/roles/${a.id}`, 'PUT', { role: e.target.value }), 'CMS role updated')}>{['OWNER', 'EDITOR', 'PUBLISHER'].map(role => <option key={role}>{role}</option>)}</select></label>)}</div></section>}
 <section className="admin-card"><div className="admin-card-body"><h2 className="cms-subheading">Activity history</h2>{state.events.map(e => <div className="cms-link-editor" key={e.id}><strong>{e.action} · {e.target}{e.version ? ` · v${e.version}` : ''}</strong><span>{new Date(e.createdAt).toLocaleString()} · {e.actorId ?? 'System'}</span>{e.note && <p>{e.note}</p>}</div>)}</div></section>
 </>}
 </div>;
}
