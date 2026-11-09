import type { CmsFooter, CmsNavigation } from '@/lib/site-chrome';
import type { CmsTheme } from '@/lib/cms-theme';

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
  cmsRole?: 'OWNER' | 'EDITOR' | 'PUBLISHER';
  roles?: Array<{ id: string; name: string; description?: string | null; isSystem?: boolean }>;
  permissions?: string[];
}

export interface PlatformRole {
  id: string;
  name: string;
  description: string | null;
  permissionKeys: string[];
  isSystem: boolean;
  assignedCount?: number;
}

export interface PlatformPermissionDefinition {
  key: string;
  area: string;
  label: string;
}

export interface PlatformAdminAccess extends PlatformAdmin {
  cmsRole: 'OWNER' | 'EDITOR' | 'PUBLISHER';
  isActive: boolean;
  lastLoginAt: string | null;
  roles: Array<{ id: string; name: string }>;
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
  companySize: string | null;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'APPROVED' | 'CONVERTED' | 'REJECTED';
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
  emailType: 'DEMO_CONFIRMATION' | 'DEMO_ADMIN_ALERT' | 'TENANT_CREDENTIALS' | 'CAMPAIGN' | 'TEST' | 'TEMPLATE';
  status: 'SENT' | 'FAILED' | 'PENDING';
  error?: string | null;
  metadata?: Record<string, unknown> | null;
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

export interface CmsPage {
  id: string;
  slug: string;
  route: string;
  title: string;
  template: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  draftContent: CmsContent;
  draftSeo: CmsSeo;
  draftVersion: number;
  publishedVersion: number | null;
  publishedAt: string | null;
  updatedAt: string;
  revisions?: CmsRevision[];
}

export interface CmsRevision {
  id: string;
  version: number;
  title?: string;
  changeNote: string | null;
  createdById: string | null;
  createdAt: string;
}

export interface CmsBlogDraft {
  title: string;
  excerpt: string;
  body: string;
  author: string;
  category: string;
  tags: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  seoTitle: string;
  seoDescription: string;
  noIndex: boolean;
}

export interface CmsBlogPost {
  id: string;
  slug: string;
  publishedSlug: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  draft: CmsBlogDraft;
  draftVersion: number;
  publishedVersion: number | null;
  publishedAt: string | null;
  updatedAt: string;
  revisions?: Array<CmsRevision & { slug?: string; snapshot?: CmsBlogDraft }>;
}

export interface CmsMediaAsset {
  previewUrl?: string;
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string;
  createdAt: string;
  url: string;
}

export interface EmailTemplate {
  id: string; key: string; name: string; description: string | null; category: string;
  subject: string; previewText: string | null; htmlBody: string; textBody: string | null;
  blocks: Array<{ type: 'heading' | 'paragraph' | 'button' | 'image' | 'divider'; text: string; href?: string }>;
  variables: Array<{ key: string; label?: string; required?: boolean }>;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; version: number; publishedAt: string | null;
  createdAt: string; updatedAt: string;
}

export interface EmailBranding { logoUrl: string | null; defaultLogoUrl: string; effectiveLogoUrl: string }

export interface StorageOverview {
  plans: Array<{ plan: string; limitBytes: string | null }>;
  tenants: Array<{ id: string; slug: string; name: string; plan: string; usedBytes: string; limitBytes: string | null; overrideLimitBytes: string | null; objectCount: number; inventorySource: 'minio' | 'ledger'; reconciledAt: string | null }>;
  websiteMedia: { assetCount: number; usedBytes: string };
  tenantMediaAvailable: boolean;
}

export interface CmsCrawlerSettings {
  robotsGroups: Array<{ userAgent: string; allow: string[]; disallow: string[] }>;
  llmsTitle: string;
  llmsDescription: string;
  llmsLinks: Array<{ label: string; href: string; description: string }>;
  includePublishedPages: boolean;
}

export interface CmsSiteThemeSettings {
  theme: CmsTheme;
  publishedTheme: CmsTheme;
  draftVersion: number;
  publishedVersion: number;
  publishedAt: string;
  revisions?: Array<{ id: string; version: number; theme: CmsTheme; changeNote: string | null; createdAt: string }>;
}

export interface CmsSiteChromeSettings {
  navigation: CmsNavigation;
  footer: CmsFooter;
  draftVersion: number;
  publishedVersion: number;
  publishedAt: string;
  revisions?: Array<{ id: string; version: number; navigation: CmsNavigation; footer: CmsFooter; changeNote: string | null; createdAt: string }>;
}

export interface CmsContent {
  hero: {
    heading: string;
    description: string;
    eyebrow?: string;
    layout?: 'centered' | 'split';
    alignment?: 'left' | 'center';
    tone?: 'default' | 'soft' | 'brand';
    size?: 'compact' | 'standard' | 'large';
    imageUrl?: string;
    imageAlt?: string;
    primaryCtaLabel?: string;
    primaryCtaHref?: string;
    secondaryCtaLabel?: string;
    secondaryCtaHref?: string;
  };
  sections: Array<{
    id: string;
    layout?: 'standard' | 'split' | 'banner';
    kind?: 'content' | 'feature-grid' | 'stats' | 'faq' | 'bullet-list' | 'form-copy';
    eyebrow: string;
    title: string;
    body: string;
    imageUrl: string;
    imageAlt: string;
    ctaLabel: string;
    ctaHref: string;
    items?: CmsContentItem[];
  }>;
  pricing?: CmsPricingCatalog;
  navigation?: CmsNavigation;
  footer?: CmsFooter;
}

export interface CmsContentItem {
  id: string;
  eyebrow?: string;
  title: string;
  body: string;
  imageUrl?: string;
  imageAlt?: string;
  href?: string;
}

export interface CmsPricingPlan {
  id: string;
  name: string;
  tag: string;
  monthlyPrice: number | null;
  annualMonthlyPrice: number | null;
  currency: string;
  billingBasis: 'PER_EMPLOYEE' | 'FLAT_FEE';
  maxSeats: number | null;
  features: string[];
  cta: string;
  href: string;
  featured: boolean;
}

export interface CmsPricingCatalog {
  plans: CmsPricingPlan[];
  comparisonGroups?: CmsPricingComparisonGroup[];
  faqs?: CmsPricingFaq[];
}

export interface CmsPricingComparisonGroup {
  id: string;
  category: string;
  features: Array<{ id: string; name: string; values: Record<string, boolean | string> }>;
}

export interface CmsPricingFaq { id: string; question: string; answer: string }

export interface CmsSeo {
  title: string;
  description: string;
  canonicalUrl: string;
  noIndex: boolean;
  noFollow?: boolean;
  openGraphTitle?: string;
  openGraphDescription?: string;
  openGraphImageUrl?: string;
  openGraphImageAlt?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImageUrl?: string;
  twitterCard?: 'summary' | 'summary_large_image';
}

export const api = {
  get: <T>(path: string, options?: RequestInit) => request<T>(path, options),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'DELETE', ...(body !== undefined && { body: JSON.stringify(body) }) }),

  getPlatformAccessCatalog: () => request<PlatformPermissionDefinition[]>('/api/platform/access/catalog'),
  getPlatformRoles: () => request<PlatformRole[]>('/api/platform/access/roles'),
  createPlatformRole: (data: { name: string; description: string; permissionKeys: string[] }) =>
    request<PlatformRole>('/api/platform/access/roles', { method: 'POST', body: JSON.stringify(data) }),
  updatePlatformRole: (id: string, data: { name: string; description: string; permissionKeys: string[] }) =>
    request<PlatformRole>(`/api/platform/access/roles/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePlatformRole: (id: string) =>
    request<{ deleted: boolean }>(`/api/platform/access/roles/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPlatformAdminsAccess: () => request<PlatformAdminAccess[]>('/api/platform/access/admins'),
  updatePlatformAdminRoles: (id: string, roleIds: string[]) =>
    request<{ adminId: string; roles: Array<{ id: string; name: string }> }>(`/api/platform/access/admins/${encodeURIComponent(id)}/roles`, { method: 'PUT', body: JSON.stringify({ roleIds }) }),
  createPlatformAdmin: (data: { name: string; email: string; password: string; roleIds: string[]; cmsRole?: 'EDITOR' | 'PUBLISHER' | 'OWNER' }) =>
    request<PlatformAdmin>('/api/platform/admins', { method: 'POST', body: JSON.stringify(data) }),

  restoreCmsSiteSettings: (kind: 'theme' | 'site-chrome', version: number, expectedVersion: number) => request<{draftVersion:number}>(`/api/platform/cms/${kind}/revisions/${version}/restore`, {method:'POST',body:JSON.stringify({expectedVersion})}),
  getCmsPages: () => request<CmsPage[]>('/api/platform/cms/pages'),
  createCmsPage: (data: { title: string; route: string }) =>
    request<CmsPage>('/api/platform/cms/pages', { method: 'POST', body: JSON.stringify(data) }),
  getCmsPage: (slug: string) => request<CmsPage>(`/api/platform/cms/pages/${encodeURIComponent(slug)}`),
  saveCmsPageDraft: (slug: string, data: { expectedVersion: number; title: string; content: CmsContent; seo: CmsSeo }) =>
    request<CmsPage>(`/api/platform/cms/pages/${encodeURIComponent(slug)}/draft`, { method: 'PUT', body: JSON.stringify(data) }),
  publishCmsPage: (slug: string, expectedVersion: number) =>
    request<CmsPage>(`/api/platform/cms/pages/${encodeURIComponent(slug)}/publish`, { method: 'POST', body: JSON.stringify({expectedVersion}) }),
  restoreCmsPageRevision: (slug: string, version: number, expectedVersion: number) =>
    request<CmsPage>(`/api/platform/cms/pages/${encodeURIComponent(slug)}/revisions/${version}/restore`, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
  createCmsPagePreview: (slug: string, data: { title: string; content: CmsContent; seo: CmsSeo }) =>
    request<{ token: string; route: string; expiresAt: string }>(`/api/platform/cms/pages/${encodeURIComponent(slug)}/preview`, { method: 'POST', body: JSON.stringify(data) }),
  getCmsBlogPosts: () => request<CmsBlogPost[]>('/api/platform/cms/blog/posts'),
  createCmsBlogPost: (data: { slug: string; draft: CmsBlogDraft }) => request<CmsBlogPost>('/api/platform/cms/blog/posts', { method: 'POST', body: JSON.stringify(data) }),
  getCmsBlogPost: (id: string) => request<CmsBlogPost>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}`),
  saveCmsBlogDraft: (id: string, data: { slug: string; expectedVersion: number; draft: CmsBlogDraft }) => request<CmsBlogPost>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}/draft`, { method: 'PUT', body: JSON.stringify(data) }),
  publishCmsBlogPost: (id: string, expectedVersion: number) => request<CmsBlogPost>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}/publish`, { method: 'POST', body: JSON.stringify({expectedVersion}) }),
  archiveCmsBlogPost: (id: string) => request<{ archived: boolean }>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  restoreCmsBlogPost: (id: string) => request<CmsBlogPost>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  restoreCmsBlogRevision: (id: string, version: number, expectedVersion: number) => request<CmsBlogPost>(`/api/platform/cms/blog/posts/${encodeURIComponent(id)}/revisions/${version}/restore`, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
  getCmsMedia: (q = '') => request<CmsMediaAsset[]>(`/api/platform/cms/media${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  uploadCmsMedia: (data: { filename: string; dataUrl: string; altText?: string }) => request<CmsMediaAsset>('/api/platform/cms/media', { method: 'POST', body: JSON.stringify(data) }),
  updateCmsMedia: (id: string, altText: string) => request<CmsMediaAsset>(`/api/platform/cms/media/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ altText }) }),
  deleteCmsMedia: (id: string) => request<{ removed: boolean }>(`/api/platform/cms/media/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getCmsCrawlerSettings: () => request<CmsCrawlerSettings>('/api/platform/cms/crawler-settings'),
  saveCmsCrawlerSettings: (settings: CmsCrawlerSettings) => request<CmsCrawlerSettings>('/api/platform/cms/crawler-settings', { method: 'PUT', body: JSON.stringify(settings) }),
  getCmsSiteTheme: () => request<CmsSiteThemeSettings>('/api/platform/cms/theme'),
  saveCmsSiteThemeDraft: (expectedVersion: number, theme: CmsTheme) => request<CmsSiteThemeSettings>('/api/platform/cms/theme/draft', { method: 'PUT', body: JSON.stringify({ expectedVersion, theme }) }),
  publishCmsSiteTheme: (expectedVersion: number) => request<CmsSiteThemeSettings>('/api/platform/cms/theme/publish', { method: 'POST', body: JSON.stringify({expectedVersion}) }),
  getCmsSiteChrome: () => request<CmsSiteChromeSettings>('/api/platform/cms/site-chrome'),
  saveCmsSiteChromeDraft: (expectedVersion: number, navigation: CmsNavigation, footer: CmsFooter) => request<CmsSiteChromeSettings>('/api/platform/cms/site-chrome/draft', { method: 'PUT', body: JSON.stringify({ expectedVersion, navigation, footer }) }),
  publishCmsSiteChrome: (expectedVersion: number) => request<CmsSiteChromeSettings>('/api/platform/cms/site-chrome/publish', { method: 'POST', body: JSON.stringify({expectedVersion}) }),

  // ── SMTP & Settings ────────────────────────────────────────────────────────
  getSmtpSettings: () => request<SmtpSettings>('/api/platform/settings/smtp'),
  updateSmtpSettings: (data: Partial<SmtpSettings>) =>
    request<SmtpSettings>('/api/platform/settings/smtp', { method: 'PUT', body: JSON.stringify(data) }),
  testSmtpConnection: (data: Partial<SmtpSettings> & { recipientEmail: string; testFormat?: 'styled' | 'simple' }) =>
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
  getMailLog: (id: string) => request<MailLog>(`/api/platform/settings/mail-logs/${encodeURIComponent(id)}`),

  // ── Platform Email Templates ──────────────────────────────────────────────
  getEmailTemplates: () => request<EmailTemplate[]>('/api/platform/email-templates'),
  createEmailTemplate: (data: Partial<EmailTemplate> & { name: string; subject: string; htmlBody: string }) => request<EmailTemplate>('/api/platform/email-templates', { method: 'POST', body: JSON.stringify(data) }),
  updateEmailTemplate: (id: string, data: Partial<EmailTemplate>) => request<EmailTemplate>(`/api/platform/email-templates/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  publishEmailTemplate: (id: string) => request<EmailTemplate>(`/api/platform/email-templates/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  archiveEmailTemplate: (id: string) => request<EmailTemplate>(`/api/platform/email-templates/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  getEmailBranding: () => request<EmailBranding>('/api/platform/email-templates/branding'),
  updateEmailBranding: (logoUrl: string | null) => request<EmailBranding>('/api/platform/email-templates/branding', { method: 'PUT', body: JSON.stringify({ logoUrl }) }),
  getEmailImages: (q = '') => request<CmsMediaAsset[]>(`/api/platform/email-templates/images${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  uploadEmailImage: (data: { filename: string; dataUrl: string; altText?: string }) => request<CmsMediaAsset>('/api/platform/email-templates/images', { method: 'POST', body: JSON.stringify(data) }),
  sendEmailTemplate: (id: string, recipient: string, variables: Record<string, string>) => request<{ sent: boolean; messageId?: string }>(`/api/platform/email-templates/${encodeURIComponent(id)}/send`, { method: 'POST', body: JSON.stringify({ recipient, variables }) }),

  // ── Platform Storage ──────────────────────────────────────────────────────
  getStorageOverview: () => request<StorageOverview>('/api/platform/storage/overview'),
  getStorageWebsiteMedia: (q = '') => request<CmsMediaAsset[]>(`/api/platform/storage/website-media${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getTenantStorageObjects: (tenantId: string) => request<{ tenant: { id: string; name: string; slug: string }; objects: Array<{ objectKey: string; category: string; filename: string; sizeBytes: number; lastModified: string | null }>; readOnly: true }>(`/api/platform/storage/tenants/${encodeURIComponent(tenantId)}/objects`),
  getTenantStorageObjectUrl: (tenantId: string, objectKey: string) => `/api/platform/storage/tenants/${encodeURIComponent(tenantId)}/object-file?key=${encodeURIComponent(objectKey)}`,
  updatePlanStorageLimit: (plan: string, limitBytes: string | null) => request<{ plan: string; limitBytes: string | null }>(`/api/platform/storage/limits/${encodeURIComponent(plan)}`, { method: 'PUT', body: JSON.stringify({ limitBytes }) }),
  updateTenantStorageLimit: (tenantId: string, limitBytes: string | null) => request<{ tenantId: string; limitBytes: string | null }>(`/api/platform/storage/tenants/${encodeURIComponent(tenantId)}/limit`, { method: 'PUT', body: JSON.stringify({ limitBytes }) }),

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

};
