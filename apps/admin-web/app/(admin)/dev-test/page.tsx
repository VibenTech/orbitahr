'use client';

import Link from 'next/link';
import { Shell } from '@/components/shell';
import {
  ClipboardCheck,
  Building2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Users,
} from 'lucide-react';

export default function DevTestFlagshipPage() {
  return (
    <Shell>
      <div className="admin-aurora admin-aurora-soft" style={{ maxWidth: '48rem', margin: '0 auto' }}>
        <div
          className="admin-card admin-dev-test-hero"
          style={{
            padding: '1.5rem 1.75rem',
            marginBottom: '1.25rem',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span className="admin-flagship-chip" style={{ padding: '3px 8px', fontSize: '0.625rem' }}>
              Flagship
            </span>
            <span
              style={{
                fontSize: '0.6875rem',
                fontFamily: 'JetBrains Mono, monospace',
                color: 'var(--text-muted)',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              Tenant experience
            </span>
          </div>
          <h1 className="admin-page-title" style={{ marginBottom: '0.5rem' }}>
            <span className="admin-page-title-gradient" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ClipboardCheck size={28} strokeWidth={1.5} />
              Dev Test
            </span>
          </h1>
          <p className="admin-page-sub" style={{ maxWidth: '36rem', lineHeight: 1.6 }}>
            WorkSyncPro ships with Dev Test — structured assessments your tenants run inside their workspace.
            Admins invite engineering and product profiles, track attempts, and review scores without bolt-on tools.
          </p>
          <Link
            href="/tenants"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              marginTop: '1.25rem',
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'var(--primary)',
              textDecoration: 'none',
            }}
          >
            Enable Dev Test when provisioning tenants <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }} className="grid-2col">
          <div className="admin-card">
            <div className="admin-card-header">
              <span className="admin-card-title">Why it matters</span>
              <Zap size={16} style={{ color: 'var(--primary)' }} />
            </div>
            <div className="admin-card-body">
              <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.8125rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '0.65rem', lineHeight: 1.5 }}>
                <li>Single vendor story: recruiting, onboarding, and skills checks in WorkSyncPro</li>
                <li>Higher retention on trials — demos close faster when tenants see branded assessments live</li>
                <li>Clear upsell lever for Growth and Enterprise plans that include richer question types</li>
              </ul>
            </div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <span className="admin-card-title">Operator checklist</span>
              <ShieldCheck size={16} style={{ color: 'var(--primary)' }} />
            </div>
            <div className="admin-card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { icon: Building2, text: 'Turn on the dev-test feature flag when creating or editing a tenant.' },
                  { icon: Users, text: 'Workspace admins create tests and invitations; invited employees complete attempts.' },
                  { icon: ClipboardCheck, text: 'Use trial workspaces to rehearse invitations before GA tenants see them.' },
                ].map(({ icon: Ico, text }, i) => (
                  <div key={i} className="admin-health-item">
                    <Ico size={15} strokeWidth={1.75} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
