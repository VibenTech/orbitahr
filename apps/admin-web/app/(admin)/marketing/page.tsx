'use client';

import { useEffect, useState } from 'react';
import { Shell } from '@/components/shell';
import {
  api,
  type MarketingStats,
  type MarketingLead,
  type MarketingCampaign,
} from '@/lib/api';
import {
  Megaphone,
  Users,
  Send,
  Mail,
  Plus,
  Eye,
  Smartphone,
  Monitor,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Sparkles,
  RefreshCw,
  Search,
  Filter,
} from 'lucide-react';

const CURATED_TEMPLATES = [
  {
    id: 'feature_release_2026',
    name: 'OrbitaHR 2026 Feature Release',
    subject: 'Introducing OrbitaHR 2.0 — Next-Gen HRMS & Automated Payroll',
    previewText: 'Explore multi-currency payroll, automated shifts, and enhanced compliance matrices.',
    html: `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
  <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 36px 24px; text-align: center; color: #ffffff;">
    <h1 style="margin: 0 0 8px; font-size: 26px; font-weight: 800; letter-spacing: -0.02em;">OrbitaHR 2.0 is Here</h1>
    <p style="margin: 0; font-size: 15px; opacity: 0.9;">Supercharge your team operations with intelligent automation</p>
  </div>
  <div style="padding: 32px 24px; color: #1e293b; line-height: 1.6;">
    <h2 style="font-size: 18px; margin-top: 0; color: #0f172a;">What's New in This Release</h2>
    <ul style="padding-left: 20px; font-size: 14px; color: #334155;">
      <li style="margin-bottom: 10px;"><strong>Automated Multi-Jurisdiction Payroll:</strong> Run compliant salary distributions and deduction rollups in seconds.</li>
      <li style="margin-bottom: 10px;"><strong>Intelligent Shift Scheduling:</strong> Auto-detect overnight shift rollovers and overtime triggers.</li>
      <li style="margin-bottom: 10px;"><strong>Atomic Leave Concurrency:</strong> Zero risk of double-spend on annual leave balances.</li>
    </ul>
    <div style="text-align: center; margin: 32px 0 16px;">
      <a href="https://orbitahr.app/demo" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 12px 28px; border-radius: 8px; font-weight: 600; text-decoration: none; font-size: 14px;">
        Schedule a Live Walkthrough →
      </a>
    </div>
  </div>
  <div style="background: #f8fafc; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
    OrbitaHR Platform · <a href="https://orbitahr.app" style="color: #6366f1;">orbitahr.app</a>
  </div>
</div>`,
  },
  {
    id: 'webinar_invite',
    name: 'HR Leadership Webinar Invitation',
    subject: 'Exclusive Webinar: Building High-Performance Remote Teams in 2026',
    previewText: 'Join industry experts to discuss modern headcount planning and employee retention.',
    html: `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
  <div style="background: #0f172a; padding: 32px 24px; text-align: center; color: #ffffff;">
    <span style="background: #3b82f6; color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 3px 10px; border-radius: 20px; letter-spacing: 0.05em;">Live Workshop</span>
    <h1 style="margin: 12px 0 6px; font-size: 24px; font-weight: 700;">Modern Workforce Strategy</h1>
    <p style="margin: 0; font-size: 14px; color: #94a3b8;">Thursday, 3:00 PM EST · Interactive Q&A Session</p>
  </div>
  <div style="padding: 28px 24px; color: #334155; font-size: 14px; line-height: 1.6;">
    <p>Hi there,</p>
    <p>Managing distributed teams requires real-time visibility into attendance, morale, and performance metrics without micro-management.</p>
    <p>In this 45-minute masterclass, we will cover key techniques to streamline onboarding, reduce payroll processing times by 80%, and maintain airtight compliance.</p>
    <div style="text-align: center; margin: 28px 0;">
      <a href="https://orbitahr.app" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none;">
        Reserve Your Free Spot →
      </a>
    </div>
  </div>
</div>`,
  },
  {
    id: 'payroll_quickstart',
    name: 'Payroll Automation Quickstart Guide',
    subject: 'How to cut your monthly payroll run from days to minutes',
    previewText: 'A step-by-step guide to automated allowances, tax formulas, and direct deposit files.',
    html: `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
  <div style="background: #059669; padding: 32px 24px; text-align: center; color: #ffffff;">
    <h1 style="margin: 0 0 8px; font-size: 24px; font-weight: 700;">Payroll Made Effortless</h1>
    <p style="margin: 0; font-size: 14px; opacity: 0.9;">Best practices for zero-error payroll cycles</p>
  </div>
  <div style="padding: 28px 24px; color: #334155; font-size: 14px; line-height: 1.6;">
    <p>Manual payroll spreadsheets introduce errors, delay payouts, and frustrate employees.</p>
    <p>With OrbitaHR's automated payroll engine:</p>
    <ul style="padding-left: 20px;">
      <li>Dynamic tax and deduction components update automatically.</li>
      <li>Salary revision histories are tracked with full auditability.</li>
      <li>One-click export ready for banking and accounting tools.</li>
    </ul>
  </div>
</div>`,
  },
];

export default function MarketingPage() {
  const [activeTab, setActiveTab] = useState<'campaigns' | 'studio' | 'leads'>('campaigns');
  const [stats, setStats] = useState<MarketingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Campaigns list
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);

  // Studio form
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [targetAudience, setTargetAudience] = useState<'ALL_LEADS' | 'DEMO_REQUESTERS' | 'TENANT_ADMINS' | 'SUBSCRIBERS'>('ALL_LEADS');
  const [contentHtml, setContentHtml] = useState(CURATED_TEMPLATES[0]!.html);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [testRecipient, setTestRecipient] = useState('');
  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Leads list
  const [leads, setLeads] = useState<MarketingLead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadSourceFilter, setLeadSourceFilter] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadCompany, setNewLeadCompany] = useState('');
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [sData, cData] = await Promise.all([
        api.getMarketingStats(),
        api.getMarketingCampaigns(),
      ]);
      setStats(sData);
      setCampaigns(cData);
    } catch (err: any) {
      setError(err.message || 'Failed to load marketing dashboard');
    } finally {
      setLoading(false);
    }
  }

  async function loadLeads() {
    setLeadsLoading(true);
    try {
      const data = await api.getMarketingLeads({
        q: leadSearch || undefined,
        source: leadSourceFilter || undefined,
      });
      setLeads(data.leads);
    } catch (err: any) {
      console.error('Failed to load leads:', err);
    } finally {
      setLeadsLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === 'leads') {
      loadLeads();
    }
  }, [activeTab, leadSearch, leadSourceFilter]);

  function handleSelectTemplate(tmplId: string) {
    const tmpl = CURATED_TEMPLATES.find((t) => t.id === tmplId);
    if (!tmpl) return;
    setTitle(tmpl.name);
    setSubject(tmpl.subject);
    setPreviewText(tmpl.previewText);
    setContentHtml(tmpl.html);
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!title || !subject || !contentHtml) {
      setNotification({ type: 'error', message: 'Please fill in all required campaign fields.' });
      return;
    }

    setIsSubmitting(true);
    setNotification(null);
    try {
      const newCampaign = await api.createMarketingCampaign({
        title,
        subject,
        previewText,
        contentHtml,
        targetAudience,
      });
      setNotification({ type: 'success', message: 'Campaign draft created successfully.' });
      setCampaigns([newCampaign, ...campaigns]);
      setActiveTab('campaigns');
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to create campaign' });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSendTest(campaignId: string) {
    setNotification(null);
    try {
      const res = await api.sendTestCampaign(campaignId, testRecipient || undefined);
      setNotification({ type: 'success', message: res.message || 'Test email dispatched.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to send test email' });
    }
  }

  async function handleBroadcast(campaignId: string) {
    if (!confirm('Are you sure you want to broadcast this campaign to the selected audience segment?')) {
      return;
    }

    setBroadcastingId(campaignId);
    setNotification(null);
    try {
      const res = await api.broadcastCampaign(campaignId);
      setNotification({ type: 'success', message: res.message });
      loadAll();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Broadcast failed' });
    } finally {
      setBroadcastingId(null);
    }
  }

  async function handleAddLead(e: React.FormEvent) {
    e.preventDefault();
    if (!newLeadEmail) return;

    try {
      await api.createMarketingLead({
        email: newLeadEmail,
        name: newLeadName || undefined,
        company: newLeadCompany || undefined,
        source: 'MANUAL',
      });
      setShowAddLeadModal(false);
      setNewLeadEmail('');
      setNewLeadName('');
      setNewLeadCompany('');
      setNotification({ type: 'success', message: 'Lead added to audience directory.' });
      loadLeads();
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to add lead');
    }
  }

  return (
    <Shell>
      <div style={{ maxWidth: 1200, margin: '0 auto', paddingBottom: 48 }}>
        {/* Top Header */}
        <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: 'var(--foreground)' }}>
              Marketing & Growth Hub
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted-foreground)' }}>
              Create targeted campaigns, manage prospective leads, and broadcast announcements to your audience.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => {
                handleSelectTemplate('feature_release_2026');
                setActiveTab('studio');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 16px',
                borderRadius: 8,
                background: '#4f46e5',
                color: '#fff',
                border: 'none',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <Plus size={16} /> New Campaign
            </button>
          </div>
        </div>

        {notification && (
          <div
            style={{
              background: notification.type === 'success' ? '#f0fdf4' : '#fef2f2',
              border: `1px solid ${notification.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
              borderRadius: 8,
              padding: '12px 16px',
              color: notification.type === 'success' ? '#166534' : '#b91c1c',
              fontSize: 14,
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{notification.message}</span>
          </div>
        )}

        {/* Analytics Cards */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 10, padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--muted-foreground)', fontSize: 13, fontWeight: 500 }}>
                <span>Total Reachable Audience</span>
                <Users size={16} style={{ color: '#6366f1' }} />
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: 'var(--foreground)' }}>
                {stats.totalAudience.toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>
                {stats.demoProspects} demo requesters · {stats.subscribedLeads} subscribers
              </div>
            </div>

            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 10, padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--muted-foreground)', fontSize: 13, fontWeight: 500 }}>
                <span>Dispatched Emails</span>
                <Send size={16} style={{ color: '#10b981' }} />
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: 'var(--foreground)' }}>
                {stats.totalEmailsDispatched.toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>
                Across {stats.totalCampaigns} total campaigns
              </div>
            </div>

            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 10, padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--muted-foreground)', fontSize: 13, fontWeight: 500 }}>
                <span>Avg. Open Rate</span>
                <Eye size={16} style={{ color: '#0284c7' }} />
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: 'var(--foreground)' }}>
                {stats.avgOpenRate}%
              </div>
              <div style={{ fontSize: 12, color: '#10b981', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                <TrendingUp size={12} /> Industry standard benchmark
              </div>
            </div>

            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 10, padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--muted-foreground)', fontSize: 13, fontWeight: 500 }}>
                <span>Avg. Click Rate</span>
                <Sparkles size={16} style={{ color: '#f59e0b' }} />
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8, color: 'var(--foreground)' }}>
                {stats.avgClickRate}%
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>
                Call-to-action interactions
              </div>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border, #e2e8f0)', marginBottom: 24 }}>
          <button
            onClick={() => setActiveTab('campaigns')}
            style={{
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'campaigns' ? '2px solid #4f46e5' : '2px solid transparent',
              color: activeTab === 'campaigns' ? '#4f46e5' : 'var(--muted-foreground)',
              cursor: 'pointer',
            }}
          >
            Campaigns ({campaigns.length})
          </button>
          <button
            onClick={() => setActiveTab('studio')}
            style={{
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'studio' ? '2px solid #4f46e5' : '2px solid transparent',
              color: activeTab === 'studio' ? '#4f46e5' : 'var(--muted-foreground)',
              cursor: 'pointer',
            }}
          >
            Campaign Studio & Templates
          </button>
          <button
            onClick={() => setActiveTab('leads')}
            style={{
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 600,
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'leads' ? '2px solid #4f46e5' : '2px solid transparent',
              color: activeTab === 'leads' ? '#4f46e5' : 'var(--muted-foreground)',
              cursor: 'pointer',
            }}
          >
            Audience & Leads Directory
          </button>
        </div>

        {/* Tab 1: Campaigns List */}
        {activeTab === 'campaigns' && (
          <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>All Marketing Campaigns</h2>
              <button
                onClick={loadAll}
                disabled={loading}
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
                <RefreshCw size={12} className={loading ? 'admin-spin' : ''} /> Refresh
              </button>
            </div>

            {campaigns.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--muted-foreground)' }}>
                <Megaphone size={36} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                <p style={{ fontSize: 15, fontWeight: 500, margin: 0 }}>No campaigns created yet</p>
                <p style={{ fontSize: 13, margin: '4px 0 16px' }}>Compose your first newsletter or feature release in Campaign Studio.</p>
                <button
                  onClick={() => setActiveTab('studio')}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 6,
                    background: '#4f46e5',
                    color: '#fff',
                    border: 'none',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Open Campaign Studio
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    style={{
                      border: '1px solid var(--border, #e2e8f0)',
                      borderRadius: 8,
                      padding: 18,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'var(--background, #f8fafc)',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0, marginRight: 20 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{camp.title}</h3>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 4,
                            background: camp.status === 'SENT' ? '#dcfce7' : '#f1f5f9',
                            color: camp.status === 'SENT' ? '#166534' : '#475569',
                          }}
                        >
                          {camp.status}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            padding: '2px 8px',
                            borderRadius: 4,
                            background: '#e0e7ff',
                            color: '#3730a3',
                          }}
                        >
                          Target: {camp.targetAudience.replace('_', ' ')}
                        </span>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--muted-foreground)', margin: '0 0 6px' }}>
                        Subject: <strong>{camp.subject}</strong>
                      </p>
                      <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                        Created: {new Date(camp.createdAt).toLocaleDateString()}
                        {camp.sentAt && ` · Dispatched: ${new Date(camp.sentAt).toLocaleString()} (${camp.sentCount} delivered)`}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button
                        onClick={() => handleSendTest(camp.id)}
                        style={{
                          padding: '7px 12px',
                          borderRadius: 6,
                          border: '1px solid var(--border, #cbd5e1)',
                          background: 'var(--card, #fff)',
                          fontSize: 12,
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        Send Test
                      </button>

                      {camp.status !== 'SENT' && (
                        <button
                          onClick={() => handleBroadcast(camp.id)}
                          disabled={broadcastingId === camp.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '7px 14px',
                            borderRadius: 6,
                            background: '#10b981',
                            color: '#fff',
                            border: 'none',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: broadcastingId === camp.id ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {broadcastingId === camp.id ? <RefreshCw size={12} className="admin-spin" /> : <Send size={12} />}
                          {broadcastingId === camp.id ? 'Broadcasting...' : 'Broadcast Now'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Campaign Studio & Live Preview */}
        {activeTab === 'studio' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(380px, 1fr) minmax(400px, 1fr)', gap: 24 }}>
            {/* Left: Editor */}
            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, margin: '0 0 16px' }}>Campaign Editor</h2>

              {/* Template Selector */}
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--muted-foreground)', marginBottom: 6, textTransform: 'uppercase' }}>
                  Load Curated Template
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {CURATED_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTemplate(t.id)}
                      style={{
                        padding: '8px 12px',
                        fontSize: 13,
                        textAlign: 'left',
                        borderRadius: 6,
                        border: '1px solid var(--border, #cbd5e1)',
                        background: 'var(--background, #f8fafc)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span style={{ fontWeight: 500 }}>{t.name}</span>
                      <Sparkles size={14} style={{ color: '#6366f1' }} />
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleCreateCampaign} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Campaign Internal Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Q3 Feature Release Newsletter"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #cbd5e1)', background: 'var(--background)', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Email Subject Line</label>
                  <input
                    type="text"
                    placeholder="e.g. OrbitaHR 2026: Next-Gen Payroll & Leave"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #cbd5e1)', background: 'var(--background)', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Preview / Preheader Text</label>
                  <input
                    type="text"
                    placeholder="Short snippet visible in client email inboxes"
                    value={previewText}
                    onChange={(e) => setPreviewText(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #cbd5e1)', background: 'var(--background)', fontSize: 14 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Target Audience Segment</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as any)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #cbd5e1)', background: 'var(--background)', fontSize: 14 }}
                  >
                    <option value="ALL_LEADS">All Leads & Demo Requesters</option>
                    <option value="DEMO_REQUESTERS">Demo Requesters Only</option>
                    <option value="TENANT_ADMINS">Active Tenant Administrators</option>
                    <option value="SUBSCRIBERS">Newsletter Subscribers Only</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>HTML Content</label>
                  <textarea
                    rows={12}
                    value={contentHtml}
                    onChange={(e) => setContentHtml(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border, #cbd5e1)',
                      background: 'var(--background)',
                      fontFamily: 'monospace',
                      fontSize: 12,
                      lineHeight: 1.5,
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    style={{
                      flex: 1,
                      padding: '10px 18px',
                      borderRadius: 6,
                      background: '#4f46e5',
                      color: '#fff',
                      border: 'none',
                      fontWeight: 600,
                      fontSize: 14,
                      cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isSubmitting ? 'Saving...' : 'Save as Campaign Draft'}
                  </button>
                </div>
              </form>
            </div>

            {/* Right: Live Interactive Preview */}
            <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Interactive Preview</h2>
                <div style={{ display: 'flex', gap: 4, background: 'var(--background, #f1f5f9)', padding: 3, borderRadius: 6 }}>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 4,
                      border: 'none',
                      background: previewDevice === 'desktop' ? '#fff' : 'transparent',
                      color: previewDevice === 'desktop' ? '#0f172a' : 'var(--muted-foreground)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    <Monitor size={14} /> Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 4,
                      border: 'none',
                      background: previewDevice === 'mobile' ? '#fff' : 'transparent',
                      color: previewDevice === 'mobile' ? '#0f172a' : 'var(--muted-foreground)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  >
                    <Smartphone size={14} /> Mobile
                  </button>
                </div>
              </div>

              {/* Viewport Frame */}
              <div
                style={{
                  flex: 1,
                  background: '#f8fafc',
                  border: '1px solid var(--border, #cbd5e1)',
                  borderRadius: 8,
                  padding: previewDevice === 'mobile' ? '24px 0' : '16px',
                  display: 'flex',
                  justifyContent: 'center',
                  overflowY: 'auto',
                  maxHeight: 520,
                }}
              >
                <div
                  style={{
                    width: previewDevice === 'mobile' ? '340px' : '100%',
                    background: '#fff',
                    borderRadius: previewDevice === 'mobile' ? 16 : 8,
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    overflow: 'hidden',
                  }}
                  dangerouslySetInnerHTML={{ __html: contentHtml }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Audience & Leads Directory */}
        {activeTab === 'leads' && (
          <div style={{ background: 'var(--card, #fff)', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Audience & Prospective Leads</h2>
                <p style={{ fontSize: 13, color: 'var(--muted-foreground)', margin: '2px 0 0' }}>
                  Directory of prospect inquiries, converted leads, and subscribers.
                </p>
              </div>
              <button
                onClick={() => setShowAddLeadModal(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 6,
                  background: '#4f46e5',
                  color: '#fff',
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} /> Add Lead
              </button>
            </div>

            {/* Search & Filters */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted-foreground)' }} />
                <input
                  type="text"
                  placeholder="Search by email, name, or company..."
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 34px',
                    borderRadius: 6,
                    border: '1px solid var(--border, #cbd5e1)',
                    background: 'var(--background)',
                    fontSize: 13,
                  }}
                />
              </div>

              <select
                value={leadSourceFilter}
                onChange={(e) => setLeadSourceFilter(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--border, #cbd5e1)',
                  background: 'var(--background)',
                  fontSize: 13,
                }}
              >
                <option value="">All Sources</option>
                <option value="DEMO_REQUEST">Demo Requests</option>
                <option value="NEWSLETTER">Newsletter</option>
                <option value="CONTACT">Contact Form</option>
                <option value="MANUAL">Manual Add</option>
              </select>
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border, #e2e8f0)', textAlign: 'left', color: 'var(--muted-foreground)' }}>
                    <th style={{ padding: '10px 12px', fontWeight: 600 }}>Email Address</th>
                    <th style={{ padding: '10px 12px', fontWeight: 600 }}>Contact / Company</th>
                    <th style={{ padding: '10px 12px', fontWeight: 600 }}>Source</th>
                    <th style={{ padding: '10px 12px', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '10px 12px', fontWeight: 600 }}>Added Date</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: '32px 0', textAlign: 'center', color: 'var(--muted-foreground)' }}>
                        {leadsLoading ? 'Loading audience directory...' : 'No leads found.'}
                      </td>
                    </tr>
                  ) : (
                    leads.map((lead) => (
                      <tr key={lead.id} style={{ borderBottom: '1px solid var(--border, #f1f5f9)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 600 }}>{lead.email}</td>
                        <td style={{ padding: '10px 12px' }}>
                          {lead.name || '—'} {lead.company ? `(${lead.company})` : ''}
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 11, background: '#f1f5f9', color: '#475569' }}>
                            {lead.source}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 4,
                              fontSize: 11,
                              fontWeight: 600,
                              background: lead.status === 'CONVERTED' ? '#dcfce7' : lead.status === 'SUBSCRIBED' ? '#e0e7ff' : '#fee2e2',
                              color: lead.status === 'CONVERTED' ? '#166534' : lead.status === 'SUBSCRIBED' ? '#3730a3' : '#991b1b',
                            }}
                          >
                            {lead.status}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px', color: 'var(--muted-foreground)' }}>
                          {new Date(lead.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Add Lead Modal */}
        {showAddLeadModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 50,
            }}
          >
            <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: '100%', maxWidth: 440 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Add Lead to Audience</h3>
              <form onSubmit={handleAddLead} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Email Address *</label>
                  <input
                    type="email"
                    required
                    value={newLeadEmail}
                    onChange={(e) => setNewLeadEmail(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Contact Name</label>
                  <input
                    type="text"
                    value={newLeadName}
                    onChange={(e) => setNewLeadName(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>Company Name</label>
                  <input
                    type="text"
                    value={newLeadCompany}
                    onChange={(e) => setNewLeadCompany(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #cbd5e1' }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => setShowAddLeadModal(false)}
                    style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={{ padding: '8px 16px', borderRadius: 6, background: '#4f46e5', color: '#fff', border: 'none', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Add Lead
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
