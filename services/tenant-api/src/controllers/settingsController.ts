import type { Request, Response } from 'express';
import { masterPrisma } from '../lib/masterPrisma';
import { invalidateTenantCache } from '@orbitahr/shared-middleware';
import { workspaceService } from '../services/workspaceService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { sendControllerError } from '../utils/httpError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';
import { EMAIL_NOTIFICATION_GROUPS, getEmailNotificationPreferences, saveEmailNotificationPreferences } from '../services/emailPreferences';
import { getEmailDeliverySettings, saveEmailDeliverySettings, testCustomSmtpConnection } from '../services/emailDeliverySettings';

/* Field-level read policy for the settings module. The catalog models settings
   as section/key/value, where "value" is sensitive — so restricting it strips
   every value-bearing key from the config object while keeping identity keys.
   filterFields accepts a single object (not just arrays). */
const SETTINGS_READ_MAP: Record<string, readonly string[]> = {
  value: [
    // general settings values
    'description', 'timezone', 'isDefault', 'counts',
    // organization settings values
    'logoUrl', 'locale', 'dateFormat', 'firstDayOfWeek', 'legalName', 'ein',
    'industry', 'companySize', 'fiscalYearStart', 'holidayCalendar',
    'workingDays', 'standardHours', 'probationMonths',
  ],
};
const SETTINGS_READ_ALWAYS_KEEP = ['id', 'slug', 'name'] as const;

/* ────────────────────────────────────────────────────────────────────
   Settings split:
   • /settings/general      → the ACTIVE WORKSPACE (Workspace row for
     req.user.workspaceId): name, description, timezone; slug and
     isDefault are read-only context.
   • /settings/organization → the TENANT (TenantConfig singleton, id=1):
     company identity (name, logo, locale/date preferences) plus the
     legal/fiscal fields. Company name/logo also sync to the master-DB
     Tenant row so platform surfaces stay consistent.
──────────────────────────────────────────────────────────────────── */

export class SettingsController {
  getGeneralSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const workspace = await workspaceService.getById(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'settings', 'view'), SETTINGS_READ_MAP);
      res.json(
        successResponse(
          filterFields(
            {
              id: workspace.id,
              name: workspace.name,
              slug: workspace.slug,
              description: workspace.description,
              timezone: workspace.timezone,
              isDefault: workspace.isDefault,
              counts: workspace.counts,
            },
            rule,
            SETTINGS_READ_ALWAYS_KEEP,
          ),
          'General settings retrieved successfully',
        ),
      );
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to load general settings');
    }
  };

  updateGeneralSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, timezone } = req.body;
      const updated = await workspaceService.update(
        req.user!.workspaceId!,
        { name, description, timezone },
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Workspace', updated.id, `Updated workspace ${updated.name} from Settings`)
        .catch(() => null);
      res.json(
        successResponse(
          {
            id: updated.id,
            name: updated.name,
            slug: updated.slug,
            description: updated.description,
            timezone: updated.timezone,
            isDefault: updated.isDefault,
          },
          'General settings updated successfully',
        ),
      );
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to update general settings');
    }
  };

  getOrganizationSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      let config = await db.tenantConfig.findUnique({ where: { id: 1 } });
      if (!config) {
        config = await db.tenantConfig.create({
          data: {
            id: 1,
            name: req.tenant?.name ?? 'OrbitaHR',
            slug: req.tenant?.slug ?? 'workspace',
          },
        });
      }
      const rule = expandFieldRule(getFieldRule(req, 'settings', 'view'), SETTINGS_READ_MAP);
      res.json(
        successResponse(
          filterFields(
            {
              name: config.name,
              slug: config.slug, // read-only: the tenant subdomain is platform infrastructure
              logoUrl: config.logoUrl,
              timezone: config.timezone,
              locale: config.locale,
              dateFormat: config.dateFormat,
              firstDayOfWeek: config.firstDayOfWeek,
              legalName: config.legalName,
              ein: config.ein,
              industry: config.industry,
              companySize: config.companySize,
              fiscalYearStart: config.fiscalYearStart,
              holidayCalendar: config.holidayCalendar,
              workingDays: config.workingDays,
              standardHours: config.standardHours,
              probationMonths: config.probationMonths,
            },
            rule,
            SETTINGS_READ_ALWAYS_KEEP,
          ),
          'Organization settings retrieved successfully',
        ),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateOrganizationSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const {
        name,
        logoUrl,
        timezone,
        locale,
        dateFormat,
        firstDayOfWeek,
        legalName,
        ein,
        industry,
        companySize,
        fiscalYearStart,
        holidayCalendar,
        workingDays,
        standardHours,
        probationMonths,
      } = req.body;

      const dataToUpdate: Record<string, any> = {};
      if (typeof name === 'string' && name.trim()) dataToUpdate.name = name.trim();
      if (logoUrl !== undefined) dataToUpdate.logoUrl = logoUrl ? String(logoUrl).trim() : null;
      if (typeof timezone === 'string' && timezone.trim()) dataToUpdate.timezone = timezone.trim();
      if (typeof locale === 'string' && locale.trim()) dataToUpdate.locale = locale.trim();
      if (typeof dateFormat === 'string' && dateFormat.trim()) dataToUpdate.dateFormat = dateFormat.trim();
      if (typeof firstDayOfWeek === 'string' && firstDayOfWeek.trim()) dataToUpdate.firstDayOfWeek = firstDayOfWeek.trim();
      if (legalName !== undefined) dataToUpdate.legalName = legalName ? String(legalName).trim() : null;
      if (ein !== undefined) dataToUpdate.ein = ein ? String(ein).trim() : null;
      if (industry !== undefined) dataToUpdate.industry = industry ? String(industry).trim() : null;
      if (companySize !== undefined) dataToUpdate.companySize = companySize ? String(companySize).trim() : null;
      if (typeof fiscalYearStart === 'string' && fiscalYearStart.trim()) dataToUpdate.fiscalYearStart = fiscalYearStart.trim();
      if (holidayCalendar !== undefined) dataToUpdate.holidayCalendar = holidayCalendar ? String(holidayCalendar).trim() : null;
      if (typeof workingDays === 'string') dataToUpdate.workingDays = workingDays.trim();
      if (typeof standardHours === 'number' && standardHours > 0) dataToUpdate.standardHours = standardHours;
      if (typeof probationMonths === 'number' && probationMonths >= 0) dataToUpdate.probationMonths = probationMonths;

      const updated = await db.tenantConfig.upsert({
        where: { id: 1 },
        update: dataToUpdate,
        create: {
          id: 1,
          name: dataToUpdate.name ?? req.tenant?.name ?? 'OrbitaHR',
          slug: req.tenant?.slug ?? 'workspace',
          ...dataToUpdate,
        },
      });

      // Sync company identity to the master-DB Tenant row (platform surfaces
      // read name/logo from there). Soft-fail in single-tenant/standalone mode.
      if (req.tenant?.slug && (dataToUpdate.name || logoUrl !== undefined)) {
        try {
          await masterPrisma.tenant.update({
            where: { slug: req.tenant.slug },
            data: {
              ...(dataToUpdate.name ? { name: dataToUpdate.name } : {}),
              ...(logoUrl !== undefined ? { logoUrl: dataToUpdate.logoUrl } : {}),
            },
          });
          await invalidateTenantCache(req.tenant.slug);
        } catch {
          // Soft fail master DB sync if single-tenant or standalone mode
        }
      }

      res.json(
        successResponse(
          {
            name: updated.name,
            slug: updated.slug,
            logoUrl: updated.logoUrl,
            timezone: updated.timezone,
            locale: updated.locale,
            dateFormat: updated.dateFormat,
            firstDayOfWeek: updated.firstDayOfWeek,
            legalName: updated.legalName,
            ein: updated.ein,
            industry: updated.industry,
            companySize: updated.companySize,
            fiscalYearStart: updated.fiscalYearStart,
            holidayCalendar: updated.holidayCalendar,
            workingDays: updated.workingDays,
            standardHours: updated.standardHours,
            probationMonths: updated.probationMonths,
          },
          'Organization settings updated successfully',
        ),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getEmailNotificationSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const preferences = await getEmailNotificationPreferences(db);
      res.json(successResponse({ groups: EMAIL_NOTIFICATION_GROUPS, preferences }, 'Email notification settings retrieved'));
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to retrieve email notification settings');
    }
  };

  updateEmailNotificationSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const preferences = await saveEmailNotificationPreferences(getDb(req), req.body?.preferences ?? {});
      res.json(successResponse({ preferences }, 'Email notification settings saved'));
    } catch (error) {
      if (error instanceof Error && error.message === 'Invalid email notification preferences') {
        res.status(400).json(errorResponse(error.message));
        return;
      }
      sendControllerError(req, res, error, 'Failed to save email notification settings');
    }
  };

  getEmailDeliverySettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const settings = await getEmailDeliverySettings(getDb(req));
      res.json(successResponse({ settings }, 'Email delivery settings retrieved'));
    } catch (error) {
      sendControllerError(req, res, error, 'Failed to retrieve email delivery settings');
    }
  };

  updateEmailDeliverySettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const settings = await saveEmailDeliverySettings(getDb(req), req.body?.settings ?? {});
      res.json(successResponse({ settings }, 'Email delivery settings saved'));
    } catch (error) {
      if (error instanceof Error && /^(Choose a valid|Enter a valid|Enter the SMTP password|Invalid .* value|Invalid secure connection)/.test(error.message)) {
        res.status(400).json(errorResponse(error.message));
        return;
      }
      sendControllerError(req, res, error, 'Failed to save email delivery settings');
    }
  };

  testEmailDeliverySettings = async (req: Request, res: Response): Promise<void> => {
    try {
      await testCustomSmtpConnection(getDb(req), String(req.body?.recipient ?? ''));
      res.json(successResponse({ sent: true }, 'SMTP connection verified and test email sent'));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'SMTP test failed';
      res.status(400).json(errorResponse(message));
    }
  };

}
