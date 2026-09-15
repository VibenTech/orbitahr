import { Router } from 'express';
import { getPlatformSettings, sendPlatformMail } from '../services/mailer';

const router = Router();

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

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
  const settings = await getPlatformSettings();
  const notifyEmail = settings.adminNotificationEmail || process.env['PLATFORM_NOTIFY_EMAIL'];

  if (notifyEmail) {
    sendPlatformMail({
      to: notifyEmail,
      subject: `Contact form: ${escapeHtml(subject)}`,
      html: `
        <h2>New Contact Form Submission</h2>
        <p><strong>Name:</strong> ${escapeHtml(contactName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(cleanEmail)}</p>
        ${company ? `<p><strong>Company:</strong> ${escapeHtml(company)}</p>` : ''}
        <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <p><strong>Message:</strong></p>
        <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
      `,
      type: 'DEMO_ADMIN_ALERT',
    }).catch(() => null);
  }

  sendPlatformMail({
    to: cleanEmail,
    subject: `We received your message`,
    html: `
      <h2>Thanks, ${escapeHtml(firstName.trim())}!</h2>
      <p>We've received your message and will get back to you within 1 business day.</p>
      <p>&#8212; The OrbitaHR Team</p>
    `,
    type: 'DEMO_CONFIRMATION',
  }).catch(() => null);

  res.status(200).json({ success: true });
});

export default router;
