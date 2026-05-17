import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { AnalyticsService } from './analyticsService';
import { publicServerErrorMessage } from '../utils/publicError';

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

// ── PDF helpers ────────────────────────────────────────────────────────────────

function sendPdf(res: Response, filename: string, buildFn: (doc: InstanceType<typeof PDFDocument>) => void): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  doc.pipe(res);
  buildFn(doc);
  doc.end();
}

function pdfTable(doc: InstanceType<typeof PDFDocument>, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const colWidth = (doc.page.width - 100) / headers.length;
  const startX = 50;
  let y = doc.y;

  // Header row
  doc.font('Helvetica-Bold').fontSize(9);
  headers.forEach((h, i) => {
    doc.text(h, startX + i * colWidth, y, { width: colWidth, lineBreak: false });
  });
  y += 20;
  doc.moveTo(startX, y - 4).lineTo(doc.page.width - 50, y - 4).stroke();

  // Data rows
  doc.font('Helvetica').fontSize(8);
  for (const row of rows) {
    if (y > doc.page.height - 80) {
      doc.addPage();
      y = 50;
    }
    row.forEach((cell, i) => {
      doc.text(cell == null ? '' : String(cell), startX + i * colWidth, y, { width: colWidth, lineBreak: false });
    });
    y += 16;
  }
  doc.y = y;
}

// ── Export functions ───────────────────────────────────────────────────────────

export async function exportEmployees(format: 'csv' | 'pdf', res: Response, db: PrismaClient): Promise<void> {
  const users = await db.user.findMany({
    where: { isActive: true },
    select: {
      id: true, firstName: true, lastName: true, email: true,
      role: true, phone: true, hireDate: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  });

  const headers = ['ID', 'First Name', 'Last Name', 'Email', 'Role', 'Department', 'Position', 'Phone', 'Hire Date'];
  const rows = users.map((u) => [
    u.id, u.firstName, u.lastName, u.email, u.role,
    u.department?.name ?? '', u.position?.title ?? '', u.phone ?? '',
    u.hireDate ? new Date(u.hireDate).toLocaleDateString() : '',
  ]);

  if (format === 'csv') {
    sendCsv(res, 'employees.csv', headers, rows);
  } else {
    sendPdf(res, 'employees.pdf', (doc) => {
      doc.font('Helvetica-Bold').fontSize(16).text('Employee List', { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
      doc.moveDown();
      pdfTable(doc, headers, rows);
    });
  }
}

export async function exportPayroll(
  format: 'csv' | 'pdf',
  res: Response,
  db: PrismaClient,
  filters: { month?: number; year?: number; userId?: string },
): Promise<void> {
  const where: Record<string, unknown> = {};
  if (filters.month) where.month = filters.month;
  if (filters.year) where.year = filters.year;
  if (filters.userId) where.userId = filters.userId;

  const payrolls = await (db as any).payroll.findMany({
    where,
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
  });

  const headers = ['Employee', 'Email', 'Month', 'Year', 'Base Salary', 'Allowances', 'Deductions', 'Net Salary', 'Status'];
  const rows = payrolls.map((p: any) => [
    `${p.user.firstName} ${p.user.lastName}`,
    p.user.email,
    p.month, p.year,
    Number(p.baseSalary).toFixed(2),
    Number(p.allowances).toFixed(2),
    Number(p.deductions).toFixed(2),
    Number(p.netSalary).toFixed(2),
    p.status,
  ]);

  const monthName = filters.month ? new Date(filters.year ?? 2024, (filters.month) - 1).toLocaleString('default', { month: 'long' }) : 'All';
  const label = `${monthName}${filters.year ? ` ${filters.year}` : ''}`;

  if (format === 'csv') {
    sendCsv(res, `payroll-${label}.csv`, headers, rows);
  } else {
    sendPdf(res, `payroll-${label}.pdf`, (doc) => {
      doc.font('Helvetica-Bold').fontSize(16).text(`Payroll Report — ${label}`, { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'right' });
      doc.moveDown();
      pdfTable(doc, headers, rows);
    });
  }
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
