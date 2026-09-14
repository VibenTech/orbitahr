'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { TENANT_FEATURE_IDS, TENANT_FEATURE_OPTIONS } from '@/lib/tenant-features';
import { X, Loader2, Eye, EyeOff } from 'lucide-react';

const PLANS = ['STARTER', 'GROWTH', 'ENTERPRISE'];

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

export function NewTenantModal({ onClose, onCreated }: Props) {
  const [form, setForm] = useState({
    slug: '',
    name: '',
    adminEmail: '',
    adminPassword: '',
    plan: 'STARTER',
    maxUsers: 50,
    features: ['attendance', 'leave', 'payroll'] as string[],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const set = (key: string, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const toggleFeature = (f: string) => {
    setForm((prev) => ({
      ...prev,
      features: prev.features.includes(f)
        ? prev.features.filter((x) => x !== f)
        : [...prev.features, f],
    }));
  };

  const enableAllFeatures = () => {
    setForm((prev) => ({ ...prev, features: [...TENANT_FEATURE_IDS] }));
  };

  const clearAllFeatures = () => {
    setForm((prev) => ({ ...prev, features: [] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/api/platform/tenants', form);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provisioning failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Provision New Tenant</div>
            <div className="admin-modal-subtitle">Creates isolated database & admin account</div>
          </div>
          <button onClick={onClose} className="admin-modal-close" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="grid-form-2col" style={{ gap: '0.875rem' }}>
              <div>
                <label className="admin-label">Company Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  className="admin-input"
                  placeholder="Acme Corp"
                />
              </div>
              <div>
                <label className="admin-label">Slug * <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(subdomain)</span></label>
                <input
                  required
                  pattern="[a-z0-9-]+"
                  value={form.slug}
                  onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className="admin-input"
                  placeholder="acme"
                  style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.875rem' }}
                />
              </div>
            </div>

            <div>
              <label className="admin-label">Admin Email *</label>
              <input
                required
                type="email"
                value={form.adminEmail}
                onChange={(e) => set('adminEmail', e.target.value)}
                className="admin-input"
                placeholder="admin@acme.com"
              />
            </div>

            <div>
              <label className="admin-label">Admin Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  value={form.adminPassword}
                  onChange={(e) => set('adminPassword', e.target.value)}
                  className="admin-input"
                  placeholder="Min. 8 characters"
                  style={{ paddingRight: '2.5rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                  style={{
                    position: 'absolute',
                    right: '0.625rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    display: 'flex',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="grid-form-2col" style={{ gap: '0.875rem' }}>
              <div>
                <label className="admin-label">Plan</label>
                <select
                  value={form.plan}
                  onChange={(e) => set('plan', e.target.value)}
                  className="admin-select"
                >
                  {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="admin-label">Max Users</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxUsers}
                  onChange={(e) => set('maxUsers', parseInt(e.target.value))}
                  className="admin-input"
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                <label className="admin-label">Features</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={enableAllFeatures}>
                    Enable all
                  </button>
                  <button type="button" className="admin-btn admin-btn-ghost" onClick={clearAllFeatures}>
                    Clear all
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.125rem' }}>
                {TENANT_FEATURE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.hint ?? opt.label}
                    onClick={() => toggleFeature(opt.id)}
                    className={`admin-chip${form.features.includes(opt.id) ? ' active' : ''}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.5rem', fontFamily: 'JetBrains Mono, monospace' }}>
                {form.features.length} feature{form.features.length !== 1 ? 's' : ''} enabled
              </p>
            </div>

            {error && (
              <div className="admin-alert-error">
                <span>⚠</span>
                {error}
              </div>
            )}
          </div>

          <div className="admin-modal-footer">
            <button type="button" onClick={onClose} className="admin-btn admin-btn-ghost" style={{ flex: 1 }}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="admin-btn admin-btn-primary"
              style={{ flex: 1 }}
            >
              {loading && <Loader2 size={15} style={{ animation: 'spin 0.75s linear infinite' }} />}
              {loading ? 'Provisioning…' : 'Create Tenant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
