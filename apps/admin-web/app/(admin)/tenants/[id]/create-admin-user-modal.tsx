'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { X, Loader2, Eye, EyeOff } from 'lucide-react';

interface Props {
  tenantId: string;
  tenantName: string;
  onClose: () => void;
  onCreated: (payload: { adminEmail?: string }) => void;
}

export function CreateAdminUserModal({ tenantId, tenantName, onClose, onCreated }: Props) {
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      const result = await api.post<{ success: boolean; user: { email: string }; adminEmail: string }>(
        `/api/platform/tenants/${tenantId}/admin-user`,
        {
          email: email.trim(),
          password,
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
        },
      );
      setSuccess(`Admin user created: ${result.user.email}. Platform admin email updated to match.`);
      onCreated({ adminEmail: result.adminEmail });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create admin user.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal" style={{ maxWidth: '28rem' }}>
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Create Admin User</div>
            <div className="admin-modal-subtitle">{tenantName}</div>
          </div>
          <button type="button" onClick={onClose} className="admin-modal-close" aria-label="Close modal"><X size={18} /></button>
        </div>

        {success ? (
          <>
            <div className="admin-modal-body">
              <div className="admin-alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ✓ {success}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button type="button" onClick={onClose} className="admin-btn admin-btn-primary" style={{ flex: 1 }}>
                Done
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                Creates an ADMIN user in the tenant database and sets this tenant&apos;s platform admin email to the same address (used for reset password, impersonation, and billing contact).
              </p>
              <div>
                <label className="admin-label">Email *</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="admin-input"
                  placeholder="admin@company.com"
                  autoComplete="off"
                />
              </div>
              <div className="grid-form-2col" style={{ gap: '0.75rem' }}>
                <div>
                  <label className="admin-label">First name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="admin-input"
                    placeholder="Admin"
                  />
                </div>
                <div>
                  <label className="admin-label">Last name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="admin-input"
                    placeholder="User"
                  />
                </div>
              </div>
              <div>
                <label className="admin-label">Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    required
                    type={showPw ? 'text' : 'password'}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="admin-input"
                    placeholder="Min. 8 characters"
                    style={{ paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="admin-label">Confirm password *</label>
                <input
                  required
                  type={showPw ? 'text' : 'password'}
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="admin-input"
                  placeholder="Re-enter password"
                />
              </div>
              {error && (
                <div className="admin-alert-error"><span>⚠</span>{error}</div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button type="button" onClick={onClose} className="admin-btn admin-btn-ghost" style={{ flex: 1 }}>
                Cancel
              </button>
              <button type="submit" disabled={loading} className="admin-btn admin-btn-primary" style={{ flex: 1 }}>
                {loading && <Loader2 size={15} style={{ animation: 'spin 0.75s linear infinite' }} />}
                {loading ? 'Creating…' : 'Create Admin'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
