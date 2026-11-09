'use client';

import { useEffect, useState } from 'react';
import { api, type SmtpSettings, type MailLog, type EmailTemplate } from '@/lib/api';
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
  Eye,
  X,
} from 'lucide-react';

type MailSettingsTab = 'settings' | 'test' | 'logs';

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
  const canViewTemplates = useHasPlatformPermission('templates.view');
  const canSendTemplates = useHasPlatformPermission('templates.send');
  const [testTemplates, setTestTemplates] = useState<EmailTemplate[]>([]);
  const [testTemplateId, setTestTemplateId] = useState('');
  const [testValues, setTestValues] = useState<Record<string, string>>({});
  const [testMode, setTestMode] = useState<'styled' | 'simple' | 'template'>('styled');
  const testTemplate = testTemplates.find((item) => item.id === testTemplateId);
  const [testEmail, setTestEmail] = useState('');
  const [testResult, setTestResult] = useState<{ success: boolean; logs: string[]; message?: string } | null>(null);

  // Mail logs state
  const [logs, setLogs] = useState<MailLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState<MailSettingsTab>('settings');
  const [selectedLog, setSelectedLog] = useState<MailLog | null>(null);
  const [logDetailLoading, setLogDetailLoading] = useState(false);
  const [logDetailError, setLogDetailError] = useState<string | null>(null);
  const [logPreviewMode, setLogPreviewMode] = useState<'preview' | 'text'>('preview');

  const visibleTabs: { id: MailSettingsTab; label: string; icon: typeof Sliders }[] = [];
  if (canViewSettings) visibleTabs.push({ id: 'settings', label: 'Settings', icon: Sliders });
  if (canViewSettings && canTestConnection) visibleTabs.push({ id: 'test', label: 'Test', icon: Terminal });
  if (canViewMailLogs) visibleTabs.push({ id: 'logs', label: 'Logs', icon: Clock });

  useEffect(() => {
    if (canViewSettings) loadSettings();
    else setLoading(false);
    if (canViewMailLogs) loadLogs();
  }, [canViewSettings, canViewMailLogs]);

  useEffect(() => {
    if (visibleTabs.length && !visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0]!.id);
    }
  }, [canViewSettings, canTestConnection, canViewMailLogs, activeTab]);

  useEffect(() => {
    if (!selectedLog) return;
    document.getElementById('mail-log-close')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedLog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLog]);

  useEffect(() => {
    if (!canViewTemplates || !canSendTemplates || activeTab !== 'test') return;
    let cancelled = false;
    api.getEmailTemplates().then((rows) => { if (!cancelled) setTestTemplates(rows.filter((row) => row.status === 'PUBLISHED')); }).catch((err) => { if (!cancelled) setError(err.message || 'Could not load templates.'); });
    return () => { cancelled = true; };
  }, [canViewTemplates, canSendTemplates, activeTab]);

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

  async function loadLogs(filters: { type?: string; status?: string } = {
    type: typeFilter || undefined,
    status: statusFilter || undefined,
  }) {
    setLogsLoading(true);
    try {
      const data = await api.getMailLogs({
        limit: 30,
        type: filters.type,
        status: filters.status,
      });
      setLogs(data.logs);
    } catch (err: any) {
      console.error('Failed to load mail logs:', err);
    } finally {
      setLogsLoading(false);
    }
  }

  async function openLog(log: MailLog) {
    setSelectedLog(log);
    setLogDetailError(null);
    setLogDetailLoading(true);
    setLogPreviewMode('preview');
    try {
      setSelectedLog(await api.getMailLog(log.id));
    } catch (err) {
      setLogDetailError(err instanceof Error ? err.message : 'Could not load this message.');
    } finally {
      setLogDetailLoading(false);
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

  async function handleSave(e?: React.FormEvent) {
    e?.preventDefault();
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

    if (testMode === 'template' && (!testTemplate || testTemplate.variables.some((variable) => variable.required && !testValues[variable.key]?.trim()))) { setError('Select a template and fill in its required fields.'); return; }
    setTesting(true);
    setError(null);
    setTestResult(null);

    try {
      if (testMode === 'template' && testTemplate) {
        await api.sendEmailTemplate(testTemplate.id, testEmail.trim(), testValues);
        setTestResult({ success: true, logs: [`Template “${testTemplate.name}” sent to ${testEmail.trim()} using saved SMTP settings.`] });
        void loadLogs();
        return;
      }
      const res = await api.testSmtpConnection({
        ...settings,
        recipientEmail: testEmail.trim(),
        testFormat: testMode === 'simple' ? 'simple' : 'styled',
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

  const selectedPreviewHtml = typeof selectedLog?.metadata?.previewHtml === 'string'
    ? selectedLog.metadata.previewHtml
    : '';
  const selectedPreviewText = typeof selectedLog?.metadata?.previewText === 'string'
    ? selectedLog.metadata.previewText
    : '';

  return (
    <>
      <div className="admin-page-container smtp-page">
        {/* Header */}
        <div className="admin-page-header">
          <div>
            <h1 className="admin-page-title">
              SMTP & Mailing
            </h1>
            <p className="admin-page-sub">
              Manage your mail server, sender identity, and automated emails.
            </p>
          </div>
          {canManageSettings && activeTab === 'settings' && <button
            type="button"
            onClick={() => void handleSave()}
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
              background: 'color-mix(in srgb, var(--surface) 92%, #ef4444)' ,
              border: '1px solid color-mix(in srgb, var(--border) 65%, #ef4444)' ,
              borderRadius: 8,
              padding: '12px 16px',
              color: 'var(--text-primary)' ,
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

        <div className="mail-settings-tabs" role="tablist" aria-label="Mail server settings">
          {visibleTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`mail-tab-${id}`}
              aria-selected={activeTab === id}
              aria-controls={`mail-panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1}
              className={`mail-settings-tab${activeTab === id ? ' is-active' : ''}`}
              onKeyDown={(event) => {
                const index = visibleTabs.findIndex((tab) => tab.id === id);
                let nextIndex = index;
                if (event.key === 'ArrowRight') nextIndex = (index + 1) % visibleTabs.length;
                else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + visibleTabs.length) % visibleTabs.length;
                else if (event.key === 'Home') nextIndex = 0;
                else if (event.key === 'End') nextIndex = visibleTabs.length - 1;
                else return;
                event.preventDefault();
                const nextTab = visibleTabs[nextIndex];
                if (!nextTab) return;
                setActiveTab(nextTab.id);
                if (nextTab.id === 'logs') void loadLogs();
                document.getElementById(`mail-tab-${nextTab.id}`)?.focus();
              }}
              onClick={() => {
                setActiveTab(id);
                if (id === 'logs') void loadLogs();
              }}
            >
              <Icon size={16} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>

        {visibleTabs.length === 0 && <div className="admin-empty">You don’t have permission to view mail settings, tests, or logs.</div>}

        {canViewSettings && activeTab === 'settings' && <fieldset id="mail-panel-settings" role="tabpanel" aria-labelledby="mail-tab-settings" disabled={!canManageSettings} className="smtp-settings-grid">
          {/* Column 1: Server Config & Presets */}
          <div className="admin-card smtp-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Server size={18} style={{ color: 'var(--primary)' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Mail Server & Provider</h2>
            </div>

            {/* Presets */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--muted-foreground)', marginBottom: 8, textTransform: 'uppercase' }}>
                One-Click Provider Presets
              </label>
              <div className="smtp-presets">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    aria-pressed={settings.preset === p.id}
                    className={`smtp-preset${settings.preset === p.id ? ' is-selected' : ''}`}
                  >
                    <span>{p.name}</span>
                    {settings.preset === p.id && <Check size={14} aria-hidden="true" />}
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
                  className="admin-input"
                />
              </div>

              <div className="smtp-field-pair">
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Port</label>
                  <input
                    type="number"
                    value={settings.smtpPort}
                    onChange={(e) => setSettings({ ...settings, smtpPort: parseInt(e.target.value) || 587 })}
                    className="admin-input"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Security</label>
                  <select
                    value={settings.smtpSecure ? 'true' : 'false'}
                    onChange={(e) => setSettings({ ...settings, smtpSecure: e.target.value === 'true' })}
                    className="admin-input"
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
                  className="admin-input"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>SMTP Password / Secret</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={settings.smtpPass || ''}
                  onChange={(e) => setSettings({ ...settings, smtpPass: e.target.value })}
                  className="admin-input"
                />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)', display: 'block', marginTop: 4 }}>
                  Leave blank or as bullet marks to keep existing secret stored securely.
                </span>
              </div>
            </div>
          </div>

          {/* Column 2: Sender Identity & Automated Event Triggers */}
          <div className="smtp-settings-stack">
            {/* Sender Identity */}
            <div className="admin-card smtp-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <ShieldCheck size={18} style={{ color: 'var(--primary)' }} />
                <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Sender Identity</h2>
              </div>

              <div className="smtp-field-pair smtp-sender-fields">
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Display Name</label>
                  <input
                    type="text"
                    value={settings.fromName}
                    onChange={(e) => setSettings({ ...settings, fromName: e.target.value })}
                    className="admin-input"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>From Address</label>
                  <input
                    type="email"
                    value={settings.fromEmail}
                    onChange={(e) => setSettings({ ...settings, fromEmail: e.target.value })}
                    className="admin-input"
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
                  className="admin-input"
                />
              </div>
            </div>

            {/* Event Triggers */}
            <div className="admin-card smtp-card smtp-events">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <Zap size={18} style={{ color: 'var(--primary)' }} />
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
                      className="admin-input"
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
        {canTestConnection && canViewSettings && activeTab === 'test' && <div id="mail-panel-test" role="tabpanel" aria-labelledby="mail-tab-test" className="admin-card smtp-card smtp-test-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={18} style={{ color: 'var(--primary)' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Connection Diagnostics & Test Email</h2>
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginBottom: 16 }}>
            Verify your SMTP connection with a styled or simple email, or send a published template with sample information.
          </p>

          <form className="mail-test-form" onSubmit={(event) => { event.preventDefault(); void handleRunDiagnostics(); }}>
            <div className="mail-test-fields">
              <label className="template-field">Recipient email<input className="admin-input" type="email" required placeholder="recipient@example.com" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} disabled={testing}/></label>
              <label className="template-field">Test email type<select className="admin-input" value={testMode} disabled={testing} onChange={(event) => { setTestMode(event.target.value as typeof testMode); setTestResult(null); }}><option value="styled">Styled verification email</option><option value="simple">Simple plain-text email</option>{canViewTemplates && canSendTemplates && <option value="template">Published email template</option>}</select></label>
            </div>
            {testMode === 'template' && <div className="mail-test-template">
              <label className="template-field">Email template<select className="admin-input" required value={testTemplateId} disabled={testing} onChange={(event) => { setTestTemplateId(event.target.value); setTestValues({}); setTestResult(null); }}><option value="">{testTemplates.length ? 'Select a published template' : 'No published templates available'}</option>{testTemplates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label>
              {testTemplate && <><div className="mail-test-fields">{testTemplate.variables.filter((variable) => variable.key !== 'brandLogoUrl').map((variable) => <label className="template-field" key={variable.key}>{variable.label || variable.key}{variable.required ? ' (required)' : ' (optional)'}<input className="admin-input" disabled={testing} required={variable.required} value={testValues[variable.key] ?? ''} onChange={(event) => setTestValues((values) => ({ ...values, [variable.key]: event.target.value }))} placeholder={`Sample ${variable.label || variable.key}`}/></label>)}</div><div className="mail-test-subject"><strong>Subject:</strong> {testTemplate.subject.replace(/\{\{\s*(\w+)\s*\}\}/g, (token, key) => testValues[key] || token)}</div><iframe className="mail-test-preview" title="Template test email preview" sandbox="" srcDoc={testTemplate.htmlBody.replace(/\{\{\s*(\w+)\s*\}\}/g, (token, key) => { const value = testValues[key]; return value ? value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!) : token; })}/></>}
              <p className="mail-test-help">Template tests use saved SMTP settings. Publish templates in Email Templates to make them available here.</p>
            </div>}
            {testMode === 'simple' && <div className="mail-test-simple"><strong>Subject: OrbitaHR simple email test</strong><p>This is a simple test email from OrbitaHR. Your SMTP connection is working.</p></div>}
            <div className="mail-test-actions"><button type="submit" className="admin-btn admin-btn-primary" disabled={testing || !testEmail.trim() || (testMode === 'template' && !testTemplate)}>{testing ? <RefreshCw size={16} className="admin-spin"/> : <Send size={16}/>} {testing ? 'Sending test…' : testMode === 'template' ? 'Send template test' : testMode === 'simple' ? 'Send simple test' : 'Test connection & send'}</button><span className="mail-test-help">Sends one email to the recipient above.</span></div>
          </form>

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
                <strong>{testResult.success ? 'Test Passed — Email Sent' : 'Diagnostics Failed'}</strong>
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
        {canViewMailLogs && activeTab === 'logs' && <div id="mail-panel-logs" role="tabpanel" aria-labelledby="mail-tab-logs" className="admin-card smtp-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} style={{ color: 'var(--primary)' }} />
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Live Transmission Audit & Dispatch Logs</h2>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                value={typeFilter}
                onChange={(e) => {
                  const type = e.target.value;
                  setTypeFilter(type);
                  void loadLogs({ type: type || undefined, status: statusFilter || undefined });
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
                <option value="TEMPLATE">Email Template</option>
                <option value="TEST">Diagnostic Test</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  const status = e.target.value;
                  setStatusFilter(status);
                  void loadLogs({ type: typeFilter || undefined, status: status || undefined });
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
                  <th style={{ padding: '10px 12px', fontWeight: 600, textAlign: 'right' }}>Message</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '32px 0', textAlign: 'center', color: 'var(--muted-foreground)' }}>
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
                            background: 'var(--surface-raised)',
                            color: 'var(--text-secondary)',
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
                            background: log.status === 'SENT' ? 'color-mix(in srgb, var(--surface) 85%, #10b981)' : 'color-mix(in srgb, var(--surface) 85%, #ef4444)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {log.status === 'SENT' ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                          {log.status}
                        </span>
                        {log.error && (
                          <div style={{ fontSize: 11, color: 'var(--text-primary)' , marginTop: 2 }}>{log.error}</div>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                        <button type="button" onClick={() => void openLog(log)} className="admin-btn admin-btn-ghost admin-btn-sm" aria-label={`View email to ${log.to}: ${log.subject}`}>
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>}
      </div>

      {selectedLog && (
        <div className="admin-modal-overlay mail-log-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedLog(null); }}>
          <section className="admin-modal mail-log-modal" role="dialog" aria-modal="true" aria-labelledby="mail-log-title">
            <div className="admin-modal-header">
              <div>
                <h2 id="mail-log-title" className="admin-modal-title">Sent email</h2>
                <p className="admin-modal-subtitle">{selectedLog.subject}</p>
              </div>
              <button id="mail-log-close" type="button" onClick={() => setSelectedLog(null)} className="admin-modal-close" aria-label="Close message preview"><X size={18} /></button>
            </div>
            <div className="admin-modal-body mail-log-body">
              <dl className="mail-log-details">
                <div><dt>Recipient</dt><dd>{selectedLog.to}</dd></div>
                <div><dt>Type</dt><dd>{selectedLog.emailType.replaceAll('_', ' ')}</dd></div>
                <div><dt>Status</dt><dd>{selectedLog.status}</dd></div>
                <div><dt>Sent at</dt><dd>{new Date(selectedLog.createdAt).toLocaleString()}</dd></div>
              </dl>
              {selectedLog.error && <div className="admin-alert-error"><AlertCircle size={16} />{selectedLog.error}</div>}
              <div className="mail-log-preview-header">
                <h3>Message content</h3>
                <div className="mail-log-preview-switch" role="tablist" aria-label="Message format">
                  <button type="button" role="tab" aria-selected={logPreviewMode === 'preview'} onClick={() => setLogPreviewMode('preview')}>Email preview</button>
                  <button type="button" role="tab" aria-selected={logPreviewMode === 'text'} onClick={() => setLogPreviewMode('text')}>Plain text</button>
                </div>
              </div>
              {logDetailLoading ? (
                <div className="admin-empty"><RefreshCw size={16} className="admin-spin" /> Loading message…</div>
              ) : logDetailError ? (
                <div className="admin-alert-error"><AlertCircle size={16} />{logDetailError}</div>
              ) : logPreviewMode === 'preview' && selectedPreviewHtml ? (
                <iframe className="mail-log-iframe" title={`Email preview: ${selectedLog.subject}`} sandbox="" referrerPolicy="no-referrer" srcDoc={selectedPreviewHtml} />
              ) : logPreviewMode === 'text' && selectedPreviewText ? (
                <pre className="mail-log-plain-text">{selectedPreviewText}</pre>
              ) : (
                <div className="admin-empty">This older mail log does not include a saved message preview.</div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button type="button" onClick={() => setSelectedLog(null)} className="admin-btn admin-btn-primary">Close</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
