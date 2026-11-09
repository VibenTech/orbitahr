import { Router, type Request, type Response, type NextFunction } from 'express';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformOk, platformFail } from '../utils/platformJson';
import { getPlatformSettings, testSmtpConnection, type SmtpSettings } from '../services/mailer';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('mail'));

// ── GET /api/platform/settings/smtp ──────────────────────────────────────────
router.get('/smtp', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getPlatformSettings();
    // Mask password before returning to frontend
    const masked = {
      ...settings,
      smtpPass: settings.smtpPass ? '••••••••' : '',
    };
    platformOk(res, masked);
  } catch (err) {
    next(err);
  }
});

// ── PUT /api/platform/settings/smtp ──────────────────────────────────────────
router.put('/smtp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Partial<SmtpSettings>;
    const current = await getPlatformSettings();

    // Only update password if non-empty and not masked
    let finalPass = current.smtpPass;
    if (body.smtpPass !== undefined && body.smtpPass !== null && body.smtpPass !== '••••••••' && body.smtpPass.trim() !== '') {
      finalPass = body.smtpPass.trim();
    }

    const updated = await masterPrisma.platformSettings.upsert({
      where: { id: 'default' },
      update: {
        smtpHost: body.smtpHost?.trim() || null,
        smtpPort: Number(body.smtpPort) || 587,
        smtpSecure: Boolean(body.smtpSecure),
        smtpUser: body.smtpUser?.trim() || null,
        smtpPass: finalPass,
        fromEmail: body.fromEmail?.trim() || 'noreply@orbitahr.app',
        fromName: body.fromName?.trim() || 'OrbitaHR',
        replyTo: body.replyTo?.trim() || null,
        preset: body.preset?.trim() || 'custom',
        autoConfirmDemo: body.autoConfirmDemo !== undefined ? Boolean(body.autoConfirmDemo) : true,
        notifyAdminOnDemo: body.notifyAdminOnDemo !== undefined ? Boolean(body.notifyAdminOnDemo) : true,
        adminNotificationEmail: body.adminNotificationEmail?.trim() || 'admin@orbitahr.app',
        sendCredentialsOnCreate: body.sendCredentialsOnCreate !== undefined ? Boolean(body.sendCredentialsOnCreate) : true,
      },
      create: {
        id: 'default',
        smtpHost: body.smtpHost?.trim() || null,
        smtpPort: Number(body.smtpPort) || 587,
        smtpSecure: Boolean(body.smtpSecure),
        smtpUser: body.smtpUser?.trim() || null,
        smtpPass: finalPass,
        fromEmail: body.fromEmail?.trim() || 'noreply@orbitahr.app',
        fromName: body.fromName?.trim() || 'OrbitaHR',
        replyTo: body.replyTo?.trim() || null,
        preset: body.preset?.trim() || 'custom',
        autoConfirmDemo: body.autoConfirmDemo !== undefined ? Boolean(body.autoConfirmDemo) : true,
        notifyAdminOnDemo: body.notifyAdminOnDemo !== undefined ? Boolean(body.notifyAdminOnDemo) : true,
        adminNotificationEmail: body.adminNotificationEmail?.trim() || 'admin@orbitahr.app',
        sendCredentialsOnCreate: body.sendCredentialsOnCreate !== undefined ? Boolean(body.sendCredentialsOnCreate) : true,
      },
    });

    platformOk(res, {
      ...updated,
      smtpPass: updated.smtpPass ? '••••••••' : '',
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/platform/settings/smtp/test ────────────────────────────────────
router.post('/smtp/test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { recipientEmail, testFormat, ...candidateSettings } = req.body as Partial<SmtpSettings> & { recipientEmail?: string; testFormat?: 'styled' | 'simple' };
    
    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      platformFail(res, 400, 'Valid recipient email address is required');
      return;
    }

    const current = await getPlatformSettings();
    const effectiveSettings: SmtpSettings = {
      ...current,
      ...candidateSettings,
      smtpPass: (candidateSettings.smtpPass && candidateSettings.smtpPass !== '••••••••')
        ? candidateSettings.smtpPass
        : current.smtpPass,
    };

    const result = await testSmtpConnection(effectiveSettings, recipientEmail, testFormat === 'simple' ? 'simple' : 'styled');
    if (result.success) {
      platformOk(res, { success: true, logs: result.logs, message: `Test email sent to ${recipientEmail}` });
    } else {
      platformFail(res, 400, result.error || 'Connection failed', { logs: result.logs });
    }
  } catch (err) {
    next(err);
  }
});

// ── GET /api/platform/settings/mail-logs ──────────────────────────────────────
router.get('/mail-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query['limit'] ?? '30'), 10) || 30));
    const skip = (page - 1) * limit;
    const type = req.query['type'] as string | undefined;
    const status = req.query['status'] as string | undefined;

    const where: any = {};
    if (type) where.emailType = type;
    if (status) where.status = status;

    const [rows, total] = await Promise.all([
      masterPrisma.mailLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      masterPrisma.mailLog.count({ where }),
    ]);
    const logs = rows.map((log) => {
      if (!log.metadata || typeof log.metadata !== 'object' || Array.isArray(log.metadata)) return log;
      const { previewHtml: _html, previewText: _text, ...metadata } = log.metadata as Record<string, unknown>;
      return { ...log, metadata };
    });

    platformOk(res, {
      logs,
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

// ── GET /api/platform/settings/mail-logs/:id ─────────────────────────────────
router.get('/mail-logs/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const log = await masterPrisma.mailLog.findUnique({ where: { id: req.params['id'] } });
    if (!log) {
      platformFail(res, 404, 'Mail log not found');
      return;
    }
    platformOk(res, log);
  } catch (err) {
    next(err);
  }
});

export default router;
