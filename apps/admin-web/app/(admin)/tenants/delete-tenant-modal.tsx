'use client';

import { useState } from 'react';
import { api, type Tenant } from '@/lib/api';
import { AlertTriangle, Loader2, Trash2, Eye, EyeOff, X } from 'lucide-react';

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

  const canSubmit = password.length > 0 && confirm.trim() === tenant.slug?.trim();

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
        <div className="admin-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'color-mix(in srgb, #ef4444 12%, transparent)',
              border: '1px solid color-mix(in srgb, #ef4444 20%, transparent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <Trash2 size={17} style={{ color: '#ef4444' }} />
            </div>
            <div>
              <div className="admin-modal-title">Delete Tenant</div>
              <div className="admin-modal-subtitle">Permanent — cannot be undone</div>
            </div>
          </div>
          <button onClick={onClose} className="admin-modal-close" aria-label="Close modal" disabled={loading}>
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* Warning */}
          <div className="admin-alert-error">
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Deleting <strong>{tenant.name}</strong> will permanently drop its database,
              remove all data, and release its subdomain.
            </span>
          </div>

          {/* Admin password */}
          <div>
            <label className="admin-label">Your admin password</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoFocus
                className="admin-input"
                style={{ width: '100%', paddingRight: '2.75rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  padding: 0,
                  display: 'flex',
                }}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Confirm slug */}
          <div>
            <label className="admin-label">
              Type{' '}
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, color: '#ef4444' }}>
                {tenant.slug}
              </span>
              {' '}to confirm
            </label>
            <input
              type="text"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type here to confirm"
              className="admin-input"
              style={{ width: '100%', fontFamily: 'JetBrains Mono, monospace' }}
            />
          </div>

          {error && (
            <div className="admin-alert-error">
              <AlertTriangle size={13} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="admin-modal-footer">
          <button
            onClick={onClose}
            className="admin-btn admin-btn-ghost"
            disabled={loading}
            style={{ flex: 1 }}
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={!canSubmit || loading}
            className="admin-btn admin-btn-danger"
            style={{ flex: 1 }}
          >
            {loading && <Loader2 size={13} style={{ animation: 'spin 0.75s linear infinite' }} />}
            {loading ? 'Deleting…' : 'Delete Tenant'}
          </button>
        </div>
      </div>
    </div>
  );
}
