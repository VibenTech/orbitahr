'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/shell';
import { api, type Tenant } from '@/lib/api';
import {
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Clock,
} from 'lucide-react';
import { NewTenantModal } from './new-tenant-modal';
import { EditTenantModal } from './edit-tenant-modal';

const PLAN_BADGE: Record<string, string> = {
  STARTER: 'badge-plan-starter',
  GROWTH: 'badge-plan-growth',
  ENTERPRISE: 'badge-plan-enterprise',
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

  const trialExpired = tenant.trialEndsAt && new Date(tenant.trialEndsAt) < new Date();
  const trialDaysLeft = tenant.trialEndsAt
    ? Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86_400_000)
    : null;

  return (
    <tr>
      <td>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
          {tenant.name}
        </div>
        <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', marginTop: '0.125rem' }}>
          {tenant.slug}
        </div>
      </td>
      <td>
        <a
          href={`https://${tenant.subdomain}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', textDecoration: 'none' }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--primary)')}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--text-muted)')}
        >
          {tenant.subdomain}
          <ExternalLink size={11} />
        </a>
      </td>
      <td>
        <span className={`admin-badge ${PLAN_BADGE[tenant.plan] ?? 'badge-plan-starter'}`}>
          {tenant.plan}
        </span>
      </td>
      <td>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
          {tenant.userCount ?? 0}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
          {' '}/ {tenant.maxUsers}
        </span>
      </td>
      <td>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {tenant.isActive ? (
            <span className="admin-badge badge-active">
              <CheckCircle2 size={10} strokeWidth={2.5} /> Active
            </span>
          ) : (
            <span className="admin-badge badge-suspended">
              <XCircle size={10} strokeWidth={2.5} /> Suspended
            </span>
          )}
          {tenant.trialEndsAt && tenant.isActive && (
            trialExpired ? (
              <span className="admin-badge badge-trial">
                <Clock size={10} /> Trial expired
              </span>
            ) : trialDaysLeft !== null && trialDaysLeft <= 7 ? (
              <span className="admin-badge badge-trial">
                <Clock size={10} /> {trialDaysLeft}d left
              </span>
            ) : null
          )}
        </div>
      </td>
      <td>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {new Date(tenant.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      </td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href={`/tenants/${tenant.id}`} className="admin-btn admin-btn-ghost admin-btn-sm">
            View
          </Link>
          <button
            onClick={() => onEdit(tenant)}
            className="admin-btn admin-btn-ghost admin-btn-sm"
          >
            Edit
          </button>
          <button
            onClick={handleToggle}
            disabled={toggling}
            className={`admin-btn admin-btn-sm ${tenant.isActive ? 'admin-btn-danger' : 'admin-btn-success'}`}
          >
            {toggling && <Loader2 size={12} style={{ animation: 'spin 0.75s linear infinite' }} />}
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

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (id: string, activate: boolean) => {
    const endpoint = activate
      ? `/api/platform/tenants/${id}/activate`
      : `/api/platform/tenants/${id}/suspend`;
    await api.post(endpoint);
    setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, isActive: activate } : t)));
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

  const activeCount = tenants.filter((t) => t.isActive).length;

  return (
    <Shell>
      <div style={{ maxWidth: '72rem', margin: '0 auto' }}>
        {/* Header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">Tenants</h1>
            <p className="admin-page-sub">
              {tenants.length} total · {activeCount} active
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="admin-btn admin-btn-primary"
          >
            <Plus size={15} strokeWidth={2.5} />
            New Tenant
          </button>
        </div>

        {/* Filters */}
        <div className="admin-filter-bar">
          <div className="admin-search-wrap">
            <Search size={14} className="admin-search-icon" />
            <input
              type="text"
              placeholder="Search tenants…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-search-input"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            className="admin-filter-select"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {/* Error */}
        {error && (
          <div className="admin-alert-error" style={{ marginBottom: '1.25rem' }}>
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {/* Table */}
        <div className="admin-table-wrap">
          {loading ? (
            <div className="admin-empty" style={{ padding: '3rem' }}>
              <div className="admin-spinner" style={{ margin: '0 auto' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="admin-empty">
              {search || filter !== 'all'
                ? 'No tenants match your filters.'
                : 'No tenants yet. Provision your first tenant to get started.'}
            </div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Subdomain</th>
                  <th>Plan</th>
                  <th>Users</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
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
          onCreated={() => { setShowModal(false); load(); }}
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
