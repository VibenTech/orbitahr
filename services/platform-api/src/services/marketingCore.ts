import type { Prisma, MarketingLead } from '@prisma/master-client';
import { masterPrisma } from '../db';
import { escapeHtml, renderPlainVariables, renderTemplateHtml, sanitizeEmailHtml } from './emailTemplateHtml';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const LEAD_STAGES = ['NEW', 'CONTACTED', 'DEMO_BOOKED', 'DEMO_COMPLETED', 'TENANT_CREATED', 'PAYING', 'LOST'] as const;
export const SUBSCRIPTIONS = ['NOT_SUBSCRIBED', 'SUBSCRIBED', 'UNSUBSCRIBED', 'SUPPRESSED', 'CONVERTED'] as const;
export const AUTOMATION_TRIGGERS = ['NEW_LEAD', 'DEMO_BOOKED', 'DEMO_COMPLETED', 'TENANT_CREATED'] as const;
export class MarketingError extends Error { constructor(public status: number, message: string) { super(message); } }
export function text(value: unknown, max = 250): string { if (value == null) return ''; if (typeof value !== 'string' || value.length > max) throw new MarketingError(400, `Text must be at most ${max} characters`); return value.trim(); }
export function email(value: unknown) { const clean = text(value).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new MarketingError(400, 'A valid email address is required'); return clean; }
export function date(value: unknown): Date | null { if (!value) return null; const parsed = new Date(String(value)); if (!Number.isFinite(parsed.getTime())) throw new MarketingError(400, 'Invalid date'); return parsed; }
export function choice(value: unknown, values: readonly string[], label: string) { if (typeof value !== 'string' || !values.includes(value)) throw new MarketingError(400, `Invalid ${label}`); return value; }
export function strings(value: unknown): string[] { if (!Array.isArray(value) || value.length > 30 || value.some((item) => typeof item !== 'string' || item.length > 80)) throw new MarketingError(400, 'Use a list of up to 30 short values'); return [...new Set(value.map((item: string) => item.trim()).filter(Boolean))]; }
export async function validateOwner(id: string | null) { if (id && !await masterPrisma.platformAdmin.findFirst({ where: { id, isActive: true } })) throw new MarketingError(400, 'Choose an active platform user'); }
export type AudienceRules = { source?: string; stage?: string; country?: string; industry?: string; interest?: string; ownerId?: string; createdAfter?: string };
export function audienceRules(value: unknown): AudienceRules {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new MarketingError(400, 'Invalid audience rules');
  const rules: AudienceRules = {};
  for (const key of ['source', 'stage', 'country', 'industry', 'interest', 'ownerId', 'createdAfter'] as const) { const val = text((value as Record<string, unknown>)[key], 100); if (val) rules[key] = val; }
  if (rules.stage) choice(rules.stage, LEAD_STAGES, 'lead stage');
  if (rules.createdAfter) date(rules.createdAfter);
  return rules;
}
export function audienceWhere(rules: AudienceRules = {}): Prisma.MarketingLeadWhereInput {
  return { ...(rules.source ? { source: rules.source } : {}), ...(rules.stage ? { stage: rules.stage } : {}), ...(rules.country ? { country: { equals: rules.country, mode: 'insensitive' } } : {}), ...(rules.industry ? { industry: { equals: rules.industry, mode: 'insensitive' } } : {}), ...(rules.interest ? { interests: { has: rules.interest } } : {}), ...(rules.ownerId ? { ownerId: rules.ownerId } : {}), ...(rules.createdAfter ? { createdAt: { gte: new Date(rules.createdAfter) } } : {}) };
}
export function leadVariables(lead: Pick<MarketingLead, 'name' | 'company' | 'email' | 'phone' | 'country' | 'industry'>) { return { name: lead.name || 'there', company: lead.company || '', tenantName: lead.company || '', email: lead.email, phone: lead.phone || '', country: lead.country || '', industry: lead.industry || '' }; }
export function campaignContent(campaign: { subject: string; contentHtml: string; previewText: string | null; templateVariables: unknown }, lead?: Parameters<typeof leadVariables>[0]) {
  const custom = campaign.templateVariables && typeof campaign.templateVariables === 'object' && !Array.isArray(campaign.templateVariables) ? campaign.templateVariables as Record<string, string> : {};
  const variables = { ...custom, ...(lead ? leadVariables(lead) : {}), brandLogoUrl: '{{brandLogoUrl}}' };
  return { subject: renderPlainVariables(campaign.subject, variables), html: renderTemplateHtml(campaign.contentHtml, variables), text: renderPlainVariables(campaign.previewText || campaign.subject, variables) };
}
export async function campaignAudience(campaign: { audienceId: string | null; targetAudience: string }) {
  const audience = campaign.audienceId ? await masterPrisma.marketingAudience.findUnique({ where: { id: campaign.audienceId } }) : null;
  if (campaign.audienceId && !audience) throw new MarketingError(400, 'The selected audience no longer exists');
  const rules = audience ? audienceRules(audience.rules) : {};
  const where: Prisma.MarketingLeadWhereInput = { ...audienceWhere(rules), ...(campaign.targetAudience === 'DEMO_REQUESTERS' ? { demoRequestId: { not: null } } : {}), ...(campaign.targetAudience === 'TENANT_ADMINS' ? { tenantId: { not: null } } : {}) };
  const total = await masterPrisma.marketingLead.count({ where });
  const leads = await masterPrisma.marketingLead.findMany({ where: { ...where, status: 'SUBSCRIBED' }, orderBy: { createdAt: 'asc' }, take: 10001 });
  if (leads.length > 10000) throw new MarketingError(400, 'Narrow the audience to 10,000 recipients or fewer');
  return { leads, total, eligible: leads.length, excluded: total - leads.length };
}
export async function enrollAutomations(leadId: string, trigger: string) {
  const rules = await masterPrisma.marketingAutomation.findMany({ where: { trigger, isActive: true } });
  for (const rule of rules) await masterPrisma.marketingAutomationRun.upsert({ where: { automationId_leadId: { automationId: rule.id, leadId } }, create: { automationId: rule.id, leadId, dueAt: new Date(Date.now() + rule.delayHours * 3600000) }, update: {} });
}
export function unsubscribeToken(leadId: string) { const secret = process.env['PLATFORM_JWT_SECRET']; if (!secret) throw new MarketingError(503, 'Marketing unsubscribe signing is not configured'); return createHmac('sha256', secret).update(`marketing-unsubscribe:${leadId}`).digest('hex'); }
export function verifyUnsubscribe(leadId: string, token: string) { const expected = unsubscribeToken(leadId); return /^[a-f0-9]{64}$/.test(token) && timingSafeEqual(Buffer.from(expected), Buffer.from(token)); }
export function unsubscribeUrl(leadId: string) { if (process.env['NODE_ENV'] === 'production' && !process.env['PLATFORM_WEB_URL']) throw new MarketingError(503, 'Set PLATFORM_WEB_URL before sending marketing campaigns'); const origin = (process.env['PLATFORM_WEB_URL'] || 'http://localhost:3003').replace(/\/+$/, ''); return `${origin}/api/public/marketing/unsubscribe/${encodeURIComponent(leadId)}?token=${unsubscribeToken(leadId)}`; }
export function appendUnsubscribe(html: string, url: string) { const footer = `<p style="font:12px Arial,sans-serif;text-align:center;color:#59617b;padding:20px"><a href="${escapeHtml(url)}">Unsubscribe from marketing emails</a></p>`; const clean = sanitizeEmailHtml(html); return /<\/body>/i.test(clean) ? clean.replace(/<\/body>/i, `${footer}</body>`) : clean + footer; }
