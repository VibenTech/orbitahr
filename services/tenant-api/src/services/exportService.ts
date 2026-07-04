import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import { AnalyticsService } from './analyticsService';
import { publicServerErrorMessage } from '../utils/publicError';

/** Fetch size for streamed exports — keeps memory bounded for large tenants. */
const EXPORT_BATCH_SIZE = 1000;

type PDFDoc = InstanceType<typeof PDFDocument>;

// ── CSV helpers ────────────────────────────────────────────────────────────────

function csvRow(values: (string | number | null | undefined)[]): string {
  return values
    .map((v) => {
      const s = v == null ? '' : String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    })
    .join(',');
}

function sendCsv(res: Response, filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.write('﻿'); // UTF-8 BOM for Excel
  res.write(csvRow(headers) + '\n');
  for (const row of rows) {
    res.write(csvRow(row) + '\n');
  }
  res.end();
}

function beginStreamingCsv(res: Response, filename: string, headers: string[]): void {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.write('﻿');
  res.write(csvRow(headers) + '\n');
}

// ── PDF helpers ────────────────────────────────────────────────────────────────

function sendPdf(res: Response, filename: string, buildFn: (doc: PDFDoc) => void): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.pipe(res);
  buildFn(doc);
  doc.end();
}

interface PdfGridLayout {
  colWidth: number;
  startX: number;
  numCols: number;
}

/** Draw table header row; advances `doc.y`. */
function pdfDrawTableHeader(doc: PDFDoc, headers: string[]): PdfGridLayout & { startY: number } {
  const colWidth = (doc.page.width - 100) / headers.length;
  const startX = 50;
  let y = doc.y;

  doc.font('Helvetica-Bold').fontSize(9);
  headers.forEach((h, i) => {
    doc.text(h, startX + i * colWidth, y, { width: colWidth, lineBreak: false });
  });
  y += 20;
  doc.moveTo(startX, y - 4).lineTo(doc.page.width - 50, y - 4).stroke();

  doc.y = y;
  return { colWidth, startX, numCols: headers.length, startY: y };
}

/** Append data rows without re-drawing headers; mutates layout via `cursorY`. */
function pdfAppendGridRows(
  doc: PDFDoc,
  grid: PdfGridLayout,
  rows: (string | number | null | undefined)[][],
  cursorY: { y: number },
): void {
  const { colWidth, startX, numCols } = grid;
  let y = cursorY.y;
  doc.font('Helvetica').fontSize(8);
  for (const row of rows) {
    if (y > doc.page.height - 80) {
      doc.addPage();
      y = 50;
    }
    row.slice(0, numCols).forEach((cell, i) => {
      doc.text(cell == null ? '' : String(cell), startX + i * colWidth, y, {
        width: colWidth,
        lineBreak: false,
      });
    });
    y += 16;
  }
  cursorY.y = y;
  doc.y = y;
}

function pdfTable(doc: PDFDoc, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const grid = pdfDrawTableHeader(doc, headers);
  const cursorY = { y: grid.startY };
  pdfAppendGridRows(doc, grid, rows, cursorY);
}

// ── Row mappers ─────────────────────────────────────────────────────────────────

function employeeCsvRow(u: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  phone: string | null;
  hireDate: Date | null;
  department: { name: string } | null;
  position: { title: string } | null;
}): (string | number | null)[] {
  return [
    u.id,
    u.firstName,
    u.lastName,
    u.email,
    u.role,
    u.department?.name ?? '',
    u.position?.title ?? '',
    u.phone ?? '',
    u.hireDate ? new Date(u.hireDate).toLocaleDateString() : '',
  ];
}

function payrollCsvRow(p: {
  user: { firstName: string; lastName: string; email: string };
  month: number;
  year: number;
  baseSalary: unknown;
  allowances: unknown;
  deductions: unknown;
  netSalary: unknown;
  status: string;
}): string[] {
  return [
    `${p.user.firstName} ${p.user.lastName}`,
    p.user.email,
    String(p.month),
    String(p.year),
    Number(p.baseSalary).toFixed(2),
    Number(p.allowances).toFixed(2),
    Number(p.deductions).toFixed(2),
    Number(p.netSalary).toFixed(2),
    p.status,
  ];
}

// ── Export functions ───────────────────────────────────────────────────────────

export async function exportEmployees(format: 'csv' | 'pdf', res: Response, db: PrismaClient): Promise<void> {
  const headers = ['ID', 'First Name', 'Last Name', 'Email', 'Role', 'Department', 'Position', 'Phone', 'Hire Date'];
  const userSelect = {
    id: true,
    firstName: true,
    lastName: true,
    email: true,
    roleRef: { select: { name: true } },
    phone: true,
    hireDate: true,
    department: { select: { name: true } },
    position: { select: { title: true } },
  } as const;

  if (format === 'csv') {
    beginStreamingCsv(res, 'employees.csv', headers);
    let cursor: string | undefined;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const batch = await db.user.findMany({
        where: { isActive: true },
        select: userSelect,
        orderBy: [{ id: 'asc' }],
        take: EXPORT_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (batch.length === 0) break;
      for (const u of batch) {
        res.write(csvRow(employeeCsvRow({ ...u, role: u.roleRef?.name || '' })) + '\n');
      }
      cursor = batch[batch.length - 1]?.id;
    }
    res.end();
    return;
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="employees.pdf"');
  const pdfDocEmp = new PDFDocument({ margin: 50, size: 'A4' });
  pdfDocEmp.pipe(res);
  pdfDocEmp.font('Helvetica-Bold').fontSize(16).text('Employee List', { align: 'center' });
  pdfDocEmp.moveDown();
  pdfDocEmp.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
  pdfDocEmp.moveDown();

  let gridEmp: (PdfGridLayout & { startY: number }) | null = null;
  const cursorYEmp = { y: pdfDocEmp.y };

  const flushEmployeePdfBatch = (rows: (string | number | null | undefined)[][]) => {
    if (!gridEmp) {
      const g = pdfDrawTableHeader(pdfDocEmp, headers);
      gridEmp = g;
      cursorYEmp.y = g.startY;
    }
    pdfAppendGridRows(pdfDocEmp, gridEmp, rows, cursorYEmp);
  };

  let idCursorPdf: string | undefined;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const batch = await db.user.findMany({
      where: { isActive: true },
      select: userSelect,
      orderBy: [{ id: 'asc' }],
      take: EXPORT_BATCH_SIZE,
      ...(idCursorPdf ? { cursor: { id: idCursorPdf }, skip: 1 } : {}),
    });
    if (batch.length === 0) break;
    flushEmployeePdfBatch(batch.map((u) => employeeCsvRow({ ...u, role: u.roleRef?.name || '' })));
    idCursorPdf = batch[batch.length - 1]?.id;
  }
  pdfDocEmp.end();
}

export async function exportPayroll(
  format: 'csv' | 'pdf',
  res: Response,
  db: PrismaClient,
  filters: { month?: number; year?: number; userId?: string },
): Promise<void> {
  const where: Prisma.PayrollWhereInput = {};
  if (filters.month !== undefined && filters.month !== null) where.month = filters.month;
  if (filters.year !== undefined && filters.year !== null) where.year = filters.year;
  if (filters.userId) where.userId = filters.userId;

  const headers = ['Employee', 'Email', 'Month', 'Year', 'Base Salary', 'Allowances', 'Deductions', 'Net Salary', 'Status'];

  const monthName = filters.month ? new Date(filters.year ?? 2024, filters.month - 1).toLocaleString('default', { month: 'long' }) : 'All';
  const label = `${monthName}${filters.year ? ` ${filters.year}` : ''}`;

  if (format === 'csv') {
    beginStreamingCsv(res, `payroll-${label}.csv`, headers);
    let cursor: string | undefined;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const batch = await db.payroll.findMany({
        where,
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: [{ id: 'asc' }],
        take: EXPORT_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (batch.length === 0) break;
      for (const p of batch) {
        res.write(csvRow(payrollCsvRow(p)) + '\n');
      }
      cursor = batch[batch.length - 1]?.id;
    }
    res.end();
    return;
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="payroll-${label}.pdf"`);
  const pdfPay = new PDFDocument({ margin: 50, size: 'A4' });
  pdfPay.pipe(res);
  pdfPay.font('Helvetica-Bold').fontSize(16).text(`Payroll Report — ${label}`, { align: 'center' });
  pdfPay.moveDown();
  pdfPay.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
  pdfPay.moveDown();

  let gridPay: (PdfGridLayout & { startY: number }) | null = null;
  const cursorYPay = { y: pdfPay.y };

  const flushPayrollPdfBatch = (rows: string[][]) => {
    if (!gridPay) {
      const g = pdfDrawTableHeader(pdfPay, headers);
      gridPay = g;
      cursorYPay.y = g.startY;
    }
    pdfAppendGridRows(pdfPay, gridPay, rows, cursorYPay);
  };

  let idCursorPay: string | undefined;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const batch = await db.payroll.findMany({
      where,
      include: { user: { select: { firstName: true, lastName: true, email: true } } },
      orderBy: [{ id: 'asc' }],
      take: EXPORT_BATCH_SIZE,
      ...(idCursorPay ? { cursor: { id: idCursorPay }, skip: 1 } : {}),
    });
    if (batch.length === 0) break;
    flushPayrollPdfBatch(batch.map((p) => payrollCsvRow(p)));
    idCursorPay = batch[batch.length - 1]?.id;
  }
  pdfPay.end();
}

export async function exportAttendance(
  format: 'csv' | 'pdf',
  res: Response,
  db: PrismaClient,
  filters: { startDate?: string; endDate?: string; userId?: string },
): Promise<void> {
  const where: Record<string, unknown> = {};
  if (filters.userId) where.userId = filters.userId;
  if (filters.startDate || filters.endDate) {
    where.date = {
      ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: new Date(filters.endDate) } : {}),
    };
  }

  const records = await db.attendance.findMany({
    where: where as any,
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: [{ date: 'desc' }],
    take: 5000,
  });

  const headers = ['Employee', 'Email', 'Date', 'Check In', 'Check Out', 'Status', 'Total Hours', 'Overtime Hours'];
  const rows = records.map((a: any) => [
    `${a.user.firstName} ${a.user.lastName}`,
    a.user.email,
    new Date(a.date).toLocaleDateString(),
    a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : '',
    a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : '',
    a.status,
    a.totalHours ?? '',
    a.overtimeHours ?? '',
  ]);

  if (format === 'csv') {
    sendCsv(res, 'attendance.csv', headers, rows);
  } else {
    sendPdf(res, 'attendance.pdf', (doc) => {
      doc.font('Helvetica-Bold').fontSize(16).text('Attendance Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
      doc.moveDown();
      pdfTable(doc, headers, rows);
    });
  }
}

export async function exportLeave(
  format: 'csv' | 'pdf',
  res: Response,
  db: PrismaClient,
  filters: { startDate?: string; endDate?: string; userId?: string; status?: string },
): Promise<void> {
  const where: Record<string, unknown> = {};
  if (filters.userId) where.userId = filters.userId;
  if (filters.status) where.status = filters.status;
  if (filters.startDate || filters.endDate) {
    where.startDate = {
      ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: new Date(filters.endDate) } : {}),
    };
  }

  const requests = await db.leaveRequest.findMany({
    where: where as any,
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      leaveType: { select: { name: true } },
    },
    orderBy: [{ startDate: 'desc' }],
    take: 5000,
  });

  const headers = ['Employee', 'Email', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'];
  const rows = requests.map((r: any) => [
    `${r.user.firstName} ${r.user.lastName}`,
    r.user.email,
    r.leaveType.name,
    new Date(r.startDate).toLocaleDateString(),
    new Date(r.endDate).toLocaleDateString(),
    r.daysRequested,
    r.status,
    r.reason,
  ]);

  if (format === 'csv') {
    sendCsv(res, 'leave-requests.csv', headers, rows);
  } else {
    sendPdf(res, 'leave-requests.pdf', (doc) => {
      doc.font('Helvetica-Bold').fontSize(16).text('Leave Requests Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
      doc.moveDown();
      pdfTable(doc, headers, rows);
    });
  }
}

export async function exportAnalyticsReport(
  format: 'csv' | 'pdf',
  res: Response,
  db: PrismaClient,
): Promise<void> {
  const result = await new AnalyticsService().getDashboard(db);
  if (!result.success || !result.data) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(new Error((result as { message?: string }).message ?? ''), 'Failed to load analytics'),
    });
    return;
  }
  const d = result.data;

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="analytics-summary.csv"');
    res.write('\uFEFF');
    res.write('section,key,value\n');
    for (const row of d.attendanceHeatmap) {
      res.write(`attendance_day,${row.date},"present=${row.present};absent=${row.absent};late=${row.late}"\n`);
    }
    for (const row of d.headcountTrend) {
      res.write(`headcount,${row.month},${row.activeUsers}\n`);
    }
    res.write(`leave_util,approved_days,${d.leaveUtilization.totalApprovedDays}\n`);
    res.write(`leave_util,allocated_days,${d.leaveUtilization.totalAllocatedDays}\n`);
    res.write(`leave_util,rate_pct,${d.leaveUtilization.utilizationRate ?? ''}\n`);
    for (const row of d.payrollCostByDepartment) {
      res.write(`payroll_dept,"${row.departmentName}",${row.totalNet}\n`);
    }
    res.write(
      `projects,completion,${d.projectCompletionRate.total}|${d.projectCompletionRate.completed}|${d.projectCompletionRate.rate ?? ''}\n`,
    );
    res.end();
    return;
  }

  sendPdf(res, 'analytics-summary.pdf', (doc) => {
    doc.font('Helvetica-Bold').fontSize(16).text('HR Analytics Summary', { align: 'center' });
    doc.moveDown();
    doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
    doc.moveDown();
    doc.font('Helvetica-Bold').text('Leave utilization');
    doc.font('Helvetica');
    doc.text(`Year: ${d.leaveUtilization.year}`);
    doc.text(`Approved days: ${d.leaveUtilization.totalApprovedDays}`);
    doc.text(`Allocated days (balances): ${d.leaveUtilization.totalAllocatedDays}`);
    doc.text(`Utilization rate: ${d.leaveUtilization.utilizationRate ?? 'n/a'}%`);
    doc.moveDown();
    doc.font('Helvetica-Bold').text('Payroll cost by department');
    doc.font('Helvetica');
    for (const row of d.payrollCostByDepartment) {
      doc.text(`${row.departmentName}: ${row.totalNet} (${row.employeeCount} records)`);
    }
    doc.moveDown();
    doc.font('Helvetica-Bold').text('Projects');
    doc.font('Helvetica');
    doc.text(`Completed: ${d.projectCompletionRate.completed} / ${d.projectCompletionRate.total}`);
    doc.text(`Rate: ${d.projectCompletionRate.rate ?? 'n/a'}%`);
    doc.moveDown();
    doc.font('Helvetica-Bold').text('Attendance (last 20 days in range)');
    doc.font('Helvetica');
    const tail = d.attendanceHeatmap.slice(-20);
    pdfTable(doc, ['Date', 'Present', 'Absent', 'Late'], tail.map((r) => [r.date, r.present, r.absent, r.late]));
  });
}
