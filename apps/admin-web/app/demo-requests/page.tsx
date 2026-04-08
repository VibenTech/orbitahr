'use client';

import { useEffect, useState, useCallback } from 'react';
import { Shell } from '@/components/shell';
import { api, type DemoRequest } from '@/lib/api';
import {
  Search,
  ChevronDown,
  AlertTriangle,
  Mail,
  Building2,
  User,
  Phone,
  ArrowRight,
} from 'lucide-react';
import { ConvertModal } from './convert-modal';

const STATUS_COLORS: Record<DemoRequest['status'], string> = {
  NEW: 'bg-blue-100 text-blue-700',
  CONTACTED: 'bg-yellow-100 text-yellow-700',
  SCHEDULED: 'bg-purple-100 text-purple-700',
  CONVERTED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-600',
};

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All Statuses' },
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
}: {
  req: DemoRequest;
  onStatusChange: (id: string, status: string) => Promise<void>;
  onConvert: (req: DemoRequest) => void;
}) {
  const [updating, setUpdating] = useState(false);

  const handleStatus = async (status: string) => {
    setUpdating(true);
    await onStatusChange(req.id, status);
    setUpdating(false);
  };

  return (
    <div className="bg-white rounded-xl border p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-gray-900">{req.companyName}</h3>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[req.status]}`}
            >
              {req.status}
            </span>
          </div>
          <div className="text-xs text-gray-400 mt-0.5">
            {new Date(req.createdAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </div>
        </div>
        {req.status !== 'CONVERTED' && req.status !== 'REJECTED' && (
          <button
            onClick={() => onConvert(req)}
            className="flex items-center gap-1.5 text-xs bg-green-50 text-green-700 px-3 py-1.5 rounded-lg font-medium hover:bg-green-100 transition flex-shrink-0"
          >
            Convert
            <ArrowRight className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-gray-600">
          <User className="h-4 w-4 text-gray-400 flex-shrink-0" />
          {req.contactName}
        </div>
        <div className="flex items-center gap-2 text-gray-600">
          <Building2 className="h-4 w-4 text-gray-400 flex-shrink-0" />
          {req.companySize} employees
        </div>
        <div className="flex items-center gap-2 text-gray-600">
          <Mail className="h-4 w-4 text-gray-400 flex-shrink-0" />
          <a href={`mailto:${req.email}`} className="hover:text-blue-600 hover:underline truncate">
            {req.email}
          </a>
        </div>
        {req.phone && (
          <div className="flex items-center gap-2 text-gray-600">
            <Phone className="h-4 w-4 text-gray-400 flex-shrink-0" />
            {req.phone}
          </div>
        )}
      </div>

      {req.message && (
        <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 italic">{req.message}</p>
      )}

      {req.notes && (
        <p className="text-sm text-blue-700 bg-blue-50 rounded-lg p-3">
          <span className="font-medium">Notes: </span>
          {req.notes}
        </p>
      )}

      {req.status !== 'CONVERTED' && req.status !== 'REJECTED' && (
        <div className="flex items-center gap-2 pt-1 border-t">
          <span className="text-xs text-gray-500">Move to:</span>
          {(['CONTACTED', 'SCHEDULED', 'REJECTED'] as const)
            .filter((s) => s !== req.status)
            .map((s) => (
              <button
                key={s}
                onClick={() => handleStatus(s)}
                disabled={updating}
                className="text-xs px-2.5 py-1 rounded-lg border border-gray-200 text-gray-600 hover:border-gray-400 hover:bg-gray-50 transition disabled:opacity-50"
              >
                {s}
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

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (id: string, status: string) => {
    await api.put(`/api/platform/demo-requests/${id}`, { status });
    setItems((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: status as DemoRequest['status'] } : r)),
    );
  };

  const filtered = items.filter(
    (r) =>
      r.companyName.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()) ||
      r.contactName.toLowerCase().includes(search.toLowerCase()),
  );

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Shell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Demo Requests</h1>
          <p className="text-sm text-gray-500 mt-1">{total} total requests</p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by company, email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="appearance-none border rounded-lg px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-4">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border p-5 h-40 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border p-10 text-center text-gray-400 text-sm">
            {search || statusFilter ? 'No requests match your filters.' : 'No demo requests yet.'}
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((req) => (
              <DemoCard
                key={req.id}
                req={req}
                onStatusChange={handleStatusChange}
                onConvert={setConvertTarget}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50"
            >
              Previous
            </button>
            <span className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50"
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
          onConverted={() => {
            setConvertTarget(null);
            load();
          }}
        />
      )}
    </Shell>
  );
}
