'use client';

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { api, type Tenant } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import {
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Clock,
  Trash2,
} from 'lucide-react';
import { NewTenantModal } from './new-tenant-modal';
import { EditTenantModal } from './edit-tenant-modal';
import { DeleteTenantModal } from './delete-tenant-modal';

const PLAN_BADGE: Record<string, string> = {
  STARTER: 'badge-plan-starter',
  GROWTH: 'badge-plan-growth',
  ENTERPRISE: 'badge-plan-enterprise',
};

function TenantRow({
  tenant,
  onToggle,
  onEdit,
  onDelete,
}: {
  tenant: Tenant;
  onToggle: (id: string, active: boolean) => Promise<void>;
  onEdit: (tenant: Tenant) => void;
  onDelete: (tenant: Tenant) => void;
}) {
  const [toggling, setToggling] = useState(false);
  const canEdit = useHasPlatformPermission('tenants.edit');
  const canToggle = useHasPlatformPermission('tenants.manage_status');
  const canDelete = useHasPlatformPermission('tenants.delete');
  const isDeleted = !!tenant.deletedAt;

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
    <tr style={isDeleted ? { opacity: 0.6 } : undefined}>
      <td>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.875rem' }}>
          {tenant.name}
        </div>
        <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', marginTop: '0.125rem' }}>
          {tenant.slug}
        </div>
      </td>
      <td>
        {isDeleted ? (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>—</span>
        ) : (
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
        )}
      </td>
      <td>
        <span className={`admin-badge ${PLAN_BADGE[tenant.plan] ?? 'badge-plan-starter'}`}>
          {tenant.plan}
        </span>
      </td>
      <td>
        {isDeleted ? (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</span>
        ) : (
          <>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', color: 'var(--text-primary)' }}>
              {tenant.userCount ?? 0}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
              {' '}/ {tenant.maxUsers}
            </span>
          </>
        )}
      </td>
      <td>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {isDeleted ? (
            <span className="admin-badge badge-deleted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <Trash2 size={10} strokeWidth={2.5} /> Deleted
            </span>
          ) : tenant.isActive ? (
            <span className="admin-badge badge-active">
              <CheckCircle2 size={10} strokeWidth={2.5} /> Active
            </span>
          ) : (
            <span className="admin-badge badge-suspended">
              <XCircle size={10} strokeWidth={2.5} /> Suspended
            </span>
          )}
          {!isDeleted && tenant.trialEndsAt && tenant.isActive && (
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
          {isDeleted
            ? new Date(tenant.deletedAt!).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
            : new Date(tenant.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      </td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link href={`/tenants/${tenant.id}`} className="admin-btn admin-btn-ghost admin-btn-sm">
            View
          </Link>
          {!isDeleted && (
            <>
              {canEdit && <button
                onClick={() => onEdit(tenant)}
                className="admin-btn admin-btn-ghost admin-btn-sm"
              >
                Edit
              </button>}
              {canToggle && <button
                onClick={handleToggle}
                disabled={toggling}
                className={`admin-btn admin-btn-sm ${tenant.isActive ? 'admin-btn-danger' : 'admin-btn-success'}`}
              >
                {toggling && <Loader2 size={12} style={{ animation: 'spin 0.75s linear infinite' }} />}
                {tenant.isActive ? 'Suspend' : 'Activate'}
              </button>}
              {canDelete && <button
                onClick={() => onDelete(tenant)}
                className="admin-btn admin-btn-ghost admin-btn-sm"
                title="Delete tenant"
                style={{ color: '#ef4444' }}
              >
                <Trash2 size={13} />
              </button>}
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

export default function TenantsPage() {
  const canCreateTenant = useHasPlatformPermission('tenants.create');
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'deleted'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [deletingTenant, setDeletingTenant] = useState<Tenant | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get<{ tenants: Tenant[] }>('/api/platform/tenants?limit=100');
      setTenants(data.tenants);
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

  const filtered = useMemo(() => tenants.filter((t) => {
    const isDeleted = !!t.deletedAt;
    const matchSearch =
      t.name.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      t.slug.toLowerCase().includes(debouncedSearch.toLowerCase());
    const matchFilter =
      filter === 'all' ||
      (filter === 'active' && t.isActive && !isDeleted) ||
      (filter === 'suspended' && !t.isActive && !isDeleted) ||
      (filter === 'deleted' && isDeleted);
    return matchSearch && matchFilter;
  }), [tenants, debouncedSearch, filter]);

  const activeCount = tenants.filter((t) => t.isActive && !t.deletedAt).length;
  const deletedCount = tenants.filter((t) => !!t.deletedAt).length;

  return (
    <>
      <div className="admin-page-container">
        {/* Header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">Tenants</h1>
            <p className="admin-page-sub">
              {tenants.length} total · {activeCount} active
              {deletedCount > 0 && ` · ${deletedCount} deleted`}
            </p>
          </div>
          {canCreateTenant && <button
            onClick={() => setShowModal(true)}
            className="admin-btn admin-btn-primary"
          >
            <Plus size={15} strokeWidth={2.5} />
            New Tenant
          </button>}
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
            <option value="deleted">Deleted</option>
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
                  <th>Date</th>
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
                    onDelete={setDeletingTenant}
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

      {deletingTenant && (
        <DeleteTenantModal
          tenant={deletingTenant}
          onClose={() => setDeletingTenant(null)}
          onDeleted={() => {
            setDeletingTenant(null);
            load();
          }}
        />
      )}
    </>
  );
}
