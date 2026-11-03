'use client';

import { useEffect, useState } from 'react';
import { api, type SmtpSettings, type MailLog } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import {
  Server,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  RefreshCw,
  Sliders,
  Terminal,
  Save,
  Check,
  Zap,
} from 'lucide-react';

const PRESETS = [
  { id: 'custom', name: 'Custom SMTP', host: '', port: 587, secure: false },
  { id: 'gmail', name: 'Google Workspace / Gmail', host: 'smtp.gmail.com', port: 465, secure: true },
  { id: 'sendgrid', name: 'SendGrid', host: 'smtp.sendgrid.net', port: 587, secure: false },
  { id: 'ses', name: 'Amazon SES', host: 'email-smtp.us-east-1.amazonaws.com', port: 587, secure: false },
  { id: 'mailgun', name: 'Mailgun', host: 'smtp.mailgun.org', port: 587, secure: false },
  { id: 'postmark', name: 'Postmark', host: 'smtp.postmarkapp.com', port: 587, secure: false },
];

export default function SmtpSettingsPage() {
  const canViewSettings = useHasPlatformPermission('mail.view_settings');
  const canManageSettings = useHasPlatformPermission('mail.manage_settings');
  const canTestConnection = useHasPlatformPermission('mail.test_connection');
  const canViewMailLogs = useHasPlatformPermission('mail.view_logs');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [settings, setSettings] = useState<SmtpSettings>({
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    fromEmail: 'noreply@orbitahr.app',
    fromName: 'OrbitaHR',
    replyTo: '',
    preset: 'custom',
    autoConfirmDemo: true,
    notifyAdminOnDemo: true,
    adminNotificationEmail: 'admin@orbitahr.app',
    sendCredentialsOnCreate: true,
  });

  // Diagnostics test state
  const [testEmail, setTestEmail] = useState('');
  const [testResult, setTestResult] = useState<{ success: boolean; logs: string[]; message?: string } | null>(null);

  // Mail logs state
  const [logs, setLogs] = useState<MailLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    if (canViewSettings) loadSettings();
    else setLoading(false);
    if (canViewMailLogs) loadLogs();
  }, [canViewSettings, canViewMailLogs]);

  async function loadSettings() {
    setLoading(true);
    try {
      const data = await api.getSmtpSettings();
      setSettings(data);
      if (data.adminNotificationEmail && !testEmail) {
        setTestEmail(data.adminNotificationEmail);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load SMTP settings');
    } finally {
      setLoading(false);
    }
  }

  async function loadLogs() {
    setLogsLoading(true);
    try {
      const data = await api.getMailLogs({
        limit: 30,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
      });
      setLogs(data.logs);
    } catch (err: any) {
      console.error('Failed to load mail logs:', err);
    } finally {
      setLogsLoading(false);
    }
  }

  function applyPreset(presetId: string) {
    const p = PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setSettings((prev) => ({
      ...prev,
      preset: p.id,
      smtpHost: p.host || prev.smtpHost,
      smtpPort: p.port,
      smtpSecure: p.secure,
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedSuccess(false);

    try {
      const updated = await api.updateSmtpSettings(settings);
      setSettings(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to save SMTP configuration');
    } finally {
      setSaving(false);
    }
  }

  async function handleRunDiagnostics() {
    if (!testEmail) {
      setError('Please provide a test recipient email address');
      return;
    }

    setTesting(true);
    setError(null);
    setTestResult(null);

    try {
      const res = await api.testSmtpConnection({
        ...settings,
        recipientEmail: testEmail,
      });
      setTestResult(res);
      loadLogs();
    } catch (err: any) {
      setTestResult({
        success: false,
        logs: err.logs || [`[${new Date().toISOString()}] Error: ${err.message}`],
        message: err.message,
      });
      loadLogs();
    } finally {
      setTesting(false);
    }
  }

  return (

      <div className="admin-page-container">
        {/* Header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">
              SMTP & Mail Server Configuration
            </h1>
            <p className="admin-page-sub">
              Configure master mail delivery, live connection diagnostics, and automated platform event triggers.
            </p>
          </div>
          {canManageSettings && <button
            onClick={handleSave}
            disabled={saving || loading}
            className={`admin-btn ${savedSuccess ? 'admin-btn-success' : 'admin-btn-primary'}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {savedSuccess ? (
              <>
                <Check size={16} /> Saved Successfully
              </>
            ) : saving ? (
              <>
                <RefreshCw size={16} className="admin-spin" /> Saving...
              </>
            ) : (
              <>
                <Save size={16} /> Save Configuration
              </>
            )}
          </button>}
        </div>

        {error && (
          <div
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: 8,
              padding: '12px 16px',
              color: '#b91c1c',
              fontSize: 14,
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {canViewSettings && <fieldset disabled={!canManageSettings} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 24, marginBottom: 32, border: 0, padding: 0, minWidth: 0 }}>
          {/* Column 1: Server Config & Presets */}
          <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Server size={18} style={{ color: '#098A9E' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Mail Server & Provider</h2>
            </div>

            {/* Presets */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--muted-foreground)', marginBottom: 8, textTransform: 'uppercase' }}>
                One-Click Provider Presets
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    style={{
                      padding: '8px 12px',
                      fontSize: 12,
                      fontWeight: 500,
                      borderRadius: 6,
                      border: settings.preset === p.id ? '2px solid #098A9E' : '1px solid var(--border, #e2e8f0)',
                      background: settings.preset === p.id ? '#eef2ff' : 'var(--background, #f8fafc)',
                      color: settings.preset === p.id ? '#4338ca' : 'var(--foreground)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{p.name}</span>
                    {settings.preset === p.id && <Check size={14} style={{ color: '#4338ca' }} />}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>SMTP Host</label>
                <input
                  type="text"
                  placeholder="smtp.example.com"
                  value={settings.smtpHost || ''}
                  onChange={(e) => setSettings({ ...settings, smtpHost: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--background, #fff)',
                    fontSize: 14,
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Port</label>
                  <input
                    type="number"
                    value={settings.smtpPort}
                    onChange={(e) => setSettings({ ...settings, smtpPort: parseInt(e.target.value) || 587 })}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border, #cbd5e1)',
                      background: 'var(--background, #fff)',
                      fontSize: 14,
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Security</label>
                  <select
                    value={settings.smtpSecure ? 'true' : 'false'}
                    onChange={(e) => setSettings({ ...settings, smtpSecure: e.target.value === 'true' })}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border, #cbd5e1)',
                      background: 'var(--background, #fff)',
                      fontSize: 14,
                    }}
                  >
                    <option value="false">STARTTLS (Port 587/25)</option>
                    <option value="true">SSL / TLS (Port 465)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>SMTP Username / API Key</label>
                <input
                  type="text"
                  placeholder="apikey / username@example.com"
                  value={settings.smtpUser || ''}
                  onChange={(e) => setSettings({ ...settings, smtpUser: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--background, #fff)',
                    fontSize: 14,
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>SMTP Password / Secret</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={settings.smtpPass || ''}
                  onChange={(e) => setSettings({ ...settings, smtpPass: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--background, #fff)',
                    fontSize: 14,
                  }}
                />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)', display: 'block', marginTop: 4 }}>
                  Leave blank or as bullet marks to keep existing secret stored securely.
                </span>
              </div>
            </div>
          </div>

          {/* Column 2: Sender Identity & Automated Event Triggers */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Sender Identity */}
            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <ShieldCheck size={18} style={{ color: '#10b981' }} />
                <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Sender Identity</h2>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Display Name</label>
                  <input
                    type="text"
                    value={settings.fromName}
                    onChange={(e) => setSettings({ ...settings, fromName: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border, #cbd5e1)',
                      background: 'var(--background, #fff)',
                      fontSize: 14,
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>From Address</label>
                  <input
                    type="email"
                    value={settings.fromEmail}
                    onChange={(e) => setSettings({ ...settings, fromEmail: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border, #cbd5e1)',
                      background: 'var(--background, #fff)',
                      fontSize: 14,
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Reply-To Address (Optional)</label>
                <input
                  type="email"
                  placeholder="support@orbitahr.app"
                  value={settings.replyTo || ''}
                  onChange={(e) => setSettings({ ...settings, replyTo: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--background, #fff)',
                    fontSize: 14,
                  }}
                />
              </div>
            </div>

            {/* Event Triggers */}
            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <Zap size={18} style={{ color: '#f59e0b' }} />
                <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Automated Event Triggers</h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.autoConfirmDemo}
                    onChange={(e) => setSettings({ ...settings, autoConfirmDemo: e.target.checked })}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: 'block' }}>Auto-Confirm Demo Inquiries</span>
                    <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                      Automatically send a branded email confirming walkthrough details to the prospective client.
                    </span>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.notifyAdminOnDemo}
                    onChange={(e) => setSettings({ ...settings, notifyAdminOnDemo: e.target.checked })}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: 'block' }}>Alert Support/Sales on Demo Request</span>
                    <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                      Forward an immediate alert with prospect contact details to the team inbox.
                    </span>
                  </div>
                </label>

                {settings.notifyAdminOnDemo && (
                  <div style={{ marginLeft: 26 }}>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Support / Sales Inbox</label>
                    <input
                      type="email"
                      value={settings.adminNotificationEmail}
                      onChange={(e) => setSettings({ ...settings, adminNotificationEmail: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '6px 10px',
                        borderRadius: 6,
                        border: '1px solid var(--border, #cbd5e1)',
                        background: 'var(--background, #fff)',
                        fontSize: 13,
                      }}
                    />
                  </div>
                )}

                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.sendCredentialsOnCreate}
                    onChange={(e) => setSettings({ ...settings, sendCredentialsOnCreate: e.target.checked })}
                    style={{ marginTop: 3 }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: 'block' }}>Dispatch Tenant Credentials on Creation</span>
                    <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                      Automatically email workspace URL, slug, initial login email & temporary password to newly provisioned tenants.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </fieldset>}

        {/* Section: Live Connection Diagnostics */}
        {canTestConnection && canViewSettings && <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24, marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={18} style={{ color: '#0284c7' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Connection Diagnostics & Test Email</h2>
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginBottom: 16 }}>
            Perform a live socket handshake test against your mail server and dispatch a styled verification email to confirm end-to-end deliverability.
          </p>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, maxWidth: 600 }}>
            <input
              type="email"
              placeholder="recipient@example.com"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 6,
                border: '1px solid var(--border, #cbd5e1)',
                background: 'var(--background, #fff)',
                fontSize: 14,
              }}
            />
            <button
              onClick={handleRunDiagnostics}
              disabled={testing || !testEmail}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 18px',
                borderRadius: 6,
                background: '#0284c7',
                color: '#fff',
                border: 'none',
                fontWeight: 600,
                fontSize: 13,
                cursor: testing ? 'not-allowed' : 'pointer',
              }}
            >
              {testing ? <RefreshCw size={14} className="admin-spin" /> : <Send size={14} />}
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
          </div>

          {testResult && (
            <div
              style={{
                background: '#0f172a',
                color: '#f8fafc',
                borderRadius: 8,
                padding: 16,
                fontFamily: 'monospace',
                fontSize: 12,
                lineHeight: 1.6,
                overflowX: 'auto',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, color: testResult.success ? '#4ade80' : '#f87171' }}>
                {testResult.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <strong>{testResult.success ? 'Diagnostics Passed — Verification Email Sent' : 'Diagnostics Failed'}</strong>
              </div>
              {testResult.logs.map((log, i) => (
                <div key={i} style={{ color: log.includes('ERROR') ? '#fca5a5' : '#cbd5e1' }}>
                  {log}
                </div>
              ))}
            </div>
          )}
        </div>}

        {/* Section: Live Transmission Audit / Mail Logs */}
        {canViewMailLogs && <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} style={{ color: '#8b5cf6' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Live Transmission Audit & Dispatch Logs</h2>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setTimeout(loadLogs, 50);
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--border, #cbd5e1)',
                  fontSize: 12,
                  background: 'var(--background)',
                }}
              >
                <option value="">All Types</option>
                <option value="DEMO_CONFIRMATION">Demo Confirmation</option>
                <option value="DEMO_ADMIN_ALERT">Demo Admin Alert</option>
                <option value="TENANT_CREDENTIALS">Tenant Credentials</option>
                <option value="CAMPAIGN">Campaign Broadcast</option>
                <option value="TEST">Diagnostic Test</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setTimeout(loadLogs, 50);
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: 6,
                  border: '1px solid var(--border, #cbd5e1)',
                  fontSize: 12,
                  background: 'var(--background)',
                }}
              >
                <option value="">All Statuses</option>
                <option value="SENT">Sent</option>
                <option value="FAILED">Failed</option>
              </select>

              <button
                onClick={loadLogs}
                disabled={logsLoading}
                style={{
                  padding: '6px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border, #cbd5e1)',
                  background: 'var(--background)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                }}
              >
                <RefreshCw size={12} className={logsLoading ? 'admin-spin' : ''} /> Refresh
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border, #e2e8f0)', textAlign: 'left', color: 'var(--muted-foreground)' }}>
                  <th style={{ padding: '10px 12px', fontWeight: 600 }}>Dispatched At</th>
                  <th style={{ padding: '10px 12px', fontWeight: 600 }}>Recipient</th>
                  <th style={{ padding: '10px 12px', fontWeight: 600 }}>Type</th>
                  <th style={{ padding: '10px 12px', fontWeight: 600 }}>Subject</th>
                  <th style={{ padding: '10px 12px', fontWeight: 600 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: '32px 0', textAlign: 'center', color: 'var(--muted-foreground)' }}>
                      {logsLoading ? 'Loading transmission logs...' : 'No mail dispatches recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} style={{ borderBottom: '1px solid var(--border, #f1f5f9)' }}>
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: 'var(--muted-foreground)' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 500 }}>{log.to}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            background: '#f1f5f9',
                            color: '#475569',
                          }}
                        >
                          {log.emailType.replace('_', ' ')}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', color: 'var(--foreground)', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.subject}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '2px 8px',
                            borderRadius: 4,
                            fontSize: 11,
                            fontWeight: 600,
                            background: log.status === 'SENT' ? '#dcfce7' : '#fee2e2',
                            color: log.status === 'SENT' ? '#166534' : '#991b1b',
                          }}
                        >
                          {log.status === 'SENT' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                          {log.status}
                        </span>
                        {log.error && (
                          <div style={{ fontSize: 11, color: '#b91c1c', marginTop: 2 }}>{log.error}</div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>}
      </div>

  );
}
