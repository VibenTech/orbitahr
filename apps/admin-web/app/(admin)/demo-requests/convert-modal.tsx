'use client';

import { useState } from 'react';
import { api, type DemoRequest } from '@/lib/api';
import { TENANT_FEATURE_OPTIONS } from '@/lib/tenant-features';
import { X, Loader2, Mail, User, Eye, EyeOff } from 'lucide-react';

const PLANS = ['STARTER', 'GROWTH', 'ENTERPRISE'];

/** Narrower checklist for demo → tenant provisioning (subset of production flags). */
const DEMO_CONVERT_FEATURE_IDS = new Set([
  'dev-test',
  'attendance',
  'payroll',
  'leave',
  'recruitment',
  'job-api-tester',
  'communication',
]);
const CONVERT_FEATURE_OPTIONS = TENANT_FEATURE_OPTIONS.filter((o) => DEMO_CONVERT_FEATURE_IDS.has(o.id));

interface Props {
  demoRequest: DemoRequest;
  onClose: () => void;
  onConverted: () => void;
}

export function ConvertModal({ demoRequest, onClose, onConverted }: Props) {
  const suggestedSlug = demoRequest.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const [form, setForm] = useState({
    slug: suggestedSlug,
    plan: 'STARTER',
    adminPassword: '',
    features: ['attendance', 'leave', 'payroll'] as string[],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const set = (key: string, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const toggleFeature = (f: string) =>
    setForm((prev) => ({
      ...prev,
      features: prev.features.includes(f)
        ? prev.features.filter((x) => x !== f)
        : [...prev.features, f],
    }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post(`/api/platform/demo-requests/${demoRequest.id}/convert`, form);
      onConverted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Convert to Tenant</div>
            <div className="admin-modal-subtitle">{demoRequest.companyName}</div>
          </div>
          <button onClick={onClose} className="admin-modal-close" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Lead info */}
            <div className="admin-info-block">
              <div className="admin-info-row">
                <Mail size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <span className="admin-info-key">Admin email:</span>
                <span className="admin-info-val">{demoRequest.email}</span>
              </div>
              <div className="admin-info-row">
                <User size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                <span className="admin-info-key">Contact:</span>
                <span className="admin-info-val">{demoRequest.contactName}</span>
              </div>
            </div>

            <div>
              <label className="admin-label">
                Tenant Slug * <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(subdomain)</span>
              </label>
              <input
                required
                pattern="[a-z0-9-]+"
                value={form.slug}
                onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className="admin-input"
                style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.875rem' }}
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
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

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
              <label className="admin-label">Features</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.125rem' }}>
                {CONVERT_FEATURE_OPTIONS.map((opt) => (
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
              className="admin-btn admin-btn-success"
              style={{ flex: 1, fontWeight: 700 }}
            >
              {loading && <Loader2 size={15} style={{ animation: 'spin 0.75s linear infinite' }} />}
              {loading ? 'Converting…' : 'Convert & Provision'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
