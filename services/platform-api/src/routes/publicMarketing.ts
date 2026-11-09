import { Router } from 'express';
import { masterPrisma } from '../db';
import { verifyUnsubscribe } from '../services/marketingCore';
const router = Router();
router.all('/unsubscribe/:id', async (req, res, next) => {
  try {
    const id = req.params['id']!, token = String(req.query['token'] || '');
    if (!verifyUnsubscribe(id, token)) { res.status(400).type('text').send('This unsubscribe link is invalid.'); return; }
    if (!await masterPrisma.marketingLead.findUnique({ where: { id }, select: { id: true } })) { res.status(404).type('text').send('Contact not found.'); return; }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      res.type('html').send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Marketing preferences · OrbitaHR</title></head><body style="font:16px Arial;max-width:480px;margin:80px auto;padding:24px;line-height:1.6"><h1>Marketing preferences</h1><p>Stop receiving marketing emails from OrbitaHR. Account and service notifications will continue.</p><form method="post"><button style="padding:12px 20px;background:#098a9e;color:white;border:0;border-radius:8px">Unsubscribe</button></form></body></html>'); return;
    }
    if (req.method !== 'POST') { res.sendStatus(405); return; }
    await masterPrisma.$transaction(async (tx) => { await tx.marketingLead.update({ where: { id }, data: { status: 'UNSUBSCRIBED' } }); await tx.marketingAutomationRun.updateMany({ where: { leadId: id, status: 'PENDING', automation: { action: 'EMAIL' } }, data: { status: 'SKIPPED', error: 'Contact unsubscribed', completedAt: new Date() } }); await tx.marketingActivity.create({ data: { leadId: id, kind: 'SUBSCRIPTION', text: 'Contact unsubscribed from marketing emails' } }); });
    res.type('html').send('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribed · OrbitaHR</title></head><body style="font:16px Arial;max-width:480px;margin:80px auto;padding:24px"><h1>You are unsubscribed</h1><p>You will no longer receive OrbitaHR marketing emails.</p></body></html>');
  } catch (error) { next(error); }
});
export default router;
