'use client';

import { useState } from 'react';
import { api, type Tenant } from '@/lib/api';
import { X, Loader2 } from 'lucide-react';

const PLANS = ['STARTER', 'GROWTH', 'ENTERPRISE'];
const FEATURES = [
  'dev-test',
  'assets',
  'attendance',
  'payroll',
  'leave',
  'recruitment',
  'job-api-tester',
  'communication',
  'projects',
];

interface Props {
  tenant: Tenant;
  onClose: () => void;
  onUpdated: (updated: Tenant) => void;
}

export function EditTenantModal({ tenant, onClose, onUpdated }: Props) {
  const [form, setForm] = useState({
    plan: tenant.plan,
    maxUsers: tenant.maxUsers,
    customDomain: tenant.customDomain ?? '',
    features: [...tenant.features],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    setForm((prev) => ({ ...prev, features: [...FEATURES] }));
  };

  const clearAllFeatures = () => {
    setForm((prev) => ({ ...prev, features: [] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        plan: form.plan,
        maxUsers: form.maxUsers,
        features: form.features,
      };
      if (form.customDomain.trim()) payload['customDomain'] = form.customDomain.trim();
      const updated = await api.put<Tenant>(`/api/platform/tenants/${tenant.id}`, payload);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Edit Tenant</div>
            <div className="admin-modal-subtitle">{tenant.name} · {tenant.slug}</div>
          </div>
          <button onClick={onClose} className="admin-modal-close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.875rem' }}>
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
              <label className="admin-label">
                Custom Domain <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>
              </label>
              <input
                type="text"
                value={form.customDomain}
                onChange={(e) => set('customDomain', e.target.value)}
                placeholder="hrm.acmecorp.com"
                className="admin-input"
                style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.875rem' }}
              />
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
                {FEATURES.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => toggleFeature(f)}
                    className={`admin-chip${form.features.includes(f) ? ' active' : ''}`}
                  >
                    {f}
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
              {loading ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
