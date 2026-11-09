import { Router } from 'express';
import { masterPrisma } from '../db';
import { enrollAutomations } from '../services/marketingCore';
import { getContactAcknowledgementTemplate, getContactAdminAlertTemplate, getPlatformSettings, sendPlatformMail } from '../services/mailer';

const router = Router();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/public/contact
router.post('/', async (req, res) => {
  const { firstName, lastName, email, company, subject, message } = req.body as {
    firstName: string;
    lastName: string;
    email: string;
    company?: string;
    subject: string;
    message: string;
  };

  if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
    res.status(400).json({ success: false, message: 'firstName, lastName, email, subject, and message are required' });
    return;
  }
  if (!emailRegex.test(email)) {
    res.status(400).json({ success: false, message: 'Invalid email address' });
    return;
  }
  if (message.trim().length < 10) {
    res.status(400).json({ success: false, message: 'Message must be at least 10 characters' });
    return;
  }

  const contactName = `${firstName.trim()} ${lastName.trim()}`;
  const cleanEmail = email.toLowerCase().trim();
  const lead = await masterPrisma.marketingLead.upsert({ where: { email: cleanEmail }, update: { name: contactName, ...(company ? { company: company.trim() } : {}) }, create: { email: cleanEmail, name: contactName, company: company?.trim() || null, source: 'CONTACT', status: 'NOT_SUBSCRIBED' } });
  await enrollAutomations(lead.id, 'NEW_LEAD');
  const settings = await getPlatformSettings();
  const notifyEmail = settings.adminNotificationEmail || process.env['PLATFORM_NOTIFY_EMAIL'];

  if (notifyEmail) {
    const alert = getContactAdminAlertTemplate({ contactName, email: cleanEmail, company: company || null, subject, message });
    sendPlatformMail({
      to: notifyEmail,
      subject: alert.subject,
      html: alert.html,
      text: alert.text,
      type: 'DEMO_ADMIN_ALERT',
    }).catch(() => null);
  }

  const acknowledgement = getContactAcknowledgementTemplate(firstName.trim());
  sendPlatformMail({
    to: cleanEmail,
    subject: acknowledgement.subject,
    html: acknowledgement.html,
    text: acknowledgement.text,
    type: 'DEMO_CONFIRMATION',
  }).catch(() => null);

  res.status(200).json({ success: true });
});

export default router;
