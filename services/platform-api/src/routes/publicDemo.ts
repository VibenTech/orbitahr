import { Router } from 'express';
import { Resend } from 'resend';
import { masterPrisma } from '../index';

const router = Router();
const resend = new Resend(process.env['RESEND_API_KEY']);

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

  const demoRequest = await masterPrisma.demoRequest.create({
    data: { companyName, contactName, email, phone, companySize, message, status: 'NEW' },
  });

  const notifyEmail = process.env['PLATFORM_NOTIFY_EMAIL'];
  if (notifyEmail) {
    await resend.emails.send({
      from: `WorkSyncPro <${process.env['RESEND_FROM_EMAIL'] || 'noreply@worksyncpro.com'}>`,
      to: notifyEmail,
      subject: `New demo request from ${companyName}`,
      html: `
        <h2>New Demo Request</h2>
        <p><strong>Company:</strong> ${companyName}</p>
        <p><strong>Contact:</strong> ${contactName}</p>
        <p><strong>Email:</strong> ${email}</p>
        ${phone ? `<p><strong>Phone:</strong> ${phone}</p>` : ''}
        ${companySize ? `<p><strong>Company Size:</strong> ${companySize}</p>` : ''}
        ${message ? `<p><strong>Message:</strong> ${message}</p>` : ''}
        <p><a href="https://admin.worksyncpro.com/demo-requests/${demoRequest.id}">View in Admin</a></p>
      `,
    }).catch(() => null);
  }

  await resend.emails.send({
    from: `WorkSyncPro <${process.env['RESEND_FROM_EMAIL'] || 'noreply@worksyncpro.com'}>`,
    to: email,
    subject: `We received your demo request`,
    html: `
      <h2>Thanks, ${contactName}!</h2>
      <p>We've received your demo request for <strong>${companyName}</strong> and will be in touch within 1 business day.</p>
      <p>— The WorkSyncPro Team</p>
    `,
  }).catch(() => null);

  res.status(201).json({ success: true, id: demoRequest.id });
});

export default router;
