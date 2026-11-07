import { describe, expect, it } from 'bun:test';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyEmailLogo, DEFAULT_EMAIL_LOGO_URL } from '@orbitahr/shared-types';
import { buildEmailTemplateSeeds } from '../../../packages/prisma-master/email-template-seed';
import { renderTemplateHtml, sanitizeEmailHtml } from '../src/services/emailTemplateHtml';

const seeds = buildEmailTemplateSeeds();

describe('seeded email templates', () => {
  it('covers every email the platform and tenants send, with unique keys', () => {
    const keys = seeds.map((seed) => seed.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of [
      'tenant-credentials', 'demo-confirmation', 'demo-admin-alert', 'contact-acknowledgement', 'contact-admin-alert',
      'password-reset', 'user-invite', 'employee-welcome', 'leave-approved', 'leave-rejected', 'payslip-ready',
      'expense-decision', 'asset-assigned', 'asset-returned', 'project-added', 'task-assigned', 'interview-scheduled',
      'offer-letter', 'onboarding-started', 'document-expiry-alert',
    ]) expect(keys).toContain(key);
  });

  it('puts the brand-logo placeholder in every template, filled with the chosen logo at send time', () => {
    for (const seed of seeds) {
      expect(seed.htmlBody).toContain('<img src="{{brandLogoUrl}}" alt="OrbitaHR"');
      expect(seed.variables.map((variable) => variable.key)).not.toContain('brandLogoUrl');
    }
    const html = seeds[0]!.htmlBody;
    expect(applyEmailLogo(html, null)).toContain(`src="${DEFAULT_EMAIL_LOGO_URL}"`);
    expect(applyEmailLogo(html, 'https://cdn.example.com/logo.png?a=1&b=2')).toContain('src="https://cdn.example.com/logo.png?a=1&amp;b=2"');
    expect(applyEmailLogo(html, 'javascript:alert(1)')).toContain(`src="${DEFAULT_EMAIL_LOGO_URL}"`);
    const rendered = renderTemplateHtml(html, { ...Object.fromEntries(seeds[0]!.variables.map((v) => [v.key, 'x'])), brandLogoUrl: 'https://cdn.example.com/logo.png' });
    expect(rendered).toContain('src="https://cdn.example.com/logo.png"');
  });

  it('ships the default email logo at the public website URL used by every email', () => {
    const assetPath = fileURLToPath(new URL('../../../apps/tenant-web/public/brand/orbithr-email-logo-480x144.png', import.meta.url));
    expect(new URL(DEFAULT_EMAIL_LOGO_URL).pathname).toBe('/brand/orbithr-email-logo-480x144.png');
    expect(existsSync(assetPath)).toBe(true);
    expect(statSync(assetPath).size).toBeGreaterThan(1000);
  });

  it('stores HTML that survives a re-save in the template editor unchanged', () => {
    for (const seed of seeds) expect(sanitizeEmailHtml(seed.htmlBody)).toBe(seed.htmlBody);
  });

  it('keeps variable links and checks them again after rendering', () => {
    const reset = seeds.find((seed) => seed.key === 'password-reset')!;
    expect(reset.htmlBody).toContain('href="{{resetUrl}}"');
    const good = renderTemplateHtml(reset.htmlBody, { firstName: 'Ana', resetUrl: 'https://acme.orbitahr.app/reset?token=a&b=1' });
    expect(good).toContain('href="https://acme.orbitahr.app/reset?token=a&amp;b=1"');
    expect(good).toContain('Hi Ana,');
    const bad = renderTemplateHtml(reset.htmlBody, { firstName: '<b>x</b>', resetUrl: 'javascript:alert(1)' });
    expect(bad).not.toMatch(/href="javascript:|<b>x/);
    expect(bad).toContain("Hi &lt;b&gt;x&lt;/b&gt;,");
  });

  it('includes a plain-text version and declares only valid variable keys', () => {
    for (const seed of seeds) {
      expect(seed.textBody.length).toBeGreaterThan(20);
      expect(seed.textBody).not.toMatch(/<[a-z]/i);
      expect(seed.variables.length).toBeLessThanOrEqual(40);
      for (const variable of seed.variables) expect(variable.key).toMatch(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/);
    }
  });
});

describe('website colour theme in emails', () => {
  const OFF_BRAND = /#(4f46e5|4338ca|6366f1|eef2ff|312e81|18181b|3f3f46|71717a|e4e4e7)\b/i;

  it('renders seeded templates in the website palette', () => {
    for (const seed of seeds) {
      expect(seed.htmlBody).toContain('#098A9E');
      expect(seed.htmlBody).toContain('#040B32');
      expect(seed.htmlBody).not.toMatch(OFF_BRAND);
    }
  });

  it('follows a custom website primary colour', async () => {
    const { emailThemeFromSiteColors } = await import('@orbitahr/shared-types');
    const themed = buildEmailTemplateSeeds(emailThemeFromSiteColors({ primary: '#7C3AED', lightText: '#111827' }));
    expect(themed[0]!.htmlBody).toContain('#7C3AED');
    expect(themed[0]!.htmlBody).toContain('#111827');
    expect(emailThemeFromSiteColors({ primary: 'red' }).primary).toBe('#098A9E');
  });

  it('brands every built-in platform email with the logo and website colours', async () => {
    const mailer = await import('../src/services/mailer');
    const demo = { id: 'd1', companyName: 'Acme <b>', contactName: 'Ana', email: 'ana@acme.test', phone: null, companySize: '11-50', message: 'Hi' };
    const emails = [
      mailer.getDemoConfirmationTemplate(demo),
      mailer.getDemoAdminAlertTemplate(demo),
      mailer.getTenantCredentialsTemplate({ tenantName: 'Acme', slug: 'acme', adminEmail: 'a@acme.test', tempPassword: 'P@ss', plan: 'STARTER' }),
      mailer.getSmtpTestTemplate({ smtpHost: 'smtp.test', smtpPort: 587, fromName: 'OrbitaHR', fromEmail: 'no-reply@orbitahr.app' }),
      mailer.getContactAcknowledgementTemplate('Ana'),
      mailer.getContactAdminAlertTemplate({ contactName: 'Ana', email: 'ana@acme.test', subject: 'Hello', message: 'Line 1\nLine 2' }),
    ];
    for (const email of emails) {
      expect(email.html).toContain('src="{{brandLogoUrl}}"');
      expect(email.html).toContain('#098A9E');
      expect(email.html).not.toMatch(OFF_BRAND);
      expect(email.text.length).toBeGreaterThan(10);
    }
    expect(emails[0]!.html).toContain('Acme &lt;b&gt;');
  });
});
