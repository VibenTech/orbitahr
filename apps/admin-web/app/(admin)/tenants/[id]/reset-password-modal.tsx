'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { X, Loader2, Eye, EyeOff } from 'lucide-react';

interface Props {
  tenantId: string;
  tenantName: string;
  adminEmail: string;
  onClose: () => void;
}

export function ResetPasswordModal({ tenantId, tenantName, adminEmail, onClose }: Props) {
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
      const result = await api.post<{ success: boolean; message: string }>(
        `/api/platform/tenants/${tenantId}/reset-password`,
        { newPassword: password },
      );
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal" style={{ maxWidth: '26rem' }}>
        <div className="admin-modal-header">
          <div>
            <div className="admin-modal-title">Reset Admin Password</div>
            <div className="admin-modal-subtitle">{tenantName} · {adminEmail}</div>
          </div>
          <button onClick={onClose} className="admin-modal-close" aria-label="Close modal"><X size={18} /></button>
        </div>

        {success ? (
          <>
            <div className="admin-modal-body">
              <div className="admin-alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ✓ {success}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button onClick={onClose} className="admin-btn admin-btn-primary" style={{ flex: 1 }}>
                Done
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label className="admin-label">New Password *</label>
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
                <label className="admin-label">Confirm Password *</label>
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
                {loading ? 'Updating…' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
