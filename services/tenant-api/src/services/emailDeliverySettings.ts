import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import nodemailer from 'nodemailer';
import type { PrismaClient } from '@prisma/tenant-client';

export type EmailProvider = 'orbita' | 'custom_smtp';

export interface EmailDeliverySettings {
  provider: EmailProvider;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  hasPassword: boolean;
}

const DEFAULTS: EmailDeliverySettings = {
  provider: 'orbita',
  host: '',
  port: 587,
  secure: false,
  username: '',
  password: '',
  fromEmail: '',
  fromName: '',
  replyTo: '',
  hasPassword: false,
};

function isNonPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const parts = address.split('.').map(Number);
    const a = parts[0] ?? 0;
    const b = parts[1] ?? 0;
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  const normalized = address.toLowerCase();
  if (normalized.startsWith('::ffff:')) return isNonPublicAddress(normalized.slice(7));
  return normalized === '::' || normalized === '::1' ||
    /^(fc|fd|fe[89ab])/.test(normalized);
}

export async function createTenantSmtpTransport(settings: EmailDeliverySettings) {
  let addresses: Array<{ address: string; family: number }>;
  if (isIP(settings.host)) {
    addresses = [{ address: settings.host, family: isIP(settings.host) }];
  } else {
    addresses = await lookup(settings.host, { all: true, verbatim: true });
  }
  if (!addresses.length || addresses.some(({ address }) => isNonPublicAddress(address))) {
    throw new Error('SMTP host must resolve only to public IP addresses');
  }
  return nodemailer.createTransport({
    host: addresses[0]!.address,
    port: settings.port,
    secure: settings.secure,
    auth: settings.username ? { user: settings.username, pass: settings.password } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    ...(isIP(settings.host) ? {} : { tls: { servername: settings.host } }),
  });
}

function encryptionKey(): Buffer {
  // Use the dedicated stable key when configured; JWT_SECRET is a secure
  // fallback so custom SMTP remains usable in existing deployments.
  const secret = process.env.EMAIL_SETTINGS_ENCRYPTION_KEY || process.env.JWT_SECRET || '';
  if (secret.trim().length < 32) throw new Error('Email credential encryption is not configured');
  return createHash('sha256').update(secret).digest();
}

function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptSecret(value: string): string {
  const [version, iv, tag, ciphertext] = value.split(':');
  if (version !== 'v1' || !iv || !tag || !ciphertext) throw new Error('Stored email credential is invalid');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8');
}

async function readRows(db: PrismaClient) {
  return db.setting.findMany({ where: { category: 'email_delivery' } });
}

export async function getEmailDeliverySettings(db: PrismaClient): Promise<EmailDeliverySettings> {
  const rows = await readRows(db);
  const map = new Map(rows.map((row) => [row.key, row.value]));
  return {
    provider: map.get('email.provider') === 'custom_smtp' ? 'custom_smtp' : 'orbita',
    host: map.get('email.smtp.host') ?? DEFAULTS.host,
    port: Number(map.get('email.smtp.port')) || DEFAULTS.port,
    secure: map.get('email.smtp.secure') === 'true',
    username: map.get('email.smtp.username') ?? DEFAULTS.username,
    password: '',
    fromEmail: map.get('email.smtp.from_email') ?? DEFAULTS.fromEmail,
    fromName: map.get('email.smtp.from_name') ?? DEFAULTS.fromName,
    replyTo: map.get('email.smtp.reply_to') ?? DEFAULTS.replyTo,
    hasPassword: Boolean(map.get('email.smtp.password')),
  };
}

export async function getRuntimeEmailDeliverySettings(db: PrismaClient): Promise<EmailDeliverySettings> {
  const settings = await getEmailDeliverySettings(db);
  if (settings.provider === 'custom_smtp' && settings.hasPassword) {
    const rows = await readRows(db);
    const encryptedPassword = rows.find((row) => row.key === 'email.smtp.password')?.value;
    if (encryptedPassword) settings.password = decryptSecret(encryptedPassword);
  }
  return settings;
}

export async function saveEmailDeliverySettings(
  db: PrismaClient,
  input: Partial<EmailDeliverySettings>,
): Promise<EmailDeliverySettings> {
  let current = await getEmailDeliverySettings(db);
  const provider = input.provider ?? current.provider;
  if (provider !== 'orbita' && provider !== 'custom_smtp') throw new Error('Choose a valid email provider');
  if (provider === 'custom_smtp' && !input.password && current.hasPassword) {
    current = await getRuntimeEmailDeliverySettings(db);
  }

  for (const key of ['host', 'username', 'password', 'fromEmail', 'fromName', 'replyTo'] as const) {
    if (input[key] !== undefined && typeof input[key] !== 'string') throw new Error(`Invalid ${key} value`);
  }
  if (input.port !== undefined && !Number.isInteger(Number(input.port))) throw new Error('Enter a valid SMTP host and port');
  if (input.secure !== undefined && typeof input.secure !== 'boolean') throw new Error('Invalid secure connection setting');

  const next = { ...current, ...input, provider };
  if (next.password === '••••••••••••') next.password = current.password;
  next.port = Number(next.port);
  next.host = next.host.trim();
  next.username = next.username.trim();
  next.fromEmail = next.fromEmail.trim();
  next.fromName = next.fromName.trim();
  next.replyTo = next.replyTo.trim();

  if (provider === 'custom_smtp') {
    if (!next.host || !Number.isInteger(next.port) || next.port < 1 || next.port > 65535) {
      throw new Error('Enter a valid SMTP host and port');
    }
    if (!/^[a-zA-Z0-9.-]+$/.test(next.host) || next.host.includes('..')) throw new Error('Enter a valid SMTP host and port');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.fromEmail)) throw new Error('Enter a valid sender email address');
    if (next.replyTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.replyTo)) throw new Error('Enter a valid reply-to email address');
    if (!next.password && !current.hasPassword) throw new Error('Enter the SMTP password');
  }

  const values: Array<{ key: string; value: string; isSensitive?: boolean }> = [
    { key: 'email.provider', value: provider },
    { key: 'email.smtp.host', value: next.host },
    { key: 'email.smtp.port', value: String(next.port) },
    { key: 'email.smtp.secure', value: String(Boolean(next.secure)) },
    { key: 'email.smtp.username', value: next.username },
    { key: 'email.smtp.from_email', value: next.fromEmail },
    { key: 'email.smtp.from_name', value: next.fromName },
    { key: 'email.smtp.reply_to', value: next.replyTo },
  ];
  if (next.password && next.password !== '••••••••••••') {
    values.push({ key: 'email.smtp.password', value: encryptSecret(next.password), isSensitive: true });
  }

  await Promise.all(values.map(({ key, value, isSensitive = false }) => db.setting.upsert({
    where: { key },
    update: { value, category: 'email_delivery', isSensitive },
    create: { key, value, category: 'email_delivery', isSensitive },
  })));

  return getEmailDeliverySettings(db);
}

export async function testCustomSmtpConnection(db: PrismaClient, recipient: string): Promise<void> {
  const settings = await getRuntimeEmailDeliverySettings(db);
  if (settings.provider !== 'custom_smtp') throw new Error('Select your own SMTP server before testing it');
  const transport = await createTenantSmtpTransport(settings);
  await transport.verify();
  const tenant = await db.tenantConfig.findUnique({ where: { id: 1 }, select: { name: true } });
  const tenantName = tenant?.name?.trim() || 'Your workspace';
  await transport.sendMail({
    from: `"${settings.fromName || 'Your workspace'}" <${settings.fromEmail}>`,
    to: recipient,
    replyTo: settings.replyTo || undefined,
    subject: `${tenantName}: mail server connection test`,
    text: `Your ${tenantName} mail server settings are working. OrbitaHR messages sent for your workspace will identify ${tenantName}.`,
  });
}
