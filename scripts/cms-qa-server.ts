import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const previous = existsSync('.local/cms-qa/session.json') ? JSON.parse(readFileSync('.local/cms-qa/session.json', 'utf8')) : {};
import { randomBytes } from 'node:crypto';
process.env.MASTER_DATABASE_URL = readFileSync('.local/cms-qa/database-url', 'utf8').trim();
const qaDatabase = new URL(process.env.MASTER_DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(qaDatabase.hostname) || !qaDatabase.pathname.includes('cms_qa_')) throw new Error('QA server requires an isolated local cms_qa_ database; refusing target before any writes.');
process.env.PLATFORM_JWT_SECRET = previous.jwtSecret ?? randomBytes(32).toString('hex');
process.env.PLATFORM_API_NO_LISTEN = '1';
process.env.REDIS_URL = '';
process.env.RESEND_API_KEY = '';
const secret = previous.cacheSecret ?? randomBytes(32).toString('hex');
process.env.CMS_REVALIDATION_SECRET = secret;
process.env.CMS_REVALIDATION_URL = 'http://127.0.0.1:3313/api/cms-revalidate';
const { database } = await import('../services/platform-api/src/db');
const bcrypt = (await import('../services/platform-api/node_modules/bcryptjs')).default;
const password = previous.password ?? randomBytes(18).toString('hex');
const passwordHash = await bcrypt.hash(password, 10);
const admins = [];
for (const role of ['OWNER', 'EDITOR', 'PUBLISHER'] as const) {
    const email = `cms-qa-${role.toLowerCase()}@example.invalid`;
    const admin = await database.platformAdmin.upsert({ where: { email }, create: { email, name: `CMS QA ${role}`, passwordHash, cmsRole: role }, update: { passwordHash, cmsRole: role, isActive: true } });
    admins.push({ id: admin.id, email, role });
}
// Keep every outbound email inside nodemailer's built-in stream transport.
await database.platformSettings.updateMany({ data: { smtpHost: null, smtpUser: null, smtpPass: null, autoConfirmDemo: true, notifyAdminOnDemo: true, adminNotificationEmail: 'cms-qa-inbox@example.invalid' } });
const jwt = (await import('../services/platform-api/node_modules/jsonwebtoken')).default;
writeFileSync('.local/cms-qa/session.json', JSON.stringify({ password, jwtSecret: process.env.PLATFORM_JWT_SECRET, admins: admins.map(a => ({ ...a, token: jwt.sign({ adminId: a.id, email: a.email, role: 'SUPER_ADMIN' }, process.env.PLATFORM_JWT_SECRET!, { expiresIn: '8h' }) })), cacheSecret: secret }), { mode: 0o600 });
const { default: app } = await import('../services/platform-api/src/index');
app.listen(4101, '127.0.0.1', () => console.log('Isolated CMS QA API ready at http://127.0.0.1:4101 (mail captured locally)'));
const { startCmsWorker } = await import('../services/platform-api/src/services/cmsWorker');
if (process.env.CMS_QA_MANUAL_WORKER !== '1')
    startCmsWorker();
