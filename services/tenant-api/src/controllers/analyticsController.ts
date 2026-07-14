import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { analyticsService, type AnalyticsFilters, type AnalyticsSummary } from '../services/analyticsService';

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
  lines.push(csvRow(['kpi', `Payroll Cost (${d.compensation.currencyCode})`, d.kpis.payrollCost.value, d.kpis.payrollCost.changePct ?? '']));
  lines.push('');
  lines.push(
    csvRow(['department', 'Department', 'Headcount', 'Growth %', 'Attrition %', 'Avg Tenure (y)', 'Open Roles', 'Avg Compensation', 'Payroll Cost (period)']),
  );
  for (const row of d.departments) {
    lines.push(
      csvRow(['department', row.name, row.headcount, row.growthPct, row.attritionPct, row.avgTenureYears, row.openRoles, row.avgCompensation, row.payrollCostPeriod]),
    );
  }
  return lines.join('\r\n');
}

export class AnalyticsController {
  // GET /api/analytics/summary
  summary = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await analyticsService.getSummary(req.user!.workspaceId!, filtersFromQuery(req), getDb(req));
      res.json(result);
    } catch (error) {
      logApiError(req, 'analytics.summary', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load analytics')));
    }
  };

  // GET /api/analytics/export — CSV of the current summary (KPIs + department table)
  exportReport = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await analyticsService.getSummary(req.user!.workspaceId!, filtersFromQuery(req), getDb(req));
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
