'use client';

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEffect, useState, useCallback, useMemo } from 'react';
import { api, type DemoRequest } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import {
  Search,
  AlertTriangle,
  Mail,
  Building2,
  User,
  Phone,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { ConvertModal } from './convert-modal';

const STATUS_BADGE: Record<DemoRequest['status'], string> = {
  NEW: 'badge-demo-new',
  CONTACTED: 'badge-demo-contacted',
  SCHEDULED: 'badge-demo-scheduled',
  CONVERTED: 'badge-demo-converted',
  REJECTED: 'badge-demo-rejected',
};

const STATUS_LABELS: Record<DemoRequest['status'], string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  SCHEDULED: 'Scheduled',
  CONVERTED: 'Converted',
  REJECTED: 'Rejected',
};

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'REJECTED', label: 'Rejected' },
];

function DemoCard({
  req,
  onStatusChange,
  onConvert,
  onResendConfirmation,
}: {
  req: DemoRequest;
  onStatusChange: (id: string, status: string) => Promise<void>;
  onConvert: (req: DemoRequest) => void;
  onResendConfirmation: (req: DemoRequest) => Promise<void>;
}) {
  const [updating, setUpdating] = useState(false);
  const [resending, setResending] = useState(false);
  const canUpdate = useHasPlatformPermission('demo_requests.update');
  const canResend = useHasPlatformPermission('demo_requests.resend_confirmation');
  const canConvert = useHasPlatformPermission('demo_requests.convert');

  const handleStatus = async (status: string) => {
    setUpdating(true);
    await onStatusChange(req.id, status);
    setUpdating(false);
  };

  const handleResend = async () => {
    setResending(true);
    await onResendConfirmation(req);
    setResending(false);
  };

  const canAct = req.status !== 'CONVERTED' && req.status !== 'REJECTED';

  return (
    <div className="admin-demo-card">
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.875rem' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
              {req.companyName}
            </span>
            <span className={`admin-badge ${STATUS_BADGE[req.status]}`}>
              {STATUS_LABELS[req.status]}
            </span>
          </div>
          <div className="admin-demo-meta" style={{ marginTop: '0.25rem' }}>
            {new Date(req.createdAt).toLocaleDateString(undefined, {
              year: 'numeric', month: 'short', day: 'numeric',
            })}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {canResend && <button
            onClick={handleResend}
            disabled={resending}
            className="admin-btn admin-btn-secondary admin-btn-sm"
            style={{ flexShrink: 0 }}
            title="Re-send confirmation email to prospect"
          >
            {resending ? <Loader2 size={12} className="admin-spin" /> : <Mail size={12} />}
            Resend Email
          </button>}
          {canAct && canConvert && (
            <button
              onClick={() => onConvert(req)}
              className="admin-btn admin-btn-success admin-btn-sm"
              style={{ flexShrink: 0 }}
            >
              Convert
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Info grid */}
      <div className="admin-demo-info-grid">
        <div className="admin-demo-info-item">
          <User size={14} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
          <span>{req.contactName}</span>
        </div>
        <div className="admin-demo-info-item">
          <Building2 size={14} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
          <span>{req.companySize} employees</span>
        </div>
        <div className="admin-demo-info-item">
          <Mail size={14} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
          <a href={`mailto:${req.email}`}>{req.email}</a>
        </div>
        {req.phone && (
          <div className="admin-demo-info-item">
            <Phone size={14} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
            <span>{req.phone}</span>
          </div>
        )}
      </div>

      {/* Message */}
      {req.message && (
        <div className="admin-demo-note">{req.message}</div>
      )}

      {/* Notes */}
      {req.notes && (
        <div className="admin-demo-admin-note">
          <strong>Note: </strong>{req.notes}
        </div>
      )}

      {/* Pipeline actions */}
      {canAct && canUpdate && (
        <div className="admin-demo-actions">
          <span className="admin-demo-actions-label">Move to:</span>
          {(['CONTACTED', 'SCHEDULED', 'REJECTED'] as const)
            .filter((s) => s !== req.status)
            .map((s) => (
              <button
                key={s}
                onClick={() => handleStatus(s)}
                disabled={updating}
                className={`admin-badge ${STATUS_BADGE[s]}`}
                style={{ cursor: 'pointer', border: 'none', background: 'none', padding: '0.25rem 0.625rem' }}
              >
                {updating && s === req.status && <Loader2 size={10} />}
                {STATUS_LABELS[s]}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

export default function DemoRequestsPage() {
  const [items, setItems] = useState<DemoRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [convertTarget, setConvertTarget] = useState<DemoRequest | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        ...(statusFilter && { status: statusFilter }),
      });
      const data = await api.get<{ data: DemoRequest[]; pagination: { total: number } }>(
        `/api/platform/demo-requests?${qs}`,
      );
      setItems(data.data);
      setTotal(data.pagination.total);
    } catch {
      setError('Failed to load demo requests.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleStatusChange = async (id: string, status: string) => {
    await api.put(`/api/platform/demo-requests/${id}`, { status });
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, status: status as DemoRequest['status'] } : r)));
  };

  const handleResendConfirmation = async (req: DemoRequest) => {
    try {
      const res = await api.resendDemoConfirmation(req.id);
      alert(res.message || 'Confirmation email re-dispatched.');
    } catch (err: any) {
      alert(err.message || 'Failed to resend confirmation email.');
    }
  };

  const filtered = useMemo(() => items.filter(
    (r) =>
      r.companyName.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      r.email.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      r.contactName.toLowerCase().includes(debouncedSearch.toLowerCase()),
  ), [items, debouncedSearch]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <>
      <div className="admin-page-container">
        {/* Header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">Demo Requests</h1>
            <p className="admin-page-sub">{total} total requests</p>
          </div>
        </div>

        {/* Filter bar */}
        <div className="admin-filter-bar">
          <div className="admin-search-wrap">
            <Search size={14} className="admin-search-icon" />
            <input
              type="text"
              placeholder="Search by company, email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-search-input"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="admin-filter-select"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Error */}
        {error && (
          <div className="admin-alert-error" style={{ marginBottom: '1.25rem' }}>
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {/* Cards */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="admin-card" style={{ padding: '1.25rem', height: 140 }}>
                <div className="admin-skeleton" style={{ height: '100%', borderRadius: 8 }} />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="admin-card">
            <div className="admin-empty">
              {search || statusFilter
                ? 'No requests match your filters.'
                : 'No demo requests yet. Share your demo page to start receiving leads.'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            {filtered.map((req) => (
              <DemoCard
                key={req.id}
                req={req}
                onStatusChange={handleStatusChange}
                onConvert={setConvertTarget}
                onResendConfirmation={handleResendConfirmation}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="admin-pagination">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="admin-btn admin-btn-ghost admin-btn-sm"
            >
              Previous
            </button>
            <span className="admin-pagination-info">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="admin-btn admin-btn-ghost admin-btn-sm"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {convertTarget && (
        <ConvertModal
          demoRequest={convertTarget}
          onClose={() => setConvertTarget(null)}
          onConverted={() => { setConvertTarget(null); load(); }}
        />
      )}
    </>
  );
}
