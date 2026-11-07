import { Resend } from 'resend';
import type { PrismaClient } from '@prisma/tenant-client';
import { ensureResendSuccess } from '../lib/resend-result';
import { config } from '../config/server';
import { logApiError, logWarn } from '../lib/logger';
import { createTenantSmtpTransport, getRuntimeEmailDeliverySettings } from './emailDeliverySettings';
import { escapeHtml } from '../email-templates/helpers';
import { applyEmailLogo } from '@orbitahr/shared-types';
import { getEmailLogoUrl } from './emailBranding';
import {
  renderAssetAssignedEmail,
  renderAssetReturnedEmail,
  renderInterviewScheduledEmail,
  renderInviteEmail,
  renderLeaveApprovedEmail,
  renderLeaveRejectedEmail,
  renderOfferLetterEmail,
  renderPasswordResetEmail,
  renderPayslipReadyEmail,
  renderProjectAddedEmail,
  renderTaskAssignedEmail,
  renderEmployeeWelcomeEmail,
  renderExpenseDecisionEmail,
  renderOnboardingStartedEmail,
} from '../email-templates';
import type { OfferLetterData } from '../email-templates';
import type { ExpiryAlertPayload } from '../jobs/documentExpiryNotifier';
import { renderDocumentExpiryAlertEmail } from '../email-templates/document-expiry-alert';

class EmailService {
  private getClient(): Resend {
    return config.resendClient;
  }

  private async send(to: string, subject: string, html: string, db?: PrismaClient): Promise<void> {
    const delivery = db ? await getRuntimeEmailDeliverySettings(db) : null;
    const companyName = db ? await this.getTenantName(db) : null;
    const brandedSubject = companyName && companyName !== 'OrbitaHR' ? `${companyName.replace(/[\r\n]+/g, ' ')}: ${subject}` : subject;
    const withLogo = applyEmailLogo(html, await getEmailLogoUrl());
    const brandedHtml = companyName ? this.brandTenantInEmail(withLogo, companyName) : withLogo;
    /** Initial try + three retries ≈ 2s, 4s, 8s between attempts (API-010). */
    const MAX_ATTEMPTS = 4;
    const RETRY_DELAY_MS = [2_000, 4_000, 8_000] as const;
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        if (delivery?.provider === 'custom_smtp') {
          await this.sendViaSmtp(delivery, to, brandedSubject, brandedHtml, companyName);
          return;
        }
        const client = this.getClient();
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Email send timed out after 10s')), 10_000),
        );
        const result = await Promise.race([
          client.emails.send({ from: this.orbitaSender(companyName), to, subject: brandedSubject, html: brandedHtml }),
          timeout,
        ]);
        ensureResendSuccess(result, '[emailService]');
        return; // success
      } catch (err) {
        lastError = err;
        const isLastAttempt = attempt === MAX_ATTEMPTS;
        // Only retry on non-validation errors (avoid retrying bad email addresses)
        const isTransient = !(err instanceof Error && err.message.includes('validation'));
        if (!isLastAttempt && isTransient) {
          const delay = RETRY_DELAY_MS[attempt - 1] ?? 8_000;
          logWarn(undefined, 'emailService.sendRetry', {
            attempt,
            delayMs: delay,
            message: err instanceof Error ? err.message : String(err),
          });
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    logApiError(undefined, 'emailService.sendExhausted', lastError);
    throw lastError;
  }

  async sendDocumentExpiryAlert(to: string, payload: ExpiryAlertPayload, db: PrismaClient): Promise<void> {
    const { subject, html } = renderDocumentExpiryAlertEmail(payload);
    await this.send(to, subject, html, db);
  }

  private async getTenantName(db: PrismaClient): Promise<string> {
    try {
      const tenant = await db.tenantConfig.findUnique({ where: { id: 1 }, select: { name: true } });
      return tenant?.name?.replace(/[\r\n]+/g, ' ').trim() || 'Your workspace';
    } catch {
      return 'Your workspace';
    }
  }

  private brandTenantInEmail(html: string, companyName: string): string {
    const safeName = escapeHtml(companyName);
    return html.replace(
      'Sent by OrbitaHR · HR &amp; workforce tools for your team',
      `Sent by ${safeName} using OrbitaHR · HR &amp; workforce tools for your team`,
    );
  }

  private orbitaSender(companyName: string | null): string {
    const displayName = companyName && companyName !== 'OrbitaHR' ? `${companyName} via OrbitaHR` : 'OrbitaHR';
    return `"${displayName.replace(/[\r\n"]+/g, '')}" <${config.resendFromEmail}>`;
  }

  private async sendViaSmtp(settings: Awaited<ReturnType<typeof getRuntimeEmailDeliverySettings>>, to: string, subject: string, html: string, companyName: string | null): Promise<void> {
    const transport = await createTenantSmtpTransport(settings);
    await transport.sendMail({
      from: `"${[settings.fromName, companyName].filter(Boolean).join(' · ').replace(/[\r\n"]+/g, '') || 'Your workspace'}" <${settings.fromEmail}>`,
      to,
      subject,
      html,
      replyTo: settings.replyTo || undefined,
    });
  }

  // ── Auth ──────────────────────────────────────────────────────────────────

  async sendPasswordReset(to: string, firstName: string, resetUrl: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderPasswordResetEmail(firstName, resetUrl);
    await this.send(to, subject, html, db);
  }

  async sendInvite(to: string, firstName: string, inviteUrl: string, expiryDays: number, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderInviteEmail(firstName, inviteUrl, expiryDays);
    await this.send(to, subject, html, db);
  }

  async sendEmployeeWelcome(
    to: string,
    firstName: string,
    email: string,
    password: string,
    loginUrl: string,
    companyName: string,
    db?: PrismaClient,
  ): Promise<void> {
    const { subject, html } = renderEmployeeWelcomeEmail(firstName, email, password, loginUrl, companyName);
    await this.send(to, subject, html, db);
  }

  // ── Leave ─────────────────────────────────────────────────────────────────

  async sendLeaveApproved(to: string, firstName: string, leaveType: string, startDate: string, endDate: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderLeaveApprovedEmail(firstName, leaveType, startDate, endDate);
    await this.send(to, subject, html, db);
  }

  async sendLeaveRejected(to: string, firstName: string, leaveType: string, startDate: string, endDate: string, reason?: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderLeaveRejectedEmail(firstName, leaveType, startDate, endDate, reason);
    await this.send(to, subject, html, db);
  }

  async sendExpenseDecision(to: string, firstName: string, decision: 'approved' | 'rejected', db?: PrismaClient): Promise<void> {
    const { subject, html } = renderExpenseDecisionEmail(firstName, decision);
    await this.send(to, subject, html, db);
  }

  async sendOnboardingStarted(to: string, firstName: string, portalUrl?: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderOnboardingStartedEmail(firstName, portalUrl);
    await this.send(to, subject, html, db);
  }

  // ── Payroll ───────────────────────────────────────────────────────────────

  async sendPayslipReady(to: string, firstName: string, month: number, year: number, netSalary: string, payslipUrl?: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderPayslipReadyEmail(firstName, month, year, netSalary, payslipUrl);
    await this.send(to, subject, html, db);
  }

  // ── Assets ────────────────────────────────────────────────────────────────

  async sendAssetAssigned(
    to: string,
    firstName: string,
    assetName: string,
    assetTag: string,
    portalUrl?: string,
    db?: PrismaClient,
  ): Promise<void> {
    const { subject, html } = renderAssetAssignedEmail(firstName, assetName, assetTag, portalUrl);
    await this.send(to, subject, html, db);
  }

  async sendAssetReturned(to: string, firstName: string, assetName: string, assetTag: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderAssetReturnedEmail(firstName, assetName, assetTag);
    await this.send(to, subject, html, db);
  }

  // ── Projects ──────────────────────────────────────────────────────────────

  async sendProjectAdded(to: string, firstName: string, projectName: string, role?: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderProjectAddedEmail(firstName, projectName, role);
    await this.send(to, subject, html, db);
  }

  // ── Tasks ─────────────────────────────────────────────────────────────────

  async sendTaskAssigned(to: string, firstName: string, taskTitle: string, projectName: string, dueDate?: string, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderTaskAssignedEmail(firstName, taskTitle, projectName, dueDate);
    await this.send(to, subject, html, db);
  }

  // ── Interviews ────────────────────────────────────────────────────────────

  async sendInterviewScheduled(
    to: string,
    candidateName: string,
    jobTitle: string,
    scheduledDate: string,
    scheduledTime: string,
    type: string,
    location?: string,
    meetingLink?: string,
    db?: PrismaClient,
  ): Promise<void> {
    const { subject, html } = renderInterviewScheduledEmail(
      candidateName,
      jobTitle,
      scheduledDate,
      scheduledTime,
      type,
      location,
      meetingLink,
    );
    await this.send(to, subject, html, db);
  }
  // ── Offer Letters ─────────────────────────────────────────────────────────

  async sendOfferLetter(to: string, data: OfferLetterData, db?: PrismaClient): Promise<void> {
    const { subject, html } = renderOfferLetterEmail(data);
    await this.send(to, subject, html, db);
  }
}

export const emailService = new EmailService();
