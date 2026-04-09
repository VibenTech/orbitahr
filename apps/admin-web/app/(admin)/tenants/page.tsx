'use client';

import { useEffect, useState, useCallback } from 'react';
import { Shell } from '@/components/shell';
import { api, type Tenant } from '@/lib/api';
import {
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ChevronDown,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { NewTenantModal } from './new-tenant-modal';
import { EditTenantModal } from './edit-tenant-modal';

const planColors: Record<string, string> = {
  STARTER: 'bg-gray-100 text-gray-700',
  GROWTH: 'bg-blue-100 text-blue-700',
  ENTERPRISE: 'bg-purple-100 text-purple-700',
};

function TenantRow({
  tenant,
  onToggle,
  onEdit,
}: {
  tenant: Tenant;
  onToggle: (id: string, active: boolean) => Promise<void>;
  onEdit: (tenant: Tenant) => void;
}) {
  const [toggling, setToggling] = useState(false);

  const handleToggle = async () => {
    setToggling(true);
    await onToggle(tenant.id, !tenant.isActive);
    setToggling(false);
  };

  const trialExpired =
    tenant.trialEndsAt && new Date(tenant.trialEndsAt) < new Date();

  return (
    <tr className="border-b last:border-0 hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3">
        <div className="font-medium text-gray-900 text-sm">{tenant.name}</div>
        <div className="text-xs text-gray-400">{tenant.slug}</div>
      </td>
      <td className="px-4 py-3 text-sm text-gray-600">
        <a
          href={`https://${tenant.subdomain}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 hover:text-blue-600 text-xs"
        >
          {tenant.subdomain}
          <ExternalLink className="h-3 w-3" />
        </a>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
            planColors[tenant.plan] ?? planColors['STARTER']
          }`}
        >
          {tenant.plan}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-gray-600">
        {tenant.userCount ?? '—'} / {tenant.maxUsers}
      </td>
      <td className="px-4 py-3">
        {tenant.isActive ? (
          <span className="inline-flex items-center gap-1 text-xs text-green-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-red-600">
            <XCircle className="h-3.5 w-3.5" /> Suspended
          </span>
        )}
        {trialExpired && tenant.isActive && (
          <span className="ml-2 text-xs text-orange-500">Trial expired</span>
        )}
      </td>
      <td className="px-4 py-3 text-sm text-gray-400">
        {new Date(tenant.createdAt).toLocaleDateString()}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onEdit(tenant)}
            className="text-xs px-3 py-1.5 rounded-lg font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
          >
            Edit
          </button>
          <button
            onClick={handleToggle}
            disabled={toggling}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-60 flex items-center gap-1 ${
              tenant.isActive
                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                : 'bg-green-50 text-green-700 hover:bg-green-100'
            }`}
          >
            {toggling && <Loader2 className="h-3 w-3 animate-spin" />}
            {tenant.isActive ? 'Suspend' : 'Activate'}
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get<Tenant[]>('/api/platform/tenants');
      setTenants(data);
    } catch {
      setError('Failed to load tenants.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (id: string, activate: boolean) => {
    const endpoint = activate
      ? `/api/platform/tenants/${id}/activate`
      : `/api/platform/tenants/${id}/suspend`;
    await api.post(endpoint);
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isActive: activate } : t)),
    );
  };

  const filtered = tenants.filter((t) => {
    const matchSearch =
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.slug.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'all' ||
      (filter === 'active' && t.isActive) ||
      (filter === 'suspended' && !t.isActive);
    return matchSearch && matchFilter;
  });

  return (
    <Shell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Tenants</h1>
            <p className="text-sm text-gray-500 mt-1">
              {tenants.length} total · {tenants.filter((t) => t.isActive).length} active
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition"
          >
            <Plus className="h-4 w-4" />
            New Tenant
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search tenants…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="relative">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              className="appearance-none border rounded-lg px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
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

        <div className="bg-white rounded-xl border overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-gray-400 text-sm animate-pulse">
              Loading tenants…
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-gray-400 text-sm">
              {search || filter !== 'all' ? 'No tenants match your filters.' : 'No tenants yet.'}
            </div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Subdomain</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Users</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tenant) => (
                  <TenantRow
                    key={tenant.id}
                    tenant={tenant}
                    onToggle={handleToggle}
                    onEdit={setEditingTenant}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showModal && (
        <NewTenantModal
          onClose={() => setShowModal(false)}
          onCreated={() => {
            setShowModal(false);
            load();
          }}
        />
      )}

      {editingTenant && (
        <EditTenantModal
          tenant={editingTenant}
          onClose={() => setEditingTenant(null)}
          onUpdated={(updated) => {
            setTenants((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)));
            setEditingTenant(null);
          }}
        />
      )}
    </Shell>
  );
}
