import { masterPrisma } from '../db';
import { loadPlatformAccessProfile } from '../middleware/requirePlatformPermission';
import { sendPlatformMail } from './mailer';
import { referencedVariables } from './emailTemplateHtml';
import { appendUnsubscribe, campaignContent, enrollAutomations, leadVariables, unsubscribeUrl } from './marketingCore';
let running = false;
async function runAutomations() {
  const runs = await masterPrisma.marketingAutomationRun.findMany({ where: { status: 'PENDING', dueAt: { lte: new Date() } }, orderBy: { dueAt: 'asc' }, take: 20, include: { automation: true, lead: true } });
  for (const run of runs) {
    const rule = run.automation, lead = run.lead;
    const actor = rule.createdById ? await loadPlatformAccessProfile(rule.createdById) : null;
    const exit = !rule.isActive || !actor?.permissions.includes('marketing.manage_automations') || (['TENANT_CREATED', 'PAYING', 'LOST'].includes(lead.stage) && rule.trigger !== 'TENANT_CREATED');
    const unsubscribed = rule.action === 'EMAIL' && lead.status !== 'SUBSCRIBED';
    const template = rule.action === 'EMAIL' && rule.templateId ? await masterPrisma.emailTemplate.findFirst({ where: { id: rule.templateId, status: 'PUBLISHED' } }) : null;
    const invalidTemplate = template && referencedVariables(template.subject, template.htmlBody).some((key) => !['name', 'company', 'tenantName', 'email', 'phone', 'country', 'industry', 'brandLogoUrl'].includes(key));
    await masterPrisma.$transaction(async (tx) => {
      const claimed = await tx.marketingAutomationRun.updateMany({ where: { id: run.id, status: 'PENDING' }, data: { status: exit || unsubscribed ? 'SKIPPED' : rule.action === 'EMAIL' && (!template || invalidTemplate) ? 'FAILED' : 'COMPLETED', completedAt: new Date(), error: exit ? 'Automation stopped or contact exited this journey' : unsubscribed ? 'Contact is not subscribed' : rule.action === 'EMAIL' && (!template || invalidTemplate) ? 'Published template is unavailable or uses unsupported variables' : null } });
      if (!claimed.count || exit || unsubscribed || (rule.action === 'EMAIL' && (!template || invalidTemplate))) return;
      if (rule.action === 'TASK') {
        const ownerId = rule.ownerId || lead.ownerId;
        const owner = ownerId ? await tx.platformAdmin.findFirst({ where: { id: ownerId, isActive: true } }) : null;
        await tx.marketingTask.create({ data: { leadId: lead.id, title: rule.taskTitle || rule.name, dueAt: new Date(), ownerId: owner?.id || null } });
        await tx.marketingLead.update({ where: { id: lead.id }, data: { ...(owner && !lead.ownerId ? { ownerId: owner.id } : {}), nextFollowUpAt: new Date() } });
      } else if (template) {
        const campaign = await tx.marketingCampaign.create({ data: { title: `Automation: ${rule.name}`, subject: template.subject, previewText: template.previewText, contentHtml: template.htmlBody, templateId: template.id, targetAudience: 'AUTOMATION', status: 'QUEUED', createdById: rule.createdById, queuedById: rule.createdById, approvedById: rule.createdById, approvedAt: new Date(), recipients: { create: { leadId: lead.id, email: lead.email, variables: leadVariables(lead) } } } });
        await tx.marketingAutomationRun.update({ where: { id: run.id }, data: { campaignId: campaign.id } });
      }
      await tx.marketingActivity.create({ data: { leadId: lead.id, kind: 'AUTOMATION', text: `${rule.name}: ${rule.action === 'TASK' ? 'follow-up task created' : 'email queued'}` } });
    });
  }
}
async function sendNext() {
  const now = new Date();
  const recipient = await masterPrisma.marketingRecipient.findFirst({ where: { status: 'PENDING', availableAt: { lte: now }, campaign: { status: { in: ['QUEUED', 'SCHEDULED', 'SENDING'] } } }, orderBy: { availableAt: 'asc' }, include: { campaign: true } });
  if (!recipient) return;
  const campaign = recipient.campaign;
  const profile = campaign.queuedById ? await loadPlatformAccessProfile(campaign.queuedById) : null;
  if (!profile?.permissions.includes(campaign.targetAudience === 'AUTOMATION' ? 'marketing.manage_automations' : 'marketing.broadcast')) {
    await masterPrisma.marketingCampaign.updateMany({ where: { id: campaign.id, status: { in: ['QUEUED', 'SCHEDULED', 'SENDING'] } }, data: { status: 'PAUSED' } }); return;
  }
  const claimed = await masterPrisma.marketingRecipient.updateMany({ where: { id: recipient.id, status: 'PENDING', campaign: { status: { in: ['QUEUED', 'SCHEDULED', 'SENDING'] } } }, data: { status: 'PROCESSING', lockedAt: now, attempts: { increment: 1 } } });
  if (!claimed.count) return;
  await masterPrisma.marketingCampaign.updateMany({ where: { id: campaign.id, status: { in: ['QUEUED', 'SCHEDULED'] } }, data: { status: 'SENDING' } });
  const lead = recipient.leadId ? await masterPrisma.marketingLead.findUnique({ where: { id: recipient.leadId } }) : null;
  if (!lead || lead.status !== 'SUBSCRIBED' || lead.email !== recipient.email) {
    await masterPrisma.marketingRecipient.update({ where: { id: recipient.id }, data: { status: 'SKIPPED', error: 'Contact deleted, changed address, unsubscribed, or suppressed' } }); return;
  }
  if (campaign.targetAudience === 'AUTOMATION') {
    const run = await masterPrisma.marketingAutomationRun.findFirst({ where: { campaignId: campaign.id }, include: { automation: true } });
    if (!run?.automation.isActive || (['TENANT_CREATED', 'PAYING', 'LOST'].includes(lead.stage) && run.automation.trigger !== 'TENANT_CREATED')) {
      await masterPrisma.marketingRecipient.update({ where: { id: recipient.id }, data: { status: 'SKIPPED', error: 'Automation stopped or contact exited the journey' } }); return;
    }
  }
  try {
    const content = campaignContent({ ...campaign, templateVariables: { ...(campaign.templateVariables as object), ...(recipient.variables as object) } });
    const url = unsubscribeUrl(lead.id);
    const result = await sendPlatformMail({ to: recipient.email, subject: content.subject, html: appendUnsubscribe(content.html, url), text: `${content.text}\n\nUnsubscribe: ${url}`, type: 'CAMPAIGN', metadata: { campaignId: campaign.id, marketingRecipientId: recipient.id, leadId: lead.id }, headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }, idempotencyKey: `marketing/${recipient.id}` });
    const attempt = recipient.attempts + 1;
    await masterPrisma.marketingRecipient.update({ where: { id: recipient.id }, data: result.success ? { status: 'ACCEPTED', acceptedAt: new Date(), messageId: result.messageId || null, error: null } : { status: result.uncertain ? 'UNCERTAIN' : attempt < 3 ? 'PENDING' : 'FAILED', error: result.error || 'Mail provider rejected the message', availableAt: new Date(Date.now() + 60000 * 2 ** attempt) } });
    if (result.success) await masterPrisma.marketingActivity.create({ data: { leadId: lead.id, kind: 'EMAIL', text: `Campaign “${campaign.title}” accepted by the mail provider` } });
  } catch {
    await masterPrisma.marketingRecipient.updateMany({ where: { id: recipient.id, status: 'PROCESSING' }, data: { status: 'UNCERTAIN', error: 'Dispatch outcome is unknown. Review SMTP logs before sending again.' } });
  }
}
async function reconcileCampaigns() {
  await masterPrisma.marketingRecipient.updateMany({ where: { status: 'PROCESSING', lockedAt: { lt: new Date(Date.now() - 10 * 60000) } }, data: { status: 'UNCERTAIN', error: 'Worker stopped during dispatch. Review SMTP logs; this recipient will not be automatically retried.' } });
  const active = await masterPrisma.marketingCampaign.findMany({ where: { status: { in: ['QUEUED', 'SCHEDULED', 'SENDING'] } }, take: 100 });
  for (const campaign of active) {
    const counts = await masterPrisma.marketingRecipient.groupBy({ by: ['status'], where: { campaignId: campaign.id }, _count: true });
    const accepted = counts.find((item) => item.status === 'ACCEPTED')?._count || 0;
    const pending = counts.some((item) => ['PENDING', 'PROCESSING'].includes(item.status));
    const failed = counts.some((item) => ['FAILED', 'UNCERTAIN'].includes(item.status));
    await masterPrisma.marketingCampaign.updateMany({ where: { id: campaign.id, status: { in: ['QUEUED', 'SCHEDULED', 'SENDING'] } }, data: { sentCount: accepted, ...(!pending ? { status: failed ? accepted ? 'PARTIAL' : 'FAILED' : 'COMPLETED', sentAt: new Date() } : {}) } });
  }
}
export async function runMarketingWorker() {
  if (running) return;
  running = true;
  try { await runAutomations(); await sendNext(); await reconcileCampaigns(); }
  finally { running = false; }
}
export function startMarketingWorker() {
  if (process.env['MARKETING_WORKER_ENABLED'] === 'false') return;
  const interval = Math.max(1000, Number(process.env['MARKETING_SEND_INTERVAL_MS']) || 2000);
  const timer = setInterval(() => { void runMarketingWorker().catch((error) => console.error('[marketing-worker]', error instanceof Error ? error.message : 'Worker failed')); }, interval);
  timer.unref();
}
export async function linkMarketingTenant(email: string, tenantId: string) {
  const lead = await masterPrisma.marketingLead.findUnique({ where: { email: email.trim().toLowerCase() } }); if (!lead) return;
  await masterPrisma.$transaction(async (tx) => { await tx.marketingLead.update({ where: { id: lead.id }, data: { tenantId, stage: 'TENANT_CREATED' } }); await tx.marketingAutomationRun.updateMany({ where: { leadId: lead.id, status: 'PENDING', automation: { trigger: { not: 'TENANT_CREATED' } } }, data: { status: 'SKIPPED', completedAt: new Date(), error: 'Converted to a tenant' } }); await tx.marketingActivity.create({ data: { leadId: lead.id, kind: 'CONVERTED', text: 'Linked to a newly created tenant' } }); });
  await enrollAutomations(lead.id, 'TENANT_CREATED');
}
