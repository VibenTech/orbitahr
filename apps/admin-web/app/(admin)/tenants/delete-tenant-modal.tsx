'use client';

import { useState } from 'react';
import { api, type Tenant } from '@/lib/api';
import { AlertTriangle, Loader2, Trash2, Eye, EyeOff } from 'lucide-react';

export function DeleteTenantModal({
  tenant,
  onClose,
  onDeleted,
}: {
  tenant: Tenant;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = password.length > 0 && confirm === tenant.slug;

  const handleDelete = async () => {
    setLoading(true);
    setError('');
    try {
      await api.delete(`/api/platform/tenants/${tenant.id}`, { password });
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay" onClick={onClose}>
      <div
        className="admin-modal"
        style={{ maxWidth: '28rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Trash2 size={18} style={{ color: '#ef4444' }} />
          </div>
          <div>
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              Delete Tenant
            </h2>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
              This action is permanent and cannot be undone.
            </p>
          </div>
        </div>

        {/* Warning */}
        <div className="admin-alert-error" style={{ marginBottom: '1.25rem', fontSize: '0.8125rem' }}>
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>
            Deleting <strong>{tenant.name}</strong> will permanently drop its database, remove all data,
            and release its subdomain.
          </span>
        </div>

        {/* Admin password */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
            Your admin password
          </label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoFocus
              className="admin-input"
              style={{ width: '100%', paddingRight: '2.5rem' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              style={{ position: 'absolute', right: '0.625rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, display: 'flex' }}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {/* Confirm slug */}
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '0.375rem' }}>
            Type <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>{tenant.slug}</span> to confirm
          </label>
          <input
            type="text"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={tenant.slug}
            className="admin-input"
            style={{ width: '100%', fontFamily: 'JetBrains Mono, monospace' }}
          />
        </div>

        {error && (
          <div className="admin-alert-error" style={{ marginBottom: '1rem', fontSize: '0.8125rem' }}>
            <AlertTriangle size={13} /> {error}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.625rem', justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="admin-btn admin-btn-ghost" disabled={loading}>
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={!canSubmit || loading}
            className="admin-btn admin-btn-danger"
          >
            {loading && <Loader2 size={13} style={{ animation: 'spin 0.75s linear infinite' }} />}
            Delete Tenant
          </button>
        </div>
      </div>
    </div>
  );
}
