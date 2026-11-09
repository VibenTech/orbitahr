import { api } from './api';
export const STAGES = ['NEW', 'CONTACTED', 'DEMO_BOOKED', 'DEMO_COMPLETED', 'TENANT_CREATED', 'PAYING', 'LOST'] as const;
export const SUBSCRIPTIONS = ['NOT_SUBSCRIBED', 'SUBSCRIBED', 'UNSUBSCRIBED', 'SUPPRESSED'] as const;
export const stageLabel = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/^./, (char) => char.toUpperCase());
export type Owner = { id: string; name: string };
export type Task = { id: string; leadId: string; title: string; dueAt: string; ownerId: string | null; completedAt: string | null; owner?: { name: string } | null; lead?: { id: string; name: string | null; email: string } };
export type Lead = { id: string; email: string; name: string | null; company: string | null; phone: string | null; companySize: string | null; industry: string | null; country: string | null; interests: string[]; source: string; status: string; stage: string; ownerId: string | null; owner?: Owner | null; nextFollowUpAt: string | null; demoAt: string | null; firstContactAt: string | null; consentSource: string | null; consentAt: string | null; demoRequestId: string | null; tenantId: string | null; tenant?: { id: string; name: string; slug: string } | null; sourceCampaignId: string | null; sourceCampaign?: { id: string; title: string } | null; createdAt: string; tasks?: Task[]; activities?: { id: string; text: string; kind: string; createdAt: string }[]; duplicate?: boolean };
export type LeadDraft = { name: string; email: string; company: string; phone: string; companySize: string; country: string; industry: string; interests: string; source: string; ownerId: string; status: string; consentSource: string };
export type Rules = { source?: string; stage?: string; country?: string; industry?: string; interest?: string; ownerId?: string; createdAfter?: string };
export type Audience = { id: string; name: string; description: string | null; rules: Rules; total: number; eligible: number };
export type Template = { id: string; name: string; subject: string; htmlBody: string; previewText: string | null; version: number; variables: { key: string; label?: string; required?: boolean }[] };
export type Campaign = { id: string; title: string; subject: string; previewText: string | null; contentHtml: string; templateId: string | null; templateVariables: Record<string, string>; audienceId: string | null; audience?: { name: string } | null; targetAudience: string; status: string; lastTestAt: string | null; approvedAt: string | null; scheduledAt: string | null; createdAt: string; sentCount: number; counts: Record<string, number>; _count: { recipients: number } };
export type Recipient = { id: string; email: string; status: string; attempts: number; error: string | null; acceptedAt: string | null };
export type Review = { campaign: Campaign; frozen: boolean; sender: { name?: string; email?: string; replyTo?: string | null }; audience: { total: number; eligible: number; excluded: number }; sample: { name: string | null; email: string } | null; preview: { subject: string; html: string; text: string } };
export type Automation = { id: string; name: string; trigger: string; action: string; delayHours: number; taskTitle: string | null; templateId: string | null; ownerId: string | null; isActive: boolean; _count: { runs: number } };
export type AutomationRun = { id: string; status: string; dueAt: string; error: string | null; lead: { name: string | null; email: string } };
export type Stats = { totalLeads: number; subscribers: number; unassigned: number; overdue: number; demos: number; customers: number; leadToDemoRate: number; demoToCustomerRate: number; averageFirstContactHours: number | null; tasks: Task[]; campaigns: { status: string; _count: number }[]; recipients: { status: string; _count: number }[]; sources: { source: string; _count: number; customers: number }[]; stages: { stage: string; _count: number }[]; attributed: { id: string; title: string; customers: number; _count: { attributedLeads: number } }[]; activeAutomations: number };
const root = '/api/platform/marketing';
export const marketing = {
  stats: () => api.get<Stats>(`${root}/stats`), owners: () => api.get<Owner[]>(`${root}/owners`), templates: () => api.get<Template[]>(`${root}/templates`),
  leads: (filters: Record<string, string | number>) => api.get<{ leads: Lead[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`${root}/leads?${new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => [key, String(value)]))}`),
  lead: (id: string) => api.get<Lead>(`${root}/leads/${encodeURIComponent(id)}`),
  createLead: (body: unknown) => api.post<Lead>(`${root}/leads`, body), updateLead: (id: string, body: unknown) => api.put<Lead>(`${root}/leads/${encodeURIComponent(id)}`, body),
  note: (id: string, text: string) => api.post(`${root}/leads/${encodeURIComponent(id)}/notes`, { text }),
  task: (id: string, body: unknown) => api.post(`${root}/leads/${encodeURIComponent(id)}/tasks`, body), completeTask: (id: string, completed: boolean) => api.put(`${root}/tasks/${encodeURIComponent(id)}`, { completed }),
  importLeads: (rows: Record<string, string>[]) => api.post<{ created: number; duplicates: number; errors: { row: number; message: string }[] }>(`${root}/leads/import`, { rows }),
  exportLeads: () => api.get<Lead[]>(`${root}/leads/export`),
  audiences: () => api.get<Audience[]>(`${root}/audiences`), saveAudience: (body: unknown, id?: string) => id ? api.put<Audience>(`${root}/audiences/${id}`, body) : api.post<Audience>(`${root}/audiences`, body), deleteAudience: (id: string) => api.delete(`${root}/audiences/${id}`),
  campaigns: () => api.get<Campaign[]>(`${root}/campaigns`), saveCampaign: (body: unknown, id?: string) => id ? api.put<Campaign>(`${root}/campaigns/${id}`, body) : api.post<Campaign>(`${root}/campaigns`, body),
  review: (id: string) => api.get<Review>(`${root}/campaigns/${id}/review`), test: (id: string, testEmail: string) => api.post<{ message: string }>(`${root}/campaigns/${id}/send-test`, { testEmail }), approve: (id: string) => api.post(`${root}/campaigns/${id}/approve`),
  queue: (id: string, scheduledAt?: string) => api.post<{ message: string }>(`${root}/campaigns/${id}/broadcast`, { scheduledAt }), action: (id: string, action: string) => api.post<{ message: string }>(`${root}/campaigns/${id}/${action}`), recipients: (id: string) => api.get<Recipient[]>(`${root}/campaigns/${id}/recipients`),
  automations: () => api.get<Automation[]>(`${root}/automations`), saveAutomation: (body: unknown, id?: string) => id ? api.put<Automation>(`${root}/automations/${id}`, body) : api.post<Automation>(`${root}/automations`, body), toggleAutomation: (id: string, isActive: boolean) => api.put(`${root}/automations/${id}`, { isActive }), runs: (id: string) => api.get<AutomationRun[]>(`${root}/automations/${id}/runs`),
};
/** Parse quoted CSV, including commas/newlines inside quoted fields. */
export function parseLeadCsv(input: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], field = '', quoted = false;
  const source = input.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index++) { const char = source[index]; if (char === '"') { if (quoted && source[index + 1] === '"') { field += '"'; index++; } else quoted = !quoted; } else if (char === ',' && !quoted) { row.push(field.trim()); field = ''; } else if ((char === '\n' || char === '\r') && !quoted) { if (char === '\r' && source[index + 1] === '\n') index++; row.push(field.trim()); if (row.some(Boolean)) rows.push(row); row = []; field = ''; } else field += char; }
  if (quoted) throw new Error('CSV contains an unclosed quote');
  row.push(field.trim()); if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift()?.map((header) => header.toLowerCase().replaceAll(' ', '')) || [];
  if (!headers.includes('email')) throw new Error('CSV must include an email column');
  if (!rows.length || rows.length > 500) throw new Error('Import between 1 and 500 contacts');
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header === 'consentsource' ? 'consentSource' : header === 'companysize' ? 'companySize' : header, values[index] || ''])));
}
export function downloadLeadCsv(leads: Lead[]) {
  const headers = ['name', 'email', 'company', 'phone', 'source', 'stage', 'status', 'country', 'industry'] as const;
  const cell = (value: string | null) => `"${String(value || '').replace(/^[=+@\-]/, (char) => `'${char}`).replaceAll('"', '""')}"`;
  const body = [headers.join(','), ...leads.map((lead) => headers.map((key) => cell(lead[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'orbitahr-leads.csv'; link.click(); URL.revokeObjectURL(url);
}
