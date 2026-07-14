import type { PrismaClient } from '@prisma/tenant-client';
import { Resend } from 'resend';
import { config } from '../config/server';
import { ensureResendSuccess } from '../lib/resend-result';
import { renderDocumentExpiryAlertEmail } from '../email-templates/document-expiry-alert';

const NOTICE_WINDOWS_ASC = [30, 60, 90] as const;
const NOTIFY_ROLE_NAMES = ['Super Admin', 'HR Manager'];
const MS_PER_DAY = 86_400_000;

export interface ExpiringItem {
  employeeId: string;
  employeeName: string;
  docName: string;
  category: string;
  expiryDate: Date;
  daysRemaining: number;
  office: string | null;
  countryCode: string | null;
}

export interface ExpiryAlertPayload {
  windowDays: number[];
  generatedAt: Date;
  totalItems: number;
  itemsByWindow: Record<number, ExpiringItem[]>;
  expiredItems: ExpiringItem[];
}

export interface DocumentExpiryScanResult {
  payload: ExpiryAlertPayload;
  notified: number;
  errors: string[];
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY);
}

type EmployeeWithOffice = {
  id: string;
  firstName: string;
  lastName: string;
  office: { name: string; country: string | null } | null;
};

/**
 * Scans EmployeeComplianceDoc + EmployeeVisaRecord for a single tenant DB and
 * emails an aggregated 90/60/30-day expiry digest to Super Admin / HR Manager.
 * Mirrors the single-tenant `(db) => result` shape of payrollGenerator.ts —
 * invoke once per tenant DB connection (see routes/countryComplianceRoutes.ts
 * `/internal/document-expiry-scan` for the per-tenant trigger).
 */
export class DocumentExpiryNotifier {
  private resend: Resend;

  constructor() {
    this.resend = config.resendClient;
  }

  async run(db: PrismaClient): Promise<DocumentExpiryScanResult> {
    const errors: string[] = [];
    const payload = await this.buildAlertPayload(db);

    let notified = 0;
    if (payload.totalItems > 0) {
      try {
        notified = await this.sendAlert(db, payload);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : 'Unknown error sending expiry alert');
      }
    }

    return { payload, notified, errors };
  }

  async buildAlertPayload(db: PrismaClient): Promise<ExpiryAlertPayload> {
    const now = new Date();
    const horizonDays = Math.max(...NOTICE_WINDOWS_ASC);
    const horizon = new Date(now.getTime() + horizonDays * MS_PER_DAY);

    const [complianceDocs, visaRecords] = await Promise.all([
      db.employeeComplianceDoc.findMany({
        where: {
          deletedAt: null,
          expiryDate: { not: null, lte: horizon },
          verificationStatus: { not: 'REJECTED' },
        },
        include: { employee: { include: { office: true } } },
      }),
      db.employeeVisaRecord.findMany({
        where: {
          deletedAt: null,
          expiryDate: { not: null, lte: horizon },
          status: { not: 'CANCELLED' },
        },
        include: { employee: { include: { office: true } } },
      }),
    ]);

    const itemsByWindow: Record<number, ExpiringItem[]> = {};
    for (const w of NOTICE_WINDOWS_ASC) itemsByWindow[w] = [];
    const expiredItems: ExpiringItem[] = [];

    const classify = (
      expiryDate: Date,
      employee: EmployeeWithOffice,
      docName: string,
      category: string,
    ): void => {
      const daysRemaining = daysBetween(now, expiryDate);
      const item: ExpiringItem = {
        employeeId: employee.id,
        employeeName: `${employee.firstName} ${employee.lastName}`,
        docName,
        category,
        expiryDate,
        daysRemaining,
        office: employee.office?.name ?? null,
        countryCode: employee.office?.country ?? null,
      };

      if (daysRemaining < 0) {
        expiredItems.push(item);
        return;
      }

      // Bucket into the smallest configured window the document falls within
      // (e.g. a document expiring in 45 days surfaces under the 60-day bucket).
      const window = NOTICE_WINDOWS_ASC.find((w) => daysRemaining <= w);
      if (window !== undefined) itemsByWindow[window]!.push(item);
    };

    for (const doc of complianceDocs) {
      if (!doc.expiryDate || !doc.employee) continue;
      classify(doc.expiryDate, doc.employee as EmployeeWithOffice, doc.name, doc.category);
    }
    for (const visa of visaRecords) {
      if (!visa.expiryDate || !visa.employee) continue;
      classify(visa.expiryDate, visa.employee as EmployeeWithOffice, `Visa: ${visa.visaType}`, 'VISA');
    }

    const totalItems =
      expiredItems.length + NOTICE_WINDOWS_ASC.reduce((sum, w) => sum + itemsByWindow[w]!.length, 0);

    return {
      windowDays: [...NOTICE_WINDOWS_ASC],
      generatedAt: now,
      totalItems,
      itemsByWindow,
      expiredItems,
    };
  }

  private async sendAlert(db: PrismaClient, payload: ExpiryAlertPayload): Promise<number> {
    const recipients = await db.user.findMany({
      where: {
        status: 'ACTIVE',
        roleAssignments: { some: { role: { name: { in: NOTIFY_ROLE_NAMES } } } },
      },
      select: { email: true },
    });

    if (!recipients.length) return 0;

    const { subject, html } = renderDocumentExpiryAlertEmail(payload);

    let sent = 0;
    for (const recipient of recipients) {
      try {
        const result = await this.resend.emails.send({
          from: process.env['RESEND_FROM_EMAIL'] || 'noreply@orbitahr.app',
          to: recipient.email,
          subject,
          html,
        });
        ensureResendSuccess(result, '[documentExpiryNotifier]');
        sent++;
      } catch (error) {
        console.error(`[documentExpiryNotifier] Failed to send expiry alert to ${recipient.email}:`, error);
      }
    }
    return sent;
  }
}

export const documentExpiryNotifier = new DocumentExpiryNotifier();
