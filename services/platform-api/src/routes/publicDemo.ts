import { Router } from 'express';
import { enrollAutomations } from '../services/marketingCore';
import { masterPrisma } from '../index';
import {
  getPlatformSettings,
  sendPlatformMail,
  getDemoConfirmationTemplate,
  getDemoAdminAlertTemplate,
} from '../services/mailer';

const router = Router();

// POST /api/public/demo
router.post('/', async (req, res) => {
  const { companyName, contactName, email, phone, companySize, message } = req.body as {
    companyName: string;
    contactName: string;
    email: string;
    phone?: string;
    companySize?: string;
    message?: string;
  };

  if (!companyName || !contactName || !email) {
    res.status(400).json({ error: 'companyName, contactName, and email are required' });
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({ error: 'Invalid email address' });
    return;
  }

  const cleanEmail = email.toLowerCase().trim();

  // 1. Create Demo Request
  const demoRequest = await masterPrisma.demoRequest.create({
    data: {
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      email: cleanEmail,
      phone: phone?.trim() || null,
      companySize: companySize?.trim() || null,
      message: message?.trim() || null,
      status: 'NEW',
    },
  });

  // 2. Automatically register / update as a Marketing Lead
  const marketingLead = await masterPrisma.marketingLead.upsert({
    where: { email: cleanEmail },
    update: {
      name: contactName.trim(),
      company: companyName.trim(),
      demoRequestId: demoRequest.id,
    },
    create: {
      email: cleanEmail,
      name: contactName.trim(),
      company: companyName.trim(),
      source: 'DEMO_REQUEST',
      demoRequestId: demoRequest.id,
      phone: phone?.trim() || null,
      companySize: companySize?.trim() || null,
      status: 'NOT_SUBSCRIBED',
    },
  }).catch((err) => console.warn('[publicDemo] MarketingLead upsert skipped:', err));

  if (marketingLead) await enrollAutomations(marketingLead.id, 'NEW_LEAD').catch((error) => console.error('[publicDemo] follow-up enrollment failed', error));

  // 3. Automated Notifications based on Settings
  const settings = await getPlatformSettings();

  // User Confirmation Email
  if (settings.autoConfirmDemo) {
    const tmpl = getDemoConfirmationTemplate(demoRequest);
    sendPlatformMail({
      to: cleanEmail,
      subject: tmpl.subject,
      html: tmpl.html,
      text: tmpl.text,
      type: 'DEMO_CONFIRMATION',
      metadata: { demoRequestId: demoRequest.id },
    }).catch((err) => console.error('[publicDemo] autoConfirmDemo send error:', err));
  }

  // Internal Admin Alert
  if (settings.notifyAdminOnDemo && settings.adminNotificationEmail) {
    const alertTmpl = getDemoAdminAlertTemplate(demoRequest);
    sendPlatformMail({
      to: settings.adminNotificationEmail,
      subject: alertTmpl.subject,
      html: alertTmpl.html,
      text: alertTmpl.text,
      type: 'DEMO_ADMIN_ALERT',
      metadata: { demoRequestId: demoRequest.id },
    }).catch((err) => console.error('[publicDemo] notifyAdminOnDemo send error:', err));
  }

  res.status(201).json({ success: true, id: demoRequest.id });
});

export default router;
