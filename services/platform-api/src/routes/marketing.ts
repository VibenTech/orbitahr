import { Router, type Request, type Response, type NextFunction } from 'express';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformOk, platformFail } from '../utils/platformJson';
import { sendPlatformMail } from '../services/mailer';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('marketing'));

// ── GET /api/platform/marketing/stats ─────────────────────────────────────────
router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [totalLeads, demoLeads, campaigns, totalSent, totalOpens, totalClicks] = await Promise.all([
      masterPrisma.marketingLead.count({ where: { status: 'SUBSCRIBED' } }),
      masterPrisma.demoRequest.count(),
      masterPrisma.marketingCampaign.count(),
      masterPrisma.marketingCampaign.aggregate({ _sum: { sentCount: true } }),
      masterPrisma.marketingCampaign.aggregate({ _sum: { openCount: true } }),
      masterPrisma.marketingCampaign.aggregate({ _sum: { clickCount: true } }),
    ]);

    const sent = totalSent._sum.sentCount ?? 0;
    const opens = totalOpens._sum.openCount ?? 0;
    const clicks = totalClicks._sum.clickCount ?? 0;

    platformOk(res, {
      totalAudience: totalLeads + demoLeads,
      subscribedLeads: totalLeads,
      demoProspects: demoLeads,
      totalCampaigns: campaigns,
      totalEmailsDispatched: sent,
      avgOpenRate: sent > 0 ? Math.round((opens / sent) * 100) : 0,
      avgClickRate: sent > 0 ? Math.round((clicks / sent) * 100) : 0,
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/platform/marketing/leads ─────────────────────────────────────────
router.get('/leads', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query['limit'] ?? '25'), 10) || 25));
    const skip = (page - 1) * limit;
    const q = (req.query['q'] as string | undefined)?.trim();
    const source = req.query['source'] as string | undefined;

    const where: any = {};
    if (source) where.source = source;
    if (q) {
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { name: { contains: q, mode: 'insensitive' } },
        { company: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [leads, total] = await Promise.all([
      masterPrisma.marketingLead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      masterPrisma.marketingLead.count({ where }),
    ]);

    platformOk(res, {
      leads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/platform/marketing/leads ────────────────────────────────────────
router.post('/leads', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, name, company, source } = req.body as {
      email: string;
      name?: string;
      company?: string;
      source?: string;
    };

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      platformFail(res, 400, 'Valid email address is required');
      return;
    }

    const lead = await masterPrisma.marketingLead.upsert({
      where: { email: email.toLowerCase().trim() },
      update: {
        ...(name ? { name: name.trim() } : {}),
        ...(company ? { company: company.trim() } : {}),
        status: 'SUBSCRIBED',
      },
      create: {
        email: email.toLowerCase().trim(),
        name: name?.trim() || null,
        company: company?.trim() || null,
        source: source || 'MANUAL',
        status: 'SUBSCRIBED',
      },
    });

    platformOk(res, lead, 201);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/platform/marketing/campaigns ─────────────────────────────────────
router.get('/campaigns', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const campaigns = await masterPrisma.marketingCampaign.findMany({
      orderBy: { createdAt: 'desc' },
    });
    platformOk(res, campaigns);
  } catch (err) {
    next(err);
  }
});

// ── POST /api/platform/marketing/campaigns ────────────────────────────────────
router.post('/campaigns', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, subject, previewText, contentHtml, targetAudience, templateId } = req.body as {
      title: string;
      subject: string;
      previewText?: string;
      contentHtml: string;
      targetAudience: 'ALL_LEADS' | 'DEMO_REQUESTERS' | 'TENANT_ADMINS' | 'SUBSCRIBERS';
      templateId?: string;
    };

    if (!title || !subject || !contentHtml) {
      platformFail(res, 400, 'Title, subject, and content are required');
      return;
    }

    const campaign = await masterPrisma.marketingCampaign.create({
      data: {
        title: title.trim(),
        subject: subject.trim(),
        previewText: previewText?.trim() || null,
        contentHtml,
        targetAudience: targetAudience || 'ALL_LEADS',
        templateId: templateId || null,
        status: 'DRAFT',
      },
    });

    platformOk(res, campaign, 201);
  } catch (err) {
    next(err);
  }
});

// ── POST /api/platform/marketing/campaigns/:id/send-test ───────────────────────
router.post('/campaigns/:id/send-test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { testEmail } = req.body as { testEmail?: string };
    const targetEmail = testEmail || (req as any).platformAdmin?.email;

    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      platformFail(res, 400, 'Valid test recipient email is required');
      return;
    }

    const campaign = await masterPrisma.marketingCampaign.findUnique({
      where: { id: req.params['id'] },
    });

    if (!campaign) {
      platformFail(res, 404, 'Campaign not found');
      return;
    }

    const result = await sendPlatformMail({
      to: targetEmail,
      subject: `[TEST] ${campaign.subject}`,
      html: `
        <div style="padding: 12px; background: #fef08a; border-radius: 6px; margin-bottom: 20px; font-family: sans-serif; font-size: 12px; color: #713f12;">
          <strong>Campaign Test Preview:</strong> Target Segment: ${campaign.targetAudience}
        </div>
        ${campaign.contentHtml}
      `,
      text: campaign.previewText || campaign.subject,
      type: 'CAMPAIGN',
      metadata: { campaignId: campaign.id, isTest: true },
    });

    if (result.success) {
      platformOk(res, { success: true, message: `Test email dispatched to ${targetEmail}` });
    } else {
      platformFail(res, 500, result.error || 'Failed to dispatch test email');
    }
  } catch (err) {
    next(err);
  }
});

// ── POST /api/platform/marketing/campaigns/:id/broadcast ──────────────────────
router.post('/campaigns/:id/broadcast', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const campaign = await masterPrisma.marketingCampaign.findUnique({
      where: { id: req.params['id'] },
    });

    if (!campaign) {
      platformFail(res, 404, 'Campaign not found');
      return;
    }

    // Resolve audience emails based on targetAudience
    const recipientEmails = new Set<string>();

    if (campaign.targetAudience === 'ALL_LEADS' || campaign.targetAudience === 'SUBSCRIBERS') {
      const leads = await masterPrisma.marketingLead.findMany({
        where: { status: 'SUBSCRIBED' },
        select: { email: true },
      });
      leads.forEach((l) => recipientEmails.add(l.email));
    }

    if (campaign.targetAudience === 'ALL_LEADS' || campaign.targetAudience === 'DEMO_REQUESTERS') {
      const demos = await masterPrisma.demoRequest.findMany({
        select: { email: true },
      });
      demos.forEach((d) => recipientEmails.add(d.email));
    }

    if (campaign.targetAudience === 'ALL_LEADS' || campaign.targetAudience === 'TENANT_ADMINS') {
      const tenants = await masterPrisma.tenant.findMany({
        where: { deletedAt: null },
        select: { adminEmail: true },
      });
      tenants.forEach((t) => recipientEmails.add(t.adminEmail));
    }

    const recipients = Array.from(recipientEmails).filter(Boolean);
    if (recipients.length === 0) {
      platformFail(res, 400, 'No recipients found in the selected target segment');
      return;
    }

    // Dispatch emails (batch with Promise.allSettled)
    let dispatched = 0;
    for (const email of recipients) {
      const result = await sendPlatformMail({
        to: email,
        subject: campaign.subject,
        html: campaign.contentHtml,
        text: campaign.previewText || campaign.subject,
        type: 'CAMPAIGN',
        metadata: { campaignId: campaign.id },
      });
      if (result.success) dispatched++;
    }

    const updated = await masterPrisma.marketingCampaign.update({
      where: { id: campaign.id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        sentCount: dispatched,
      },
    });

    platformOk(res, {
      campaign: updated,
      dispatched,
      totalRecipients: recipients.length,
      message: `Broadcast complete: ${dispatched} of ${recipients.length} emails delivered.`,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
