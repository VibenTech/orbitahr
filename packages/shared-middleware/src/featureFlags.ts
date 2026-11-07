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
    res.status(403).json({ success: false, code: 'TENANT_SUSPENDED', message: 'Your workspace has been suspended. Please contact your administrator to reactivate it.' });
    return;
  }

  if (req.tenant.trialEndsAt && new Date() > new Date(req.tenant.trialEndsAt)) {
    res.status(402).json({
      success: false,
      code: 'TRIAL_EXPIRED',
      message: 'Your trial period has expired. Please contact your administrator to activate your subscription.',
    });
    return;
  }

  next();
}

export async function activeUserSeatUsage(db: PrismaClient): Promise<number> {
  return db.user.count({ where: { status: 'ACTIVE', deletedAt: null } });
}

export async function tenantIsAtSeatCapacity(db: PrismaClient, maxUsers: number): Promise<boolean> {
  const n = await activeUserSeatUsage(db);
  return n >= maxUsers;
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

    const current = await activeUserSeatUsage(db);
    if (current >= req.tenant.maxUsers) {
      res.status(403).json({
        error: 'User limit reached',
        current,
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

