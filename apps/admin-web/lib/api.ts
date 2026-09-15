async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined' && !window.location.pathname.endsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }

  const raw = await res.text();
  let parsed: unknown = undefined;
  if (raw) {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      parsed = undefined;
    }
  }

  if (!res.ok) {
    const body = (parsed ?? {}) as {
      error?: string;
      message?: string;
      success?: boolean;
    };
    throw new Error(body.message || body.error || `HTTP ${res.status}`);
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    'success' in parsed &&
    (parsed as { success?: unknown }).success === true &&
    'data' in parsed
  ) {
    return (parsed as { data: T }).data;
  }

  return parsed as T;
}

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
}

export interface PublicJob {
  id: string;
  title: string;
  description: string;
  department: string;
  location: string;
  type: string;
  isRemote: boolean;
  salaryRange?: string;
  postedAt: string;
  requirements?: string;
  benefits?: string;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  subdomain: string | null;
  customDomain: string | null;
  plan: string;
  features: string[];
  isActive: boolean;
  maxUsers: number;
  trialEndsAt: string | null;
  createdAt: string;
  updatedAt?: string;
  deletedAt: string | null;
  adminEmail: string;
  billingEmail?: string | null;
  userCount?: number;
  departmentCount?: number;
}

export interface DemoRequest {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  companySize: string;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'SCHEDULED' | 'CONVERTED' | 'REJECTED';
  notes: string | null;
  convertedTenantId: string | null;
  createdAt: string;
}

export interface Metrics {
  tenants: {
    total: number;
    active: number;
    trial: number;
    suspended: number;
  };
  planBreakdown: { plan: string; count: number }[];
  users: { total: number };
  demoRequests: { pending: number };
}

export interface TenantUsage {
  currentMonth: string;
  apiCallsThisMonth: number;
  loginsThisMonth: number;
  storageBytes: number;
  activeUsers: number;
  featureUsage: Record<string, number>;
  history: { month: string; apiCalls: number }[];
}

export interface SmtpSettings {
  smtpHost?: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string | null;
  smtpPass?: string | null;
  fromEmail: string;
  fromName: string;
  replyTo?: string | null;
  preset: string;
  autoConfirmDemo: boolean;
  notifyAdminOnDemo: boolean;
  adminNotificationEmail: string;
  sendCredentialsOnCreate: boolean;
  updatedAt?: string;
}

export interface MailLog {
  id: string;
  to: string;
  subject: string;
  emailType: 'DEMO_CONFIRMATION' | 'DEMO_ADMIN_ALERT' | 'TENANT_CREDENTIALS' | 'CAMPAIGN' | 'TEST';
  status: 'SENT' | 'FAILED' | 'PENDING';
  error?: string | null;
  metadata?: any;
  createdAt: string;
}

export interface MarketingStats {
  totalAudience: number;
  subscribedLeads: number;
  demoProspects: number;
  totalCampaigns: number;
  totalEmailsDispatched: number;
  avgOpenRate: number;
  avgClickRate: number;
}

export interface MarketingLead {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  source: 'DEMO_REQUEST' | 'NEWSLETTER' | 'CONTACT' | 'MANUAL';
  status: 'SUBSCRIBED' | 'UNSUBSCRIBED' | 'CONVERTED';
  createdAt: string;
}

export interface MarketingCampaign {
  id: string;
  title: string;
  subject: string;
  previewText?: string | null;
  contentHtml: string;
  targetAudience: 'ALL_LEADS' | 'DEMO_REQUESTERS' | 'TENANT_ADMINS' | 'SUBSCRIBERS';
  templateId?: string | null;
  status: 'DRAFT' | 'SENT' | 'SCHEDULED';
  sentAt?: string | null;
  sentCount: number;
  openCount: number;
  clickCount: number;
  createdAt: string;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'DELETE', ...(body !== undefined && { body: JSON.stringify(body) }) }),

  // ── SMTP & Settings ────────────────────────────────────────────────────────
  getSmtpSettings: () => request<SmtpSettings>('/api/platform/settings/smtp'),
  updateSmtpSettings: (data: Partial<SmtpSettings>) =>
    request<SmtpSettings>('/api/platform/settings/smtp', { method: 'PUT', body: JSON.stringify(data) }),
  testSmtpConnection: (data: Partial<SmtpSettings> & { recipientEmail: string }) =>
    request<{ success: boolean; logs: string[]; message?: string }>('/api/platform/settings/smtp/test', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMailLogs: (params?: { page?: number; limit?: number; type?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.type) q.set('type', params.type);
    if (params?.status) q.set('status', params.status);
    return request<{ logs: MailLog[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/api/platform/settings/mail-logs?${q.toString()}`,
    );
  },

  // ── Marketing & Growth ─────────────────────────────────────────────────────
  getMarketingStats: () => request<MarketingStats>('/api/platform/marketing/stats'),
  getMarketingLeads: (params?: { page?: number; limit?: number; q?: string; source?: string }) => {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.q) q.set('q', params.q);
    if (params?.source) q.set('source', params.source);
    return request<{ leads: MarketingLead[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(
      `/api/platform/marketing/leads?${q.toString()}`,
    );
  },
  createMarketingLead: (data: { email: string; name?: string; company?: string; source?: string }) =>
    request<MarketingLead>('/api/platform/marketing/leads', { method: 'POST', body: JSON.stringify(data) }),
  getMarketingCampaigns: () => request<MarketingCampaign[]>('/api/platform/marketing/campaigns'),
  createMarketingCampaign: (data: {
    title: string;
    subject: string;
    previewText?: string;
    contentHtml: string;
    targetAudience: 'ALL_LEADS' | 'DEMO_REQUESTERS' | 'TENANT_ADMINS' | 'SUBSCRIBERS';
    templateId?: string;
  }) => request<MarketingCampaign>('/api/platform/marketing/campaigns', { method: 'POST', body: JSON.stringify(data) }),
  sendTestCampaign: (id: string, testEmail?: string) =>
    request<{ success: boolean; message: string }>(`/api/platform/marketing/campaigns/${id}/send-test`, {
      method: 'POST',
      body: JSON.stringify({ testEmail }),
    }),
  broadcastCampaign: (id: string) =>
    request<{ campaign: MarketingCampaign; dispatched: number; totalRecipients: number; message: string }>(
      `/api/platform/marketing/campaigns/${id}/broadcast`,
      { method: 'POST' },
    ),

  // ── Actions & Triggers ─────────────────────────────────────────────────────
  resendDemoConfirmation: (id: string) =>
    request<{ message: string }>(`/api/platform/demo-requests/${id}/resend-confirmation`, { method: 'POST' }),
  resendTenantCredentials: (id: string) =>
    request<{ message: string }>(`/api/platform/tenants/${id}/resend-credentials`, { method: 'POST' }),

  // ── Public Jobs ───────────────────────────────────────────────────────────
  getPublicJobs: () => request<PublicJob[]>('/api/public/jobs/v1/listings?tenant=orbitahr'),
  getPublicJob: (id: string) => request<PublicJob>(`/api/public/jobs/v1/listings/${encodeURIComponent(id)}?tenant=orbitahr`),
  applyForJob: (data: FormData) => fetch('/api/public/jobs/v1/applications?tenant=orbitahr', {
    method: 'POST',
    body: data,
  }).then(async res => {
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to apply');
    return json;
  }),
};
