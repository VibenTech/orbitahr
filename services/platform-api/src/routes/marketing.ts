import { Router, type Request, type Response, type NextFunction } from 'express';
import type { Prisma } from '@prisma/master-client';
import { masterPrisma } from '../db';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { loadPlatformAccessProfile, requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformOk, platformFail } from '../utils/platformJson';
import { getPlatformSettings, sendPlatformMail } from '../services/mailer';
import { sanitizeEmailHtml, referencedVariables } from '../services/emailTemplateHtml';
import { getEmailLogoUrl } from '../services/emailBranding';
import { applyEmailLogo } from '@orbitahr/shared-types';
import { MarketingError, LEAD_STAGES, SUBSCRIPTIONS, AUTOMATION_TRIGGERS, text, email, date, choice, strings, validateOwner, audienceRules, audienceWhere, campaignAudience, campaignContent, leadVariables, enrollAutomations, unsubscribeUrl } from '../services/marketingCore';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('marketing'));
const handle = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => { try { await fn(req, res); } catch (err) { if (err instanceof MarketingError) platformFail(res, err.status, err.message); else next(err); } };
async function access(req: Request) { const profile = await loadPlatformAccessProfile(req.platformAdmin!.adminId); if (!profile) throw new MarketingError(403, 'Active account required'); return profile; }
async function scope(req: Request): Promise<Prisma.MarketingLeadWhereInput> { const profile = await access(req); return profile.permissions.includes('marketing.view_all_leads') ? {} : { ownerId: profile.admin.id }; }
async function leadFor(req: Request, id: string) { const lead = await masterPrisma.marketingLead.findFirst({ where: { id, ...await scope(req) } }); if (!lead) throw new MarketingError(404, 'Lead not found'); return lead; }
async function requireGrant(req: Request, key: string) { if (!(await access(req)).permissions.some((permission) => permission === key)) throw new MarketingError(403, `Missing permission: ${key}`); }
function filter(req: Request): Prisma.MarketingLeadWhereInput { const q = text(req.query['q'], 120); return { ...(q ? { OR: ['name', 'email', 'company'].map((key) => ({ [key]: { contains: q, mode: 'insensitive' } })) } : {}), ...audienceWhere(audienceRules({ source: req.query['source'], stage: req.query['stage'], ownerId: req.query['ownerId'] })), ...(req.query['subscription'] ? { status: choice(req.query['subscription'], SUBSCRIPTIONS, 'subscription') } : {}) }; }
const leadInclude = { owner: { select: { id: true, name: true } }, tenant: { select: { id: true, name: true, slug: true } }, _count: { select: { tasks: { where: { completedAt: null } } } } } as const;

router.get('/owners', handle(async (_req, res) => platformOk(res, await masterPrisma.platformAdmin.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }))));
router.get('/tenant-options', handle(async (req, res) => { await requireGrant(req, 'tenants.view'); platformOk(res, await masterPrisma.tenant.findMany({ where: { deletedAt: null }, select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' }, take: 1000 })); }));
router.get('/templates', handle(async (_req, res) => platformOk(res, await masterPrisma.emailTemplate.findMany({ where: { status: 'PUBLISHED' }, select: { id: true, name: true, subject: true, htmlBody: true, previewText: true, variables: true, version: true }, orderBy: { name: 'asc' } }))));
router.get('/stats', handle(async (req, res) => {
  const where = await scope(req);
  const [leads, tasks, campaigns, recipients, sources, stages, attributed, rules] = await Promise.all([
    masterPrisma.marketingLead.findMany({ where, select: { id: true, ownerId: true, stage: true, source: true, status: true, createdAt: true, firstContactAt: true, nextFollowUpAt: true } }),
    masterPrisma.marketingTask.findMany({ where: { completedAt: null, lead: where }, include: { lead: { select: { id: true, name: true, email: true } }, owner: { select: { name: true } } }, orderBy: { dueAt: 'asc' }, take: 12 }),
    masterPrisma.marketingCampaign.groupBy({ by: ['status'], _count: true }),
    masterPrisma.marketingRecipient.groupBy({ by: ['status'], _count: true }),
    masterPrisma.marketingLead.groupBy({ by: ['source'], where, _count: true }),
    masterPrisma.marketingLead.groupBy({ by: ['stage'], where, _count: true }),
    masterPrisma.marketingCampaign.findMany({ where: { attributedLeads: { some: where } }, select: { id: true, title: true, attributedLeads: { where, select: { stage: true } }, _count: { select: { attributedLeads: { where } } } } }),
    masterPrisma.marketingAutomation.count({ where: { isActive: true } }),
  ]);
  const contacted = leads.filter((lead) => lead.firstContactAt);
  const demos = leads.filter((lead) => ['DEMO_BOOKED', 'DEMO_COMPLETED', 'TENANT_CREATED', 'PAYING'].includes(lead.stage)).length;
  const customers = leads.filter((lead) => ['TENANT_CREATED', 'PAYING'].includes(lead.stage)).length;
  platformOk(res, { totalLeads: leads.length, subscribers: leads.filter((lead) => lead.status === 'SUBSCRIBED').length, unassigned: leads.filter((lead) => !lead.ownerId).length, overdue: leads.filter((lead) => lead.nextFollowUpAt && lead.nextFollowUpAt < new Date() && !['PAYING', 'LOST'].includes(lead.stage)).length, demos, customers, leadToDemoRate: leads.length ? Math.round(demos / leads.length * 100) : 0, demoToCustomerRate: demos ? Math.round(customers / demos * 100) : 0, averageFirstContactHours: contacted.length ? Math.round(contacted.reduce((sum, lead) => sum + (lead.firstContactAt!.getTime() - lead.createdAt.getTime()) / 3600000, 0) / contacted.length * 10) / 10 : null, tasks, campaigns, recipients, sources: sources.map((item) => ({ ...item, customers: leads.filter((lead) => lead.source === item.source && ['TENANT_CREATED', 'PAYING'].includes(lead.stage)).length })), stages, attributed: attributed.map(({ attributedLeads, ...item }) => ({ ...item, customers: attributedLeads.filter((lead) => ['TENANT_CREATED', 'PAYING'].includes(lead.stage)).length })), activeAutomations: rules });
}));

router.get('/leads/export', handle(async (req, res) => platformOk(res, await masterPrisma.marketingLead.findMany({ where: { AND: [await scope(req), filter(req)] }, include: leadInclude, orderBy: { createdAt: 'desc' }, take: 10000 }))));
router.get('/leads', handle(async (req, res) => {
  const page = Math.max(1, Number(req.query['page']) || 1), limit = Math.min(100, Math.max(1, Number(req.query['limit']) || 25));
  const where = { AND: [await scope(req), filter(req)] };
  const [leads, total] = await Promise.all([masterPrisma.marketingLead.findMany({ where, include: leadInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }), masterPrisma.marketingLead.count({ where })]);
  platformOk(res, { leads, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}));
async function createLead(req: Request, body: Record<string, unknown>) {
  const cleanEmail = email(body.email), ownerId = text(body.ownerId) || req.platformAdmin!.adminId;
  if (ownerId !== req.platformAdmin!.adminId) await requireGrant(req, 'marketing.assign_leads');
  await validateOwner(ownerId);
  const existing = await masterPrisma.marketingLead.findUnique({ where: { email: cleanEmail } });
  if (existing) { await leadFor(req, existing.id); return { lead: existing, duplicate: true }; }
  const subscribed = body.status === 'SUBSCRIBED';
  const consentSource = text(body.consentSource, 500);
  if (subscribed && !consentSource) throw new MarketingError(400, 'Record the source of permission to send marketing emails');
  const sourceCampaignId = text(body.sourceCampaignId) || null;
  if (sourceCampaignId && !await masterPrisma.marketingCampaign.findUnique({ where: { id: sourceCampaignId } })) throw new MarketingError(400, 'Campaign not found');
  const lead = await masterPrisma.marketingLead.create({ data: { sourceCampaignId, email: cleanEmail, name: text(body.name) || null, company: text(body.company) || null, source: text(body.source, 80) || 'MANUAL', phone: text(body.phone, 80) || null, companySize: text(body.companySize, 80) || null, industry: text(body.industry, 100) || null, country: text(body.country, 100) || null, interests: body.interests ? strings(body.interests) : [], ownerId, status: subscribed ? 'SUBSCRIBED' : 'NOT_SUBSCRIBED', consentSource: subscribed ? consentSource : null, consentAt: subscribed ? new Date() : null, activities: { create: { kind: 'CREATED', text: 'Lead created', actorId: req.platformAdmin!.adminId } } }, include: leadInclude });
  await enrollAutomations(lead.id, 'NEW_LEAD');
  return { lead, duplicate: false };
}
router.post('/leads', handle(async (req, res) => { const result = await createLead(req, req.body); platformOk(res, { ...result.lead, duplicate: result.duplicate }, result.duplicate ? 200 : 201); }));
router.post('/leads/import', handle(async (req, res) => {
  if (!Array.isArray(req.body?.rows) || !req.body.rows.length || req.body.rows.length > 500) throw new MarketingError(400, 'Import between 1 and 500 rows');
  let created = 0, duplicates = 0; const errors: { row: number; message: string }[] = [];
  for (const [index, row] of req.body.rows.entries()) { try { if (!row || typeof row !== 'object') throw new MarketingError(400, 'Invalid row'); const result = await createLead(req, row); result.duplicate ? duplicates++ : created++; } catch (error) { errors.push({ row: index + 1, message: error instanceof MarketingError ? error.message : 'Could not import this row' }); } }
  platformOk(res, { created, duplicates, errors });
}));
router.get('/leads/:id', handle(async (req, res) => {
  const lead = await leadFor(req, req.params['id']!);
  platformOk(res, await masterPrisma.marketingLead.findUnique({ where: { id: lead.id }, include: { ...leadInclude, demoRequest: true, sourceCampaign: { select: { id: true, title: true } }, activities: { orderBy: { createdAt: 'desc' }, take: 100 }, tasks: { include: { owner: { select: { id: true, name: true } } }, orderBy: { dueAt: 'asc' } } } }));
}));
router.put('/leads/:id', handle(async (req, res) => {
  const lead = await leadFor(req, req.params['id']!), body = req.body;
  const data: Prisma.MarketingLeadUncheckedUpdateInput = {};
  for (const key of ['name', 'company', 'phone', 'companySize', 'industry', 'country'] as const) if (body[key] !== undefined) data[key] = text(body[key]) || null;
  if (body.interests !== undefined) data.interests = strings(body.interests);
  if (body.ownerId !== undefined && body.ownerId !== lead.ownerId) { await requireGrant(req, 'marketing.assign_leads'); const id = text(body.ownerId) || null; await validateOwner(id); data.ownerId = id; }
  if (body.stage !== undefined) { data.stage = choice(body.stage, LEAD_STAGES, 'stage'); if (!lead.firstContactAt && ['CONTACTED', 'DEMO_BOOKED', 'DEMO_COMPLETED'].includes(String(data.stage))) data.firstContactAt = new Date(); }
  for (const key of ['nextFollowUpAt', 'demoAt'] as const) if (body[key] !== undefined) data[key] = date(body[key]);
  if (body.status !== undefined && body.status !== lead.status) {
    data.status = choice(body.status, SUBSCRIPTIONS.filter((status) => status !== 'CONVERTED'), 'subscription');
    if (data.status === 'SUBSCRIBED') { const source = text(body.consentSource, 500); if (!source) throw new MarketingError(400, 'Provide a recorded subscription source before subscribing'); data.consentSource = source; data.consentAt = new Date(); }
  }
  if (body.sourceCampaignId !== undefined) { const id = text(body.sourceCampaignId) || null; if (id && !await masterPrisma.marketingCampaign.findUnique({ where: { id } })) throw new MarketingError(400, 'Campaign not found'); data.sourceCampaignId = id; }
  if (body.tenantId !== undefined && body.tenantId !== lead.tenantId) { await requireGrant(req, 'tenants.view'); const tenantId = text(body.tenantId); const tenant = tenantId ? await masterPrisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null } }) : null; if (tenantId && !tenant) throw new MarketingError(400, 'Tenant not found'); data.tenantId = tenantId || null; if (tenant) data.stage = 'TENANT_CREATED'; }
  const updated = await masterPrisma.$transaction(async (tx) => { const result = await tx.marketingLead.update({ where: { id: lead.id }, data, include: leadInclude }); await tx.marketingActivity.create({ data: { leadId: lead.id, kind: 'UPDATED', text: `Updated ${Object.keys(data).join(', ')}${data.stage ? ` · ${lead.stage} → ${data.stage}` : ''}`, actorId: req.platformAdmin!.adminId } }); if (['TENANT_CREATED', 'PAYING', 'LOST'].includes(result.stage)) await tx.marketingAutomationRun.updateMany({ where: { leadId: lead.id, status: 'PENDING', automation: { trigger: { not: 'TENANT_CREATED' } } }, data: { status: 'SKIPPED', completedAt: new Date(), error: 'Lead exited the prospect journey' } }); return result; });
  if (updated.stage !== lead.stage && AUTOMATION_TRIGGERS.includes(updated.stage as typeof AUTOMATION_TRIGGERS[number])) await enrollAutomations(lead.id, updated.stage);
  platformOk(res, updated);
}));
router.post('/leads/:id/notes', handle(async (req, res) => { const lead = await leadFor(req, req.params['id']!), note = text(req.body?.text, 5000); if (!note) throw new MarketingError(400, 'Write a note'); platformOk(res, await masterPrisma.marketingActivity.create({ data: { leadId: lead.id, kind: 'NOTE', text: note, actorId: req.platformAdmin!.adminId } }), 201); }));
router.post('/leads/:id/tasks', handle(async (req, res) => {
  const lead = await leadFor(req, req.params['id']!), title = text(req.body?.title, 250), dueAt = date(req.body?.dueAt), ownerId = text(req.body?.ownerId) || lead.ownerId;
  if (!title || !dueAt) throw new MarketingError(400, 'Task title and due date are required');
  if (ownerId && ownerId !== req.platformAdmin!.adminId) await requireGrant(req, 'marketing.assign_leads');
  await validateOwner(ownerId);
  platformOk(res, await masterPrisma.$transaction(async (tx) => { const task = await tx.marketingTask.create({ data: { leadId: lead.id, title, dueAt, ownerId } }); await tx.marketingLead.update({ where: { id: lead.id }, data: { nextFollowUpAt: lead.nextFollowUpAt && lead.nextFollowUpAt < dueAt ? lead.nextFollowUpAt : dueAt } }); await tx.marketingActivity.create({ data: { leadId: lead.id, kind: 'TASK', text: `Follow-up: ${title}`, actorId: req.platformAdmin!.adminId } }); return task; }), 201);
}));
router.put('/tasks/:id', handle(async (req, res) => {
  const task = await masterPrisma.marketingTask.findUnique({ where: { id: req.params['id'] } }); if (!task) throw new MarketingError(404, 'Task not found'); await leadFor(req, task.leadId);
  if (typeof req.body?.completed !== 'boolean') throw new MarketingError(400, 'Specify whether the task is completed');
  platformOk(res, await masterPrisma.$transaction(async (tx) => { const result = await tx.marketingTask.update({ where: { id: task.id }, data: { completedAt: req.body.completed ? new Date() : null } }); const next = await tx.marketingTask.findFirst({ where: { leadId: task.leadId, completedAt: null }, orderBy: { dueAt: 'asc' } }); await tx.marketingLead.update({ where: { id: task.leadId }, data: { nextFollowUpAt: next?.dueAt ?? null } }); await tx.marketingActivity.create({ data: { leadId: task.leadId, kind: 'TASK', text: `${req.body.completed ? 'Completed' : 'Reopened'}: ${task.title}`, actorId: req.platformAdmin!.adminId } }); return result; }));
}));

router.get('/audiences', handle(async (req, res) => {
  await requireGrant(req, 'marketing.view_all_leads'); const rows = await masterPrisma.marketingAudience.findMany({ orderBy: { updatedAt: 'desc' } });
  platformOk(res, await Promise.all(rows.map(async (row) => { const where = audienceWhere(audienceRules(row.rules)); return { ...row, total: await masterPrisma.marketingLead.count({ where }), eligible: await masterPrisma.marketingLead.count({ where: { ...where, status: 'SUBSCRIBED' } }) }; })));
}));
router.post('/audiences', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); const name = text(req.body?.name, 120); if (!name) throw new MarketingError(400, 'Audience name is required'); platformOk(res, await masterPrisma.marketingAudience.create({ data: { name, description: text(req.body.description, 500), rules: audienceRules(req.body.rules || {}) as Prisma.InputJsonValue } }), 201); }));
router.put('/audiences/:id', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); const name = text(req.body?.name, 120); if (!name) throw new MarketingError(400, 'Audience name is required'); platformOk(res, await masterPrisma.marketingAudience.update({ where: { id: req.params['id'] }, data: { name, description: text(req.body.description, 500), rules: audienceRules(req.body.rules || {}) as Prisma.InputJsonValue } })); }));
router.delete('/audiences/:id', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); const used = await masterPrisma.marketingCampaign.count({ where: { audienceId: req.params['id'], status: { in: ['QUEUED', 'SCHEDULED', 'SENDING', 'PAUSED'] } } }); if (used) throw new MarketingError(409, 'This audience is used by an active campaign'); await masterPrisma.marketingAudience.delete({ where: { id: req.params['id'] } }); platformOk(res, { deleted: true }); }));

router.get('/campaigns', handle(async (_req, res) => {
  const rows = await masterPrisma.marketingCampaign.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { audience: { select: { name: true } }, _count: { select: { recipients: true } } } });
  const counts = await masterPrisma.marketingRecipient.groupBy({ by: ['campaignId', 'status'], _count: true });
  platformOk(res, rows.map((row) => ({ ...row, counts: Object.fromEntries(counts.filter((item) => item.campaignId === row.id).map((item) => [item.status, item._count])) })));
}));
async function draftData(body: Record<string, unknown>) {
  const title = text(body.title, 120), templateId = text(body.templateId), subject = text(body.subject, 250);
  if (!title || !templateId) throw new MarketingError(400, 'Campaign title and a published template are required');
  const template = await masterPrisma.emailTemplate.findFirst({ where: { id: templateId, status: 'PUBLISHED' } }); if (!template) throw new MarketingError(400, 'Select a published email template');
  const rawVariables = body.templateVariables || {};
  if (typeof rawVariables !== 'object' || Array.isArray(rawVariables)) throw new MarketingError(400, 'Invalid template variables');
  const variables: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawVariables)) { if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(key)) throw new MarketingError(400, 'Invalid variable key'); variables[key] = text(value, 2000); }
  const builtins = new Set(['name', 'company', 'tenantName', 'email', 'phone', 'country', 'industry', 'brandLogoUrl']);
  const required = Array.isArray(template.variables) ? template.variables as { key: string; required?: boolean }[] : [];
  for (const variable of required) if (variable.required && !builtins.has(variable.key) && !variables[variable.key]) throw new MarketingError(400, `Enter a value for ${variable.key}`);
  for (const key of referencedVariables(template.htmlBody, subject || template.subject)) if (!builtins.has(key) && !variables[key]) throw new MarketingError(400, `Enter a campaign value for ${key}`);
  const audienceId = text(body.audienceId) || null;
  if (audienceId && !await masterPrisma.marketingAudience.findUnique({ where: { id: audienceId } })) throw new MarketingError(400, 'Audience not found');
  return { title, templateId, subject: subject || template.subject, contentHtml: sanitizeEmailHtml(template.htmlBody), previewText: text(body.previewText, 250) || template.previewText, templateVariables: variables as Prisma.InputJsonValue, audienceId, targetAudience: choice(body.targetAudience || 'SUBSCRIBERS', ['SUBSCRIBERS', 'DEMO_REQUESTERS', 'TENANT_ADMINS', 'ALL_LEADS'], 'audience') };
}
router.post('/campaigns', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); platformOk(res, await masterPrisma.marketingCampaign.create({ data: { ...await draftData(req.body), createdById: req.platformAdmin!.adminId } }), 201); }));
router.put('/campaigns/:id', handle(async (req, res) => {
  const data = await draftData(req.body);
  const result = await masterPrisma.marketingCampaign.updateMany({ where: { id: req.params['id'], status: { in: ['DRAFT', 'APPROVED'] } }, data: { ...data, status: 'DRAFT', approvedAt: null, approvedById: null, lastTestAt: null } }); if (!result.count) throw new MarketingError(409, 'Only draft campaigns can be edited'); platformOk(res, await masterPrisma.marketingCampaign.findUnique({ where: { id: req.params['id'] } }));
}));
router.get('/campaigns/:id/review', handle(async (req, res) => {
  await requireGrant(req, 'marketing.view_all_leads'); const campaign = await masterPrisma.marketingCampaign.findUnique({ where: { id: req.params['id'] } }); if (!campaign) throw new MarketingError(404, 'Campaign not found');
  const recipientCount = await masterPrisma.marketingRecipient.count({ where: { campaignId: campaign.id } });
  const sender = await getPlatformSettings();
  if (recipientCount) {
    const sample = await masterPrisma.marketingRecipient.findFirst({ where: { campaignId: campaign.id }, orderBy: { email: 'asc' } });
    const excluded = await masterPrisma.marketingRecipient.count({ where: { campaignId: campaign.id, status: 'SKIPPED' } });
    const content = campaignContent({ ...campaign, templateVariables: { ...(campaign.templateVariables as object), ...(sample?.variables as object || {}) } });
    platformOk(res, { campaign, frozen: true, sender: { name: sender.fromName, email: sender.fromEmail, replyTo: sender.replyTo }, audience: { total: recipientCount, eligible: recipientCount - excluded, excluded }, sample: sample ? { email: sample.email, name: (sample.variables as Record<string, string>).name } : null, preview: { ...content, html: applyEmailLogo(content.html, await getEmailLogoUrl()) } });
  } else {
    const { leads, ...audience } = await campaignAudience(campaign); const sample = leads[0]; const content = campaignContent(campaign, sample);
    platformOk(res, { campaign, frozen: false, sender: { name: sender.fromName, email: sender.fromEmail, replyTo: sender.replyTo }, audience, sample: sample ? { name: sample.name, email: sample.email } : null, preview: { ...content, html: applyEmailLogo(content.html, await getEmailLogoUrl()) } });
  }
}));
router.post('/campaigns/:id/send-test', handle(async (req, res) => {
  const target = email(req.body?.testEmail || req.platformAdmin?.email), campaign = await masterPrisma.marketingCampaign.findUnique({ where: { id: req.params['id'] } }); if (!campaign) throw new MarketingError(404, 'Campaign not found');
  const { leads } = await campaignAudience(campaign); const content = campaignContent(campaign, leads[0]);
  const result = await sendPlatformMail({ to: target, subject: `[TEST] ${content.subject}`, html: content.html, text: content.text, type: 'CAMPAIGN', metadata: { campaignId: campaign.id, isTest: true } });
  if (!result.success) throw new MarketingError(502, result.error || 'Test send failed');
  // An edit concurrent with the test must invalidate its result.
  await masterPrisma.marketingCampaign.updateMany({ where: { id: campaign.id, updatedAt: campaign.updatedAt }, data: { lastTestAt: new Date() } });
  platformOk(res, { success: true, message: `Test email accepted by the mail provider for ${target}` });
}));
router.post('/campaigns/:id/approve', handle(async (req, res) => { const count = await masterPrisma.marketingCampaign.updateMany({ where: { id: req.params['id'], status: 'DRAFT', lastTestAt: { not: null } }, data: { status: 'APPROVED', approvedAt: new Date(), approvedById: req.platformAdmin!.adminId } }); if (!count.count) throw new MarketingError(409, 'Save and successfully test the draft before approval'); platformOk(res, { approved: true }); }));
router.post('/campaigns/:id/broadcast', handle(async (req, res) => {
  await requireGrant(req, 'marketing.view_all_leads'); const campaign = await masterPrisma.marketingCampaign.findUnique({ where: { id: req.params['id'] } }); if (!campaign || campaign.status !== 'APPROVED') throw new MarketingError(409, 'Approve the campaign before sending');
  const scheduledAt = date(req.body?.scheduledAt); if (scheduledAt && scheduledAt <= new Date()) throw new MarketingError(400, 'Choose a future send time');
  const { leads } = await campaignAudience(campaign); if (!leads.length) throw new MarketingError(400, 'No subscribed contacts match this audience');
  unsubscribeUrl(leads[0]!.id);
  await masterPrisma.$transaction(async (tx) => {
    const claimed = await tx.marketingCampaign.updateMany({ where: { id: campaign.id, status: 'APPROVED', updatedAt: campaign.updatedAt }, data: { status: scheduledAt ? 'SCHEDULED' : 'QUEUED', scheduledAt, queuedById: req.platformAdmin!.adminId } }); if (!claimed.count) throw new MarketingError(409, 'This campaign changed or was already queued');
    await tx.marketingRecipient.createMany({ data: leads.map((lead) => ({ campaignId: campaign.id, leadId: lead.id, email: lead.email, variables: leadVariables(lead), availableAt: scheduledAt || new Date() })) });
  });
  platformOk(res, { message: `${leads.length} recipients queued${scheduledAt ? ' for the selected time' : ''}. Track progress in Campaigns.`, totalRecipients: leads.length });
}));
for (const action of ['pause', 'resume', 'cancel', 'retry'] as const) router.post(`/campaigns/:id/${action}`, handle(async (req, res) => {
  await masterPrisma.$transaction(async (tx) => {
    const campaign = await tx.marketingCampaign.findUnique({ where: { id: req.params['id'] } }); if (!campaign) throw new MarketingError(404, 'Campaign not found');
    if (action === 'pause' && ['QUEUED', 'SCHEDULED', 'SENDING'].includes(campaign.status)) await tx.marketingCampaign.update({ where: { id: campaign.id }, data: { status: 'PAUSED' } });
    else if (action === 'resume' && campaign.status === 'PAUSED') await tx.marketingCampaign.update({ where: { id: campaign.id }, data: { status: 'QUEUED', queuedById: req.platformAdmin!.adminId } });
    else if (action === 'cancel' && ['QUEUED', 'SCHEDULED', 'SENDING', 'PAUSED'].includes(campaign.status)) { await tx.marketingCampaign.update({ where: { id: campaign.id }, data: { status: 'CANCELLED' } }); await tx.marketingRecipient.updateMany({ where: { campaignId: campaign.id, status: 'PENDING' }, data: { status: 'SKIPPED', error: 'Campaign cancelled' } }); }
    else if (action === 'retry' && ['COMPLETED', 'PARTIAL', 'FAILED'].includes(campaign.status)) { const count = await tx.marketingRecipient.updateMany({ where: { campaignId: campaign.id, status: 'FAILED' }, data: { status: 'PENDING', attempts: 0, availableAt: new Date(), error: null } }); if (!count.count) throw new MarketingError(409, 'No failed recipients to retry'); await tx.marketingCampaign.update({ where: { id: campaign.id }, data: { status: 'QUEUED', queuedById: req.platformAdmin!.adminId } }); }
    else throw new MarketingError(409, 'This action is not available for the campaign’s current status');
  }); platformOk(res, { message: `Campaign ${action === 'retry' ? 'retry queued' : action === 'pause' ? 'paused' : action === 'resume' ? 'resumed' : 'cancelled'}. An email already in progress may finish.` });
}));
router.get('/campaigns/:id/recipients', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); platformOk(res, await masterPrisma.marketingRecipient.findMany({ where: { campaignId: req.params['id'] }, orderBy: { email: 'asc' }, take: 500 })); }));

router.get('/automations', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); platformOk(res, await masterPrisma.marketingAutomation.findMany({ include: { _count: { select: { runs: true } } }, orderBy: { createdAt: 'desc' } })); }));
async function automationData(body: Record<string, unknown>) {
  const name = text(body.name, 120), trigger = choice(body.trigger, AUTOMATION_TRIGGERS, 'trigger'), action = choice(body.action, ['TASK', 'EMAIL'], 'action'), delayHours = Number(body.delayHours || 0), ownerId = text(body.ownerId) || null;
  if (!name || !Number.isInteger(delayHours) || delayHours < 0 || delayHours > 2160) throw new MarketingError(400, 'Enter a name and a delay between 0 and 2160 hours'); await validateOwner(ownerId);
  const templateId = text(body.templateId) || null, taskTitle = text(body.taskTitle, 250) || null;
  if (action === 'TASK' && !taskTitle) throw new MarketingError(400, 'Enter a follow-up task title');
  if (action === 'EMAIL') { const template = templateId ? await masterPrisma.emailTemplate.findFirst({ where: { id: templateId, status: 'PUBLISHED' } }) : null; if (!template) throw new MarketingError(400, 'Choose a published template'); const allowed = new Set(['name', 'company', 'tenantName', 'email', 'phone', 'country', 'industry', 'brandLogoUrl']); if (referencedVariables(template.subject, template.htmlBody).some((key) => !allowed.has(key))) throw new MarketingError(400, 'Automation templates must use supported contact variables only'); }
  return { name, trigger, action, delayHours, taskTitle, templateId, ownerId };
}
router.post('/automations', handle(async (req, res) => {
  platformOk(res, await masterPrisma.marketingAutomation.create({ data: { ...await automationData(req.body), createdById: req.platformAdmin!.adminId, isActive: false } }), 201);
}));
router.put('/automations/:id', handle(async (req, res) => {
  const rule = await masterPrisma.marketingAutomation.findUnique({ where: { id: req.params['id'] } }); if (!rule) throw new MarketingError(404, 'Automation not found');
  if (typeof req.body?.isActive !== 'boolean') {
    if (rule.isActive) throw new MarketingError(409, 'Stop the automation before editing its rules');
    platformOk(res, await masterPrisma.marketingAutomation.update({ where: { id: rule.id }, data: await automationData(req.body) })); return;
  }
  if (req.body.isActive) await automationData(rule);
  const updated = await masterPrisma.$transaction(async (tx) => {
    const result = await tx.marketingAutomation.update({ where: { id: rule.id }, data: { isActive: req.body.isActive, ...(req.body.isActive ? { createdById: req.platformAdmin!.adminId } : {}) } });
    if (!req.body.isActive) {
      await tx.marketingAutomationRun.updateMany({ where: { automationId: rule.id, status: 'PENDING' }, data: { status: 'SKIPPED', completedAt: new Date(), error: 'Automation stopped by a user' } });
      const runs = await tx.marketingAutomationRun.findMany({ where: { automationId: rule.id, campaignId: { not: null } }, select: { campaignId: true } });
      const ids = runs.flatMap((run) => run.campaignId ? [run.campaignId] : []);
      if (ids.length) { await tx.marketingCampaign.updateMany({ where: { id: { in: ids }, status: { in: ['QUEUED', 'SCHEDULED', 'SENDING', 'PAUSED'] } }, data: { status: 'CANCELLED' } }); await tx.marketingRecipient.updateMany({ where: { campaignId: { in: ids }, status: 'PENDING' }, data: { status: 'SKIPPED', error: 'Automation stopped' } }); }
    }
    return result;
  });
  platformOk(res, updated);
}));
router.get('/automations/:id/runs', handle(async (req, res) => { await requireGrant(req, 'marketing.view_all_leads'); platformOk(res, await masterPrisma.marketingAutomationRun.findMany({ where: { automationId: req.params['id'] }, include: { lead: { select: { name: true, email: true } } }, orderBy: { dueAt: 'desc' }, take: 100 })); }));
export default router;
