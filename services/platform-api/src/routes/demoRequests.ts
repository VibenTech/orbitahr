import { linkMarketingTenant } from '../services/marketingWorker';
import type { Prisma, DemoRequestStatus } from '@prisma/master-client';
import { Router, type NextFunction, type Request, type Response } from 'express';
import axios from 'axios';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformFail, platformOk } from '../utils/platformJson';
import {
  getPlatformSettings,
  sendPlatformMail,
  getDemoConfirmationTemplate,
  getTenantCredentialsTemplate,
} from '../services/mailer';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('demo_requests'));

// GET /api/platform/demo-requests
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query['limit'] || '20'), 10) || 20));
    const status = req.query['status'] === 'SCHEDULED' ? 'APPROVED' : String(req.query['status'] || '');
    if (status && !['NEW', 'CONTACTED', 'APPROVED', 'CONVERTED', 'REJECTED'].includes(status)) return platformFail(res, 400, 'Invalid demo request status');
    const q = String(req.query['q'] || '').trim().slice(0, 120);
    const where: Prisma.DemoRequestWhereInput = { ...(status ? { status: status as DemoRequestStatus } : {}), ...(q ? { OR: ['companyName', 'contactName', 'email'].map((field) => ({ [field]: { contains: q, mode: 'insensitive' } })) } : {}) };
    const [items, total] = await Promise.all([
      masterPrisma.demoRequest.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      masterPrisma.demoRequest.count({ where }),
    ]);
    platformOk(res, { data: items, pagination: { page, limit, total } });
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/demo-requests/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await masterPrisma.demoRequest.findUnique({ where: { id: req.params['id'] } });
    if (!item) { platformFail(res, 404, 'Not found'); return; }
    platformOk(res, item);
  } catch (err) {
    next(err);
  }
});

// PUT /api/platform/demo-requests/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status: requestedStatus, notes } = req.body as { status?: string; notes?: string };
    const status = requestedStatus === 'SCHEDULED' ? 'APPROVED' : requestedStatus;
    if (status && !['NEW', 'CONTACTED', 'APPROVED', 'CONVERTED', 'REJECTED'].includes(status)) return platformFail(res, 400, 'Invalid demo request status');
    const updated = await masterPrisma.demoRequest.update({
      where: { id: req.params['id'] },
      data: { ...(status && { status: status as never }), ...(notes !== undefined && { notes }) },
    });
    platformOk(res, updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/demo-requests/:id/resend-confirmation
router.post('/:id/resend-confirmation', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const demoReq = await masterPrisma.demoRequest.findUnique({ where: { id: req.params['id'] } });
    if (!demoReq) { platformFail(res, 404, 'Demo request not found'); return; }

    const tmpl = getDemoConfirmationTemplate(demoReq);
    const result = await sendPlatformMail({
      to: demoReq.email,
      subject: tmpl.subject,
      html: tmpl.html,
      text: tmpl.text,
      type: 'DEMO_CONFIRMATION',
      metadata: { demoRequestId: demoReq.id, isResend: true },
    });

    if (result.success) {
      platformOk(res, { message: `Confirmation email re-dispatched to ${demoReq.email}` });
    } else {
      platformFail(res, 500, result.error || 'Failed to dispatch email');
    }
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/demo-requests/:id/convert
router.post('/:id/convert', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug, plan, features, adminPassword } = req.body as {
      slug: string; plan: string; features: string[]; adminPassword: string;
    };

    const demoReq = await masterPrisma.demoRequest.findUnique({ where: { id: req.params['id'] } });
    if (!demoReq) { platformFail(res, 404, 'Demo request not found'); return; }

    const provisioningUrl = process.env['PROVISIONING_URL'] || 'http://provisioning-engine:5000';
    const result = await axios.post(`${provisioningUrl}/provision`, {
      slug,
      name: demoReq.companyName,
      adminEmail: demoReq.email,
      adminPassword,
      plan,
      features: features ?? [],
    }, {
      headers: { 'x-provisioning-secret': process.env['PROVISIONING_SECRET'] },
    });

    if (!result.data.success) {
      platformFail(res, 500, result.data.error ?? 'Provisioning failed');
      return;
    }

    await masterPrisma.demoRequest.update({
      where: { id: demoReq.id },
      data: { status: 'CONVERTED', convertedTenantId: result.data.tenantId },
    });

    await linkMarketingTenant(demoReq.email, result.data.tenantId);

    // Dispatch credentials email
    const settings = await getPlatformSettings();
    if (settings.sendCredentialsOnCreate) {
      const credTmpl = getTenantCredentialsTemplate({
        tenantName: demoReq.companyName,
        slug,
        adminEmail: demoReq.email,
        tempPassword: adminPassword,
        plan,
        features,
      });
      const auditTmpl = getTenantCredentialsTemplate({
        tenantName: demoReq.companyName,
        slug,
        adminEmail: demoReq.email,
        tempPassword: '[Hidden for security]',
        plan,
        features,
      });

      sendPlatformMail({
        to: demoReq.email,
        subject: credTmpl.subject,
        html: credTmpl.html,
        text: credTmpl.text,
        type: 'TENANT_CREDENTIALS',
        metadata: { tenantSlug: slug, demoRequestId: demoReq.id },
        logPreviewHtml: auditTmpl.html,
        logPreviewText: auditTmpl.text,
      }).catch((err) => console.error('[convert] credentials dispatch error:', err));
    }

    platformOk(res, result.data);
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      platformFail(res, status, String(message));
      return;
    }
    next(err);
  }
});

export default router;
