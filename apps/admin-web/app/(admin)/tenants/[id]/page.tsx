'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, type Tenant, type TenantUsage } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import {
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  Building2,
  Users,
  Mail,
  Calendar,
  Globe,
  Shield,
  KeyRound,
  UserCog,
  UserPlus,
  Trash2,
  Activity,
  Database,
  LogIn,
  Zap,
  X,
} from 'lucide-react';

function fmtBytes(b: number): string {
  if (b === 0) return '0 B';
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1073741824) return `${(b / 1048576).toFixed(1)} MB`;
  return `${(b / 1073741824).toFixed(2)} GB`;
}

function fmtMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

const FEATURE_LABELS: Record<string, string> = {
  attendance: 'Attendance', payroll: 'Payroll', jobs: 'Jobs', leave: 'Leave',
  projects: 'Projects', employees: 'Employees', documents: 'Documents',
  assets: 'Assets', communication: 'Communication',
};
import { FeatureModuleSelector } from '../feature-module-selector';
import { ResetPasswordModal } from './reset-password-modal';
import { CreateAdminUserModal } from './create-admin-user-modal';
import { EditTenantModal } from '../edit-tenant-modal';
import { DeleteTenantModal } from '../delete-tenant-modal';

const PLAN_BADGE: Record<string, string> = {
  STARTER: 'badge-plan-starter',
  GROWTH: 'badge-plan-growth',
  ENTERPRISE: 'badge-plan-enterprise',
};

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem 1rem', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
      <span style={{ minWidth: '8rem', width: '8rem', fontSize: '0.8125rem', color: 'var(--text-muted)', fontWeight: 500, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: '0.875rem', color: 'var(--text-primary)', flex: 1, minWidth: 0, wordBreak: 'break-word' }}>{children}</span>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="admin-card" style={{ padding: '1.5rem', marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '1rem' }}>
        <Icon size={16} strokeWidth={1.75} style={{ color: 'var(--primary)' }} />
        <h2 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

export default function TenantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const canEdit = useHasPlatformPermission('tenants.edit');
  const canToggle = useHasPlatformPermission('tenants.manage_status');
  const canDelete = useHasPlatformPermission('tenants.delete');
  const canCreateAdmin = useHasPlatformPermission('tenants.create_admin');
  const canResetAdminPassword = useHasPlatformPermission('tenants.reset_admin_password');
  const canResendCredentials = useHasPlatformPermission('tenants.resend_credentials');
  const canImpersonate = useHasPlatformPermission('tenants.impersonate');
  const canViewUsage = useHasPlatformPermission('tenants.view_usage');
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [usage, setUsage] = useState<TenantUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [resendingCreds, setResendingCreds] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, usageData] = await Promise.allSettled([
        api.get<Tenant>(`/api/platform/tenants/${id}`),
        api.get<TenantUsage>(`/api/platform/tenants/${id}/usage`),
      ]);
      if (data.status === 'fulfilled') setTenant(data.value);
      else throw new Error('Failed to load tenant.');
      if (usageData.status === 'fulfilled') setUsage(usageData.value);
    } catch {
      setError('Failed to load tenant.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async () => {
    if (!tenant) return;
    setToggling(true);
    try {
      const endpoint = tenant.isActive
        ? `/api/platform/tenants/${tenant.id}/suspend`
        : `/api/platform/tenants/${tenant.id}/activate`;
      await api.post(endpoint);
      setTenant((prev) => prev ? { ...prev, isActive: !prev.isActive } : prev);
    } finally {
      setToggling(false);
    }
  };

  const handleImpersonate = async () => {
    if (!tenant) return;
    try {
      const result = await api.post<{ token: string; tenantUrl: string; adminEmail: string }>(
        `/api/platform/tenants/${tenant.id}/impersonate`,
      );
      window.open(`${result.tenantUrl}/api/auth/impersonate?token=${encodeURIComponent(result.token)}`, '_blank');
    } catch (err) {
      setActionNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Impersonation failed.' });
    }
  };

  const handleResendCredentials = async () => {
    if (!tenant) return;
    setResendingCreds(true);
    setActionNotice(null);
    try {
      const result = await api.resendTenantCredentials(tenant.id);
      setActionNotice({ tone: 'success', message: result.message || `New temporary sign-in credentials were emailed to ${tenant.adminEmail}.` });
    } catch (err) {
      setActionNotice({ tone: 'error', message: err instanceof Error ? err.message : 'Failed to send credentials.' });
    } finally {
      setResendingCreds(false);
    }
  };

  const trialDaysLeft = tenant?.trialEndsAt
    ? Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86_400_000)
    : null;
  const trialExpired = tenant?.trialEndsAt ? new Date(tenant.trialEndsAt) < new Date() : false;
  const isDeleted = !!tenant?.deletedAt;

  if (loading) {
    return (

        <div className="admin-page-container admin-empty" style={{ padding: '4rem' }}>
          <div className="admin-spinner" style={{ margin: '0 auto' }} />
        </div>

    );
  }

  if (error || !tenant) {
    return (

        <div className="admin-page-container">
          <div className="admin-alert-error" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={16} /> {error || 'Tenant not found.'}
          </div>
          <button onClick={() => router.push('/tenants')} className="admin-btn admin-btn-ghost" style={{ marginTop: '1rem' }}>
            <ArrowLeft size={14} /> Back to Tenants
          </button>
        </div>

    );
  }

  return (
    <>
      <div className="admin-page-container">
        {actionNotice && (
          <div className={`admin-action-notice admin-action-notice-${actionNotice.tone}`} role={actionNotice.tone === 'error' ? 'alert' : 'status'} aria-live={actionNotice.tone === 'error' ? 'assertive' : 'polite'}>
            {actionNotice.tone === 'success' ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
            <p>{actionNotice.message}</p>
            <button type="button" onClick={() => setActionNotice(null)} aria-label="Dismiss notification"><X size={16} /></button>
          </div>
        )}
        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <Link href="/tenants" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', color: 'var(--text-muted)', textDecoration: 'none' }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--primary)')}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--text-muted)')}
          >
            <ArrowLeft size={13} /> Tenants
          </Link>
          <span style={{ color: 'var(--border)', fontSize: '0.75rem' }}>/</span>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-primary)', fontWeight: 500 }}>{tenant.name}</span>
        </div>

        {/* Deleted banner */}
        {isDeleted && (
          <div className="admin-alert-error" style={{ marginBottom: '1.25rem', fontSize: '0.8125rem' }}>
            <Trash2 size={14} style={{ flexShrink: 0 }} />
            <span>
              This tenant was deleted on{' '}
              <strong>{new Date(tenant.deletedAt!).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</strong>.
              Its database and subdomain have been permanently removed.
            </span>
          </div>
        )}

        {/* Header */}
        <div className="admin-page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--primary-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: isDeleted ? 0.5 : 1 }}>
              <Building2 size={22} strokeWidth={1.5} style={{ color: 'var(--primary)' }} />
            </div>
            <div>
              <h1 className="admin-page-title" style={{ margin: 0 }}>{tenant.name}</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginTop: '0.25rem' }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{tenant.slug}</span>
                <span className={`admin-badge ${PLAN_BADGE[tenant.plan] ?? 'badge-plan-starter'}`}>{tenant.plan}</span>
                {isDeleted ? (
                  <span className="admin-badge badge-deleted" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Trash2 size={10} strokeWidth={2.5} /> Deleted
                  </span>
                ) : tenant.isActive ? (
                  <span className="admin-badge badge-active"><CheckCircle2 size={10} strokeWidth={2.5} /> Active</span>
                ) : (
                  <span className="admin-badge badge-suspended"><XCircle size={10} strokeWidth={2.5} /> Suspended</span>
                )}
                {!isDeleted && tenant.trialEndsAt && (
                  trialExpired ? (
                    <span className="admin-badge badge-trial"><Clock size={10} /> Trial expired</span>
                  ) : trialDaysLeft !== null && trialDaysLeft <= 7 ? (
                    <span className="admin-badge badge-trial"><Clock size={10} /> {trialDaysLeft}d left</span>
                  ) : null
                )}
              </div>
            </div>
          </div>
          <div className="admin-page-header-actions">
            {!isDeleted && (
              <>
                {canResendCredentials && <button
                  onClick={handleResendCredentials}
                  disabled={resendingCreds}
                  className="admin-btn admin-btn-ghost admin-btn-sm"
                  title="Re-send onboarding credentials email"
                >
                  {resendingCreds ? <Loader2 size={13} className="admin-spin" /> : <Mail size={13} />}
                  {resendingCreds ? 'Sending…' : 'Resend Credentials'}
                </button>}
                {canImpersonate && <button onClick={handleImpersonate} className="admin-btn admin-btn-ghost">
                  <UserCog size={14} /> Impersonate
                </button>}
                {canResetAdminPassword && <button onClick={() => setShowResetPw(true)} className="admin-btn admin-btn-ghost" style={{ gap: '0.375rem' }}>
                  <KeyRound size={14} /> Reset Password
                </button>}
                {canImpersonate && <button onClick={handleImpersonate} className="admin-btn admin-btn-ghost" style={{ gap: '0.375rem' }}>
                  <UserCog size={14} /> Impersonate
                </button>}
                {canEdit && <button onClick={() => setShowEdit(true)} className="admin-btn admin-btn-ghost">
                  Edit
                </button>}
                {canToggle && <button
                  onClick={handleToggle}
                  disabled={toggling}
                  className={`admin-btn admin-btn-sm ${tenant.isActive ? 'admin-btn-danger' : 'admin-btn-success'}`}
                >
                  {toggling && <Loader2 size={13} style={{ animation: 'spin 0.75s linear infinite' }} />}
                  {tenant.isActive ? 'Suspend' : 'Activate'}
                </button>}
                {canDelete && <button
                  onClick={() => setShowDelete(true)}
                  className="admin-btn admin-btn-danger admin-btn-sm"
                  style={{ gap: '0.375rem' }}
                >
                  <Trash2 size={13} /> Delete
                </button>}
              </>
            )}
          </div>
        </div>

        {/* Details */}
        <Section title="Tenant Info" icon={Building2}>
          <DetailRow label="Name">{tenant.name}</DetailRow>
          <DetailRow label="Slug">
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem' }}>{tenant.slug}</span>
          </DetailRow>
          <DetailRow label="Subdomain">
            {isDeleted ? (
              <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.8125rem' }}>Removed</span>
            ) : (
              <a
                href={`https://${tenant.subdomain}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', color: 'var(--primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem', textDecoration: 'none' }}
              >
                {tenant.subdomain} <ExternalLink size={11} />
              </a>
            )}
          </DetailRow>
          {!isDeleted && tenant.customDomain && (
            <DetailRow label="Custom Domain">
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8125rem' }}>{tenant.customDomain}</span>
            </DetailRow>
          )}
          <DetailRow label="Admin Email">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
              <Mail size={13} style={{ color: 'var(--text-muted)' }} />
              {tenant.adminEmail}
            </span>
          </DetailRow>
          {tenant.billingEmail && (
            <DetailRow label="Billing Email">{tenant.billingEmail}</DetailRow>
          )}
          <DetailRow label="Created">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
              <Calendar size={13} style={{ color: 'var(--text-muted)' }} />
              {new Date(tenant.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
          </DetailRow>
          {isDeleted && tenant.deletedAt && (
            <DetailRow label="Deleted On">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', color: '#ef4444' }}>
                <Trash2 size={13} />
                {new Date(tenant.deletedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
            </DetailRow>
          )}
          {!isDeleted && tenant.trialEndsAt && (
            <DetailRow label="Trial Ends">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', color: trialExpired ? 'var(--danger)' : trialDaysLeft !== null && trialDaysLeft <= 7 ? 'var(--warning)' : 'inherit' }}>
                <Clock size={13} />
                {new Date(tenant.trialEndsAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                {trialExpired ? ' (expired)' : trialDaysLeft !== null ? ` (${trialDaysLeft} days left)` : ''}
              </span>
            </DetailRow>
          )}
        </Section>

        {/* Plan & Usage */}
        {!isDeleted && (
          <Section title="Plan & Usage" icon={Users}>
            <DetailRow label="Plan">
              <span className={`admin-badge ${PLAN_BADGE[tenant.plan] ?? 'badge-plan-starter'}`}>{tenant.plan}</span>
            </DetailRow>
            <DetailRow label="Users">
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.875rem' }}>
                {tenant.userCount ?? 0}
                <span style={{ color: 'var(--text-muted)' }}> / {tenant.maxUsers}</span>
              </span>
            </DetailRow>
            {tenant.departmentCount !== undefined && (
              <DetailRow label="Departments">
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.875rem' }}>{tenant.departmentCount}</span>
              </DetailRow>
            )}
          </Section>
        )}

        {/* Metrics & Activity */}
        {!isDeleted && canViewUsage && usage && (() => {
          const maxFeat = Math.max(...Object.values(usage.featureUsage), 1);
          const maxHist = Math.max(...usage.history.map(h => h.apiCalls), 1);
          return (
            <Section title={`Metrics — ${fmtMonth(usage.currentMonth)}`} icon={Activity}>
              {/* Stat pills */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.875rem', marginBottom: '1.25rem' }}>
                {[
                  { icon: Zap,      label: 'API calls',     value: usage.apiCallsThisMonth.toLocaleString() },
                  { icon: LogIn,    label: 'Logins',        value: usage.loginsThisMonth.toLocaleString() },
                  { icon: Users,    label: 'Active users',  value: `${usage.activeUsers} / ${tenant.maxUsers}` },
                  { icon: Database, label: 'Storage',       value: fmtBytes(usage.storageBytes) },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '0.625rem', padding: '0.875rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Icon size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Feature bars */}
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.625rem' }}>Feature usage</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                  {Object.entries(usage.featureUsage).sort(([, a], [, b]) => b - a).map(([key, count]) => (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', marginBottom: '0.25rem' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{FEATURE_LABELS[key] ?? key}</span>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString()}</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 99, background: 'var(--border)' }}>
                        <div style={{ height: '100%', borderRadius: 99, background: 'var(--primary)', width: `${Math.max((count / maxFeat) * 100, count > 0 ? 2 : 0)}%`, transition: 'width 0.4s ease' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* History bars */}
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.625rem' }}>API call history</div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', height: 80 }}>
                  {usage.history.map(({ month, apiCalls }) => (
                    <div key={month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.375rem', height: '100%', justifyContent: 'flex-end' }}>
                      <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{apiCalls.toLocaleString()}</span>
                      <div style={{ width: '100%', background: 'var(--border)', borderRadius: 4, overflow: 'hidden', height: `${Math.max((apiCalls / maxHist) * 52, apiCalls > 0 ? 4 : 0)}px` }}>
                        <div style={{ width: '100%', height: '100%', background: 'var(--primary)', borderRadius: 4 }} />
                      </div>
                      <span style={{ fontSize: '0.625rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmtMonth(month)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Section>
          );
        })()}

        {/* Features */}
        <Section title="Features" icon={Shield}>
          {tenant.features.length === 0 ? (
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>No features enabled.</p>
          ) : (
            <FeatureModuleSelector selected={tenant.features} viewOnly hideHeading />
          )}
        </Section>

        {/* Access */}
        {!isDeleted && (
          <Section title="Access & Domain" icon={Globe}>
            <DetailRow label="Tenant URL">
              <a
                href={`https://${tenant.subdomain}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', color: 'var(--primary)', fontSize: '0.875rem', textDecoration: 'none' }}
              >
                https://{tenant.subdomain} <ExternalLink size={12} />
              </a>
            </DetailRow>
            <DetailRow label="Status">
              {tenant.isActive ? (
                <span className="admin-badge badge-active"><CheckCircle2 size={10} strokeWidth={2.5} /> Active</span>
              ) : (
                <span className="admin-badge badge-suspended"><XCircle size={10} strokeWidth={2.5} /> Suspended</span>
              )}
            </DetailRow>
            <DetailRow label="Admin users">
              <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                {canCreateAdmin && <button
                  type="button"
                  onClick={() => setShowCreateAdmin(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: '0.875rem', padding: 0 }}
                >
                  <UserPlus size={13} /> Create admin in tenant
                </button>}
                {canResetAdminPassword && <button
                  type="button"
                  onClick={() => setShowResetPw(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: '0.875rem', padding: 0 }}
                >
                  <KeyRound size={13} /> Reset admin password
                </button>}
              </span>
            </DetailRow>
          </Section>
        )}
      </div>

      {showResetPw && (
        <ResetPasswordModal
          tenantId={tenant.id}
          tenantName={tenant.name}
          adminEmail={tenant.adminEmail}
          onClose={() => setShowResetPw(false)}
        />
      )}

      {showCreateAdmin && (
        <CreateAdminUserModal
          tenantId={tenant.id}
          tenantName={tenant.name}
          onClose={() => setShowCreateAdmin(false)}
          onCreated={({ adminEmail }) => {
            setTenant((prev) => (prev ? {
              ...prev,
              ...(adminEmail && { adminEmail }),
              userCount: (prev.userCount ?? 0) + 1,
            } : prev));
          }}
        />
      )}

      {showEdit && (
        <EditTenantModal
          tenant={tenant}
          onClose={() => setShowEdit(false)}
          onUpdated={(updated) => {
            setTenant((prev) => prev ? { ...prev, ...updated } : prev);
            setShowEdit(false);
          }}
        />
      )}

      {showDelete && (
        <DeleteTenantModal
          tenant={tenant}
          onClose={() => setShowDelete(false)}
          onDeleted={() => {
            router.push('/tenants');
          }}
        />
      )}
    </>
  );
}
