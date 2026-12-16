'use client';

import { useState } from 'react';
import { api, type Tenant } from '@/lib/api';
import { ALL_PLANS, planLabel } from '@/lib/plans';
import { X, Loader2 } from 'lucide-react';
import { FeatureModuleSelector } from './feature-module-selector';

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
    trialEndsAt: tenant.trialEndsAt?.slice(0, 10) ?? '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (key: string, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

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
      // The trial runs to the end of the chosen day.
      if (form.plan === 'FREE') payload['trialEndsAt'] = form.trialEndsAt ? `${form.trialEndsAt}T23:59:59.999Z` : null;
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
      <div className="admin-modal admin-modal-features">
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Edit Tenant</div>
            <div className="admin-modal-subtitle">{tenant.name} · {tenant.slug}</div>
          </div>
          <button onClick={onClose} className="admin-modal-close" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="grid-form-2col" style={{ gap: '0.875rem' }}>
              <div>
                <label className="admin-label">Plan</label>
                <select
                  value={form.plan}
                  onChange={(e) => set('plan', e.target.value)}
                  className="admin-select"
                >
                  {ALL_PLANS.map((p) => <option key={p} value={p}>{planLabel(p)}</option>)}
                </select>
              </div>
              <div>
                <label className="admin-label">Max People</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxUsers}
                  onChange={(e) => set('maxUsers', parseInt(e.target.value))}
                  className="admin-input"
                />
              </div>
            </div>

            {form.plan === 'FREE' && (
              <div>
                <label className="admin-label" htmlFor="trial-ends-at">
                  Trial ends on <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(empty = no end date)</span>
                </label>
                <input
                  id="trial-ends-at"
                  type="date"
                  value={form.trialEndsAt}
                  onChange={(e) => set('trialEndsAt', e.target.value)}
                  className="admin-input"
                />
              </div>
            )}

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

            <FeatureModuleSelector
              selected={form.features}
              onChange={(features) => set('features', features)}
            />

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
