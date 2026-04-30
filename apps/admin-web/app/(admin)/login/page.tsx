'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import { Eye, EyeOff, Loader2, Zap } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const { login, isLoading, isAuthenticated, restore } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    restore().then(() => {
      if (useAuthStore.getState().isAuthenticated) {
        router.replace('/dashboard');
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isAuthenticated) router.replace('/dashboard');
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Email and password are required.');
      return;
    }
    const ok = await login(email, password);
    if (!ok) setError('Invalid credentials. Please try again.');
  };

  return (
    <div className="admin-login-page">
      {/* Ambient orbs */}
      <div className="admin-login-orb-1" />
      <div className="admin-login-orb-2" />

      {/* Dot grid */}
      <div className="dot-grid" />

      <div className="admin-login-card">
        {/* Brand */}
        <div className="admin-login-brand">
          <div className="admin-login-logo">
            <Zap size={20} strokeWidth={2.5} />
          </div>
          <span className="admin-login-logo-name admin-gradient-text">WorkSyncPro</span>
          <span className="admin-login-logo-sub">Platform Admin</span>
        </div>

        <p className="admin-login-title">Sign in to continue</p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label className="admin-label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="admin-input"
              placeholder="admin@worksyncpro.com"
            />
          </div>

          <div>
            <label className="admin-label" htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="admin-input"
                style={{ paddingRight: '2.75rem' }}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  borderRadius: '4px',
                  transition: 'color 0.15s',
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="admin-alert-error" style={{ marginTop: 0 }}>
              <span style={{ fontSize: '0.875rem' }}>⚠</span>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="admin-btn admin-btn-primary"
            style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem' }}
          >
            {isLoading && <Loader2 size={16} style={{ animation: 'spin 0.75s linear infinite' }} />}
            {isLoading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="admin-login-footer">Internal tool — authorised personnel only.</p>
      </div>
    </div>
  );
}
