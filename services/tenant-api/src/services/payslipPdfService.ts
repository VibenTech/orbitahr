import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import type { PayslipData, PayslipLine } from './payrollService';

/* ────────────────────────────────────────────────────────────────────
   Payslip PDF renderer. Streams a single-page A4 slip straight to the
   response — nothing is buffered or written to disk, so a slip for a
   large run costs the same memory as a small one.

   Amounts arrive as major currency units (PayslipData), already
   rounded by the payroll engine. This module never re-derives a
   figure: it prints what was persisted at generate() time, so the PDF
   can never disagree with the payslip stored in the DB.
──────────────────────────────────────────────────────────────────── */

const PAGE_MARGIN = 50;
const CONTENT_WIDTH = 595.28 - PAGE_MARGIN * 2; // A4 width minus margins

const INK = '#111827';
const MUTED = '#6b7280';
const RULE = '#e5e7eb';
const NEGATIVE = '#b91c1c';

/** `Alex Morgan — July 2026` → `payslip-alex-morgan-july-2026.pdf` */
export function payslipFilename(slip: PayslipData): string {
  const slug = `${slip.employeeName}-${slip.period}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `payslip-${slug || slip.itemId}.pdf`;
}

function fmtMoney(amount: number, symbol: string): string {
  const n = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${amount < 0 ? '-' : ''}${symbol}${n}`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

type Doc = InstanceType<typeof PDFDocument>;

function labelValue(doc: Doc, label: string, value: string, x: number, y: number, width: number): void {
  doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(label.toUpperCase(), x, y, { width });
  doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text(value || '—', x, y + 12, { width });
}

/** One `Name .......... $1,234.00` row. Returns the new cursor y. */
function lineRow(doc: Doc, line: PayslipLine, y: number, symbol: string, negative: boolean): number {
  doc.font('Helvetica').fontSize(10).fillColor(INK)
    .text(line.name, PAGE_MARGIN, y, { width: CONTENT_WIDTH - 130 });
  doc.font('Helvetica').fontSize(10).fillColor(negative ? NEGATIVE : INK)
    .text(`${negative ? '−' : ''}${fmtMoney(line.amount, symbol)}`, PAGE_MARGIN + CONTENT_WIDTH - 130, y, {
      width: 130,
      align: 'right',
    });
  return y + 16;
}

function sectionHeading(doc: Doc, title: string, y: number): number {
  doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED).text(title.toUpperCase(), PAGE_MARGIN, y);
  const ruleY = y + 13;
  doc.moveTo(PAGE_MARGIN, ruleY).lineTo(PAGE_MARGIN + CONTENT_WIDTH, ruleY).lineWidth(0.5).strokeColor(RULE).stroke();
  return ruleY + 8;
}

function totalRow(doc: Doc, label: string, amount: number, y: number, symbol: string, emphasis: boolean): number {
  doc.font('Helvetica-Bold').fontSize(emphasis ? 12 : 10).fillColor(INK)
    .text(label, PAGE_MARGIN, y, { width: CONTENT_WIDTH - 130 });
  doc.font('Helvetica-Bold').fontSize(emphasis ? 12 : 10).fillColor(INK)
    .text(fmtMoney(amount, symbol), PAGE_MARGIN + CONTENT_WIDTH - 130, y, { width: 130, align: 'right' });
  return y + (emphasis ? 20 : 16);
}

/**
 * Render `slip` as a PDF and pipe it to `res`. The caller is responsible for
 * authorization (module gate + row scope) before invoking this.
 */
export function streamPayslipPdf(slip: PayslipData, res: Response, companyName: string): void {
  const symbol = slip.currencySymbol ?? '$';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${payslipFilename(slip)}"`);

  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN });
  doc.pipe(res);

  // ── Header ───────────────────────────────────────────────────────
  doc.font('Helvetica-Bold').fontSize(16).fillColor(INK).text(companyName, PAGE_MARGIN, PAGE_MARGIN);
  doc.font('Helvetica').fontSize(10).fillColor(MUTED).text('Payslip', PAGE_MARGIN, PAGE_MARGIN + 20);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(INK)
    .text(slip.period, PAGE_MARGIN, PAGE_MARGIN, { width: CONTENT_WIDTH, align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(MUTED)
    .text(`Run date ${fmtDate(slip.runDate)}`, PAGE_MARGIN, PAGE_MARGIN + 18, { width: CONTENT_WIDTH, align: 'right' });

  // A slip for a run that has not been paid yet is a preview, not a record of
  // payment — say so on the document rather than letting it read as final.
  if (slip.runStatus !== 'paid') {
    doc.font('Helvetica-Bold').fontSize(8).fillColor(NEGATIVE)
      .text(`${slip.runStatus.toUpperCase()} — NOT YET PAID`, PAGE_MARGIN, PAGE_MARGIN + 32, {
        width: CONTENT_WIDTH,
        align: 'right',
      });
  }

  let y = PAGE_MARGIN + 56;
  doc.moveTo(PAGE_MARGIN, y).lineTo(PAGE_MARGIN + CONTENT_WIDTH, y).lineWidth(1).strokeColor(RULE).stroke();
  y += 16;

  // ── Employee block ───────────────────────────────────────────────
  const col = CONTENT_WIDTH / 3;
  labelValue(doc, 'Employee', slip.employeeName, PAGE_MARGIN, y, col - 10);
  labelValue(doc, 'Department', slip.department ?? '—', PAGE_MARGIN + col, y, col - 10);
  labelValue(doc, 'Job title', slip.jobTitle ?? '—', PAGE_MARGIN + col * 2, y, col - 10);
  y += 38;
  labelValue(doc, 'Email', slip.employeeEmail, PAGE_MARGIN, y, col - 10);
  labelValue(doc, 'Currency', slip.currencyCode ?? '—', PAGE_MARGIN + col, y, col - 10);
  labelValue(doc, 'Bank account', slip.bankAccount ?? '—', PAGE_MARGIN + col * 2, y, col - 10);
  y += 46;

  // ── Earnings ─────────────────────────────────────────────────────
  y = sectionHeading(doc, 'Earnings', y);
  if (slip.earnings.length === 0) {
    doc.font('Helvetica-Oblique').fontSize(10).fillColor(MUTED).text('Base pay (no breakdown configured)', PAGE_MARGIN, y);
    y += 16;
  } else {
    for (const line of slip.earnings) y = lineRow(doc, line, y, symbol, false);
  }
  y += 4;
  y = totalRow(doc, 'Gross pay', slip.grossPay, y, symbol, false);
  y += 14;

  // ── Deductions ───────────────────────────────────────────────────
  y = sectionHeading(doc, 'Deductions', y);
  if (slip.deductions.length === 0) {
    doc.font('Helvetica-Oblique').fontSize(10).fillColor(MUTED).text('None', PAGE_MARGIN, y);
    y += 16;
  } else {
    for (const line of slip.deductions) y = lineRow(doc, line, y, symbol, true);
  }
  y += 4;
  y = totalRow(doc, 'Total deductions', slip.deductionsTotal, y, symbol, false);
  y += 14;

  // ── Net pay ──────────────────────────────────────────────────────
  doc.rect(PAGE_MARGIN, y - 4, CONTENT_WIDTH, 30).fillColor('#f3f4f6').fill();
  totalRow(doc, 'Net pay', slip.netPay, y + 3, symbol, true);
  y += 40;

  // ── Employer contributions ───────────────────────────────────────
  // Printed last and outside the net-pay math on purpose: these are a cost to
  // the company, not money withheld from the employee.
  if (slip.employerContributions.length > 0) {
    y = sectionHeading(doc, 'Employer contributions (not deducted from your pay)', y);
    for (const line of slip.employerContributions) y = lineRow(doc, line, y, symbol, false);
  }

  doc.font('Helvetica').fontSize(8).fillColor(MUTED)
    .text(
      'This is a computer-generated payslip and does not require a signature.',
      PAGE_MARGIN,
      doc.page.height - PAGE_MARGIN - 10,
      { width: CONTENT_WIDTH, align: 'center' },
    );

  doc.end();
}
