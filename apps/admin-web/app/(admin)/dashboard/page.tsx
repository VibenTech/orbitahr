'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/shell';
import { api, type Metrics } from '@/lib/api';
import {
  Building2,
  Users,
  InboxIcon,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ClipboardCheck,
} from 'lucide-react';

/* ── Animated count-up ──────────────────────────────────── */
function CountUp({ target, duration = 900 }: { target: number; duration?: number }) {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (target === 0) return;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, duration]);

  return <>{value}</>;
}

/* ── Stat card ──────────────────────────────────────────── */
function StatCard({
  label,
  value,
  icon: Icon,
  sub,
  delay = 0,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  sub?: string;
  delay?: number;
}) {
  return (
    <div className="admin-card admin-stat-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="admin-stat-icon">
        <Icon size={18} strokeWidth={1.75} />
      </div>
      <div>
        <div className="admin-stat-value">
          <CountUp target={value} />
        </div>
        <div className="admin-stat-label">{label}</div>
        {sub && <div className="admin-stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

/* ── Skeleton card ──────────────────────────────────────── */
function SkeletonCard() {
  return (
    <div className="admin-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
      <div className="admin-skeleton" style={{ width: 38, height: 38, borderRadius: 10 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div className="admin-skeleton" style={{ height: 36, width: '60%' }} />
        <div className="admin-skeleton" style={{ height: 14, width: '80%' }} />
      </div>
    </div>
  );
}

/* ── Plan label map ─────────────────────────────────────── */
const PLAN_BADGE: Record<string, string> = {
  STARTER: 'badge-plan-starter',
  GROWTH: 'badge-plan-growth',
  ENTERPRISE: 'badge-plan-enterprise',
};

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Metrics>('/api/platform/metrics')
      .then(setMetrics)
      .catch(() => setError('Failed to load metrics'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Shell>
      <div className="admin-aurora admin-aurora-soft" style={{ maxWidth: '68rem', margin: '0 auto' }}>
        {/* Page header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">
              <span className="admin-page-title-gradient">Platform Overview</span>
            </h1>
            <p className="admin-page-sub">Real-time metrics across all tenants</p>
          </div>
        </div>

        {/* Flagship spotlight — Dev Test */}
        <Link href="/dev-test" style={{ textDecoration: 'none', display: 'block', marginBottom: '1.25rem' }}>
          <div
            className="admin-card admin-flagship-spotlight admin-sheen admin-interactive"
            style={{
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.875rem',
              cursor: 'pointer',
            }}
          >
            <div className="admin-stat-icon" style={{ flexShrink: 0 }}>
              <ClipboardCheck size={18} strokeWidth={1.75} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.375rem', marginBottom: '0.2rem' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 650, color: 'var(--text-primary)' }}>
                  Dev Test — flagship assessments
                </span>
                <span className="admin-flagship-chip" style={{ padding: '2px 6px' }}>
                  Flagship
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                Give every tenant branded technical tests inside WorkSyncPro. Open the playbook for enablement steps.
              </p>
            </div>
            <ArrowRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          </div>
        </Link>

        {/* Error */}
        {error && (
          <div className="admin-alert-error" style={{ marginBottom: '1.5rem' }}>
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        {/* Stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}
          className="grid-stats">
          {loading ? (
            [0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)
          ) : metrics ? (
            <>
              <StatCard
                label="Total Tenants"
                value={metrics.tenants.total}
                icon={Building2}
                sub={`${metrics.tenants.active} active`}
                delay={0}
              />
              <StatCard
                label="Active Users"
                value={metrics.users.total}
                icon={Users}
                delay={80}
              />
              <StatCard
                label="On Trial"
                value={metrics.tenants.trial}
                icon={TrendingUp}
                delay={160}
              />
              <StatCard
                label="Pending Demos"
                value={metrics.demoRequests.pending}
                icon={InboxIcon}
                delay={240}
              />
            </>
          ) : null}
        </div>

        {/* Two-col section */}
        {metrics && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }} className="grid-2col">
            {/* Plan breakdown */}
            <div className="admin-card">
              <div className="admin-card-header">
                <span className="admin-card-title">Tenants by Plan</span>
                <Link
                  href="/tenants"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--primary)' }}
                >
                  View all <ArrowRight size={12} />
                </Link>
              </div>
              <div className="admin-card-body">
                {metrics.planBreakdown.length === 0 ? (
                  <p className="admin-empty" style={{ padding: '1rem 0' }}>No tenants yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {metrics.planBreakdown.map(({ plan, count }) => {
                      const pct = metrics.tenants.total
                        ? Math.round((count / metrics.tenants.total) * 100)
                        : 0;
                      return (
                        <div key={plan}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <span className={`admin-badge ${PLAN_BADGE[plan] ?? 'badge-plan-starter'}`}>
                              {plan}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                              {count} · {pct}%
                            </span>
                          </div>
                          <div className="admin-progress-track">
                            <div
                              className="admin-progress-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Health */}
            <div className="admin-card">
              <div className="admin-card-header">
                <span className="admin-card-title">Platform Health</span>
                <span
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                    fontSize: '0.6875rem', color: '#22c55e',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                  All systems nominal
                </span>
              </div>
              <div className="admin-card-body">
                <div>
                  <div className="admin-health-item">
                    {metrics.tenants.suspended === 0 ? (
                      <CheckCircle2 size={16} style={{ color: '#22c55e', flexShrink: 0 }} />
                    ) : (
                      <AlertTriangle size={16} style={{ color: '#f59e0b', flexShrink: 0 }} />
                    )}
                    <span style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      {metrics.tenants.suspended === 0
                        ? 'All tenants active'
                        : `${metrics.tenants.suspended} tenant(s) suspended`}
                    </span>
                    {metrics.tenants.suspended > 0 && (
                      <Link
                        href="/tenants?filter=suspended"
                        style={{ fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        View <ArrowRight size={11} />
                      </Link>
                    )}
                  </div>

                  <div className="admin-health-item">
                    {metrics.demoRequests.pending === 0 ? (
                      <CheckCircle2 size={16} style={{ color: '#22c55e', flexShrink: 0 }} />
                    ) : (
                      <AlertTriangle size={16} style={{ color: '#f59e0b', flexShrink: 0 }} />
                    )}
                    <span style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      {metrics.demoRequests.pending === 0
                        ? 'No pending demo requests'
                        : `${metrics.demoRequests.pending} demo request(s) awaiting review`}
                    </span>
                    {metrics.demoRequests.pending > 0 && (
                      <Link
                        href="/demo-requests"
                        style={{ fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        Review <ArrowRight size={11} />
                      </Link>
                    )}
                  </div>

                  <div className="admin-health-item">
                    <CheckCircle2 size={16} style={{ color: '#22c55e', flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                      {metrics.tenants.trial > 0
                        ? `${metrics.tenants.trial} tenant(s) on trial`
                        : 'No tenants on trial'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick links */}
        {metrics && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginTop: '1rem' }} className="grid-3col">
            {[
              { href: '/tenants', label: 'Manage Tenants', desc: 'Provision, suspend, configure', icon: Building2 },
              { href: '/demo-requests', label: 'Demo Pipeline', desc: 'Review & convert leads', icon: InboxIcon },
              { href: '/tenants', label: 'Trial Expiry', desc: `${metrics.tenants.trial} trial workspace${metrics.tenants.trial !== 1 ? 's' : ''}`, icon: TrendingUp },
            ].map(({ href, label, desc, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                style={{ textDecoration: 'none' }}
              >
                <div
                  className="admin-card admin-interactive admin-sheen"
                  style={{
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.875rem',
                    cursor: 'pointer',
                  }}
                >
                  <div className="admin-stat-icon" style={{ flexShrink: 0 }}>
                    <Icon size={16} strokeWidth={1.75} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.125rem' }}>{desc}</div>
                  </div>
                  <ArrowRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
