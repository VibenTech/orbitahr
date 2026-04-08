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
        error: 'Feature not available',
        feature: featureName,
        upgrade: 'Contact admin to enable this feature',
      });
      return;
    }

    next();
  };
}

/**
 * Check that the tenant is active and trial has not expired.
 * Returns 402 if trial expired, 403 if suspended.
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
    res.status(403).json({ error: 'This workspace has been suspended' });
    return;
  }

  if (req.tenant.trialEndsAt && new Date() > new Date(req.tenant.trialEndsAt)) {
    res.status(402).json({
      error: 'Trial period has expired',
      message: 'Please contact your administrator to activate your subscription',
    });
    return;
  }

  next();
}

/**
 * Check that adding a new user won't exceed the tenant plan's user limit.
 * Counts active users in the tenant DB via req.db.
 * Returns 403 if at limit.
 */
export async function checkUserLimit(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.tenant || !req.db) {
    res.status(500).json({ error: 'Tenant context or DB not resolved' });
    return;
  }

  try {
    const db = req.db as PrismaClient;
    const activeUserCount = await db.user.count({
      where: { isActive: true },
    });

    if (activeUserCount >= req.tenant.maxUsers) {
      res.status(403).json({
        error: 'User limit reached',
        current: activeUserCount,
        limit: req.tenant.maxUsers,
        message: 'Upgrade your plan to add more users',
      });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
