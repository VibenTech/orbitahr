import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { reportViewer } from '../utils/reportScope';
import { analyticsService, type AnalyticsFilters, type AnalyticsSummary, type CurrencyAmount } from '../services/analyticsService';

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function csvRow(values: (string | number | null | undefined)[]): string {
  return values.map(csvCell).join(',');
}

function filtersFromQuery(req: Request): AnalyticsFilters {
  return {
    months: req.query.months ? parseInt(req.query.months as string, 10) : undefined,
    departmentId: (req.query.departmentId as string | undefined) || undefined,
    employmentType: (req.query.employmentType as string | undefined) || undefined,
  };
}

/** Flatten the summary into a readable CSV: KPIs, then the department table. */
function summaryToCsv(d: AnalyticsSummary): string {
  const lines: string[] = [];
  lines.push('﻿' + csvRow(['section', 'metric', 'value', 'change_pct']));
  lines.push(csvRow(['kpi', 'Headcount', d.kpis.headcount.value, d.kpis.headcount.changePct ?? '']));
  lines.push(csvRow(['kpi', 'Attrition Rate (%)', d.kpis.attritionRate.value, d.kpis.attritionRate.changePct ?? '']));
  lines.push(csvRow(['kpi', 'Avg Tenure (years)', d.kpis.avgTenureYears.value, d.kpis.avgTenureYears.changePct ?? '']));
  lines.push(csvRow(['kpi', `Payroll Cost (${d.kpis.payrollCost.currencyCode})`, d.kpis.payrollCost.value, d.kpis.payrollCost.changePct ?? '']));
  lines.push('');
  // One column per currency, so every cell stays a plain number.
  const codesOf = (pick: (r: AnalyticsSummary['departments'][number]) => CurrencyAmount[]): string[] => {
    const codes = [...new Set(d.departments.flatMap((r) => pick(r).map((a) => a.currencyCode)))];
    return codes.length > 0 ? codes : [d.compensation.currencyCode];
  };
  const amountIn = (amounts: CurrencyAmount[], code: string) => amounts.find((a) => a.currencyCode === code)?.amount;
  const payCodes = codesOf((r) => r.avgCompensation);
  const costCodes = codesOf((r) => r.payrollCostPeriod);
  lines.push(
    csvRow(['department', 'Department', 'Headcount', 'Growth %', 'Attrition %', 'Avg Tenure (y)', 'Open Roles', ...payCodes.map((c) => `Avg Compensation (${c})`), ...costCodes.map((c) => `Payroll Cost (period, ${c})`)]),
  );
  for (const row of d.departments) {
    lines.push(
      csvRow(['department', row.name, row.headcount, row.growthPct, row.attritionPct, row.avgTenureYears, row.openRoles, ...payCodes.map((c) => amountIn(row.avgCompensation, c)), ...costCodes.map((c) => amountIn(row.payrollCostPeriod, c))]),
    );
  }
  return lines.join('\r\n');
}

export class AnalyticsController {
  // GET /api/analytics/summary
  summary = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await analyticsService.getSummary(await reportViewer(req, 'analytics', 'view'), req.user!.workspaceId!, filtersFromQuery(req), getDb(req));
      res.json(result);
    } catch (error) {
      logApiError(req, 'analytics.summary', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load analytics')));
    }
  };

  // GET /api/analytics/export — CSV of the current summary (KPIs + department table)
  exportReport = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await analyticsService.getSummary(await reportViewer(req, 'analytics', 'export'), req.user!.workspaceId!, filtersFromQuery(req), getDb(req));
      if (!result.success || !result.data) {
        res.status(400).json(errorResponse(result.message));
        return;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="analytics-${stamp}.csv"`);
      res.send(summaryToCsv(result.data));
    } catch (error) {
      logApiError(req, 'analytics.export', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to export analytics')));
    }
  };
}

export const analyticsController = new AnalyticsController();
