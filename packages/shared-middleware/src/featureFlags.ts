import type { Request, Response, NextFunction } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';

/**
 * Gate a route behind a feature flag.
 * Checks req.tenant.features for the given feature name.
 * Returns 403 if not enabled.
 */
export function requireFeature(featureName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      res.status(500).json({ error: 'Tenant context missing' });
      return;
    }

    if (!req.tenant.features.includes(featureName)) {
      res.status(403).json({
        success: false,
        code: 'FEATURE_NOT_IN_PLAN',
        message: "This module isn't included in your company's plan. Please contact your administrator.",
        feature: featureName,
      });
      return;
    }

    next();
  };
}

/**
 * Check that the tenant is active and trial has not expired.
 * Returns 402 if trial expired, 403 if suspended. Only the FREE plan is a trial:
 * a leftover end date must not lock out a company that has since upgraded.
 */
export function requireActiveTenant(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.tenant) {
    res.status(500).json({ error: 'Tenant context missing' });
    return;
  }

  if (!req.tenant.isActive) {
    res.status(403).json({ success: false, code: 'TENANT_SUSPENDED', message: 'Your workspace has been suspended. Please contact your administrator to reactivate it.' });
    return;
  }

  const { plan } = req.tenant;
  if ((!plan || plan === 'FREE') && req.tenant.trialEndsAt && new Date() > new Date(req.tenant.trialEndsAt)) {
    res.status(402).json({
      success: false,
      code: 'TRIAL_EXPIRED',
      message: 'Your trial period has expired. Please contact your administrator to activate your subscription.',
    });
    return;
  }

  next();
}

/**
 * People counted against the company's user limit: every current employee, with or
 * without a login, plus logins that have no employee record. Someone employed in
 * two workspaces with one login counts once. Archiving a person, or offboarding
 * them, frees their place.
 */
export async function seatsInUse(db: Pick<PrismaClient, 'user' | 'employee'>): Promise<number> {
  const current = { deletedAt: null, status: { not: 'TERMINATED' as const } };
  const [withoutLogin, logins] = await Promise.all([
    db.employee.count({ where: { ...current, userId: null } }),
    db.user.count({
      where: {
        deletedAt: null,
        OR: [
          { employees: { some: current } },
          // Can still sign in: no employee record, or marked as left without being offboarded.
          { status: 'ACTIVE', OR: [{ employees: { none: {} } }, { employees: { some: { deletedAt: null } } }] },
        ],
      },
    }),
  ]);
  return withoutLogin + logins;
}
