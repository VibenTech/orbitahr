import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { AuthService } from '../services/authService';
import { auditService } from '../services/auditService';
import { config } from '../config/server';
import type { LoginRequest } from '../types';
import { redis } from '../lib/redis';
import { getDb, getTenantSlug } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { emailService } from '../services/emailService';
import { logApiError } from '../lib/logger';
import { disallowedWriteFields, expandFieldRule, type FieldRule } from '../utils/fieldAccess';
import { loadModulePolicy } from '../utils/fieldPolicyLoader';

const authService = new AuthService();

const REFRESH_COOKIE = 'refreshToken';
if (!config.isProduction) {
  console.warn('[auth] Refresh cookie is NOT secure (HTTP allowed). This is only safe on localhost — never expose this to a shared network.');
}
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/api/auth',
};

function getSlug(req: Request): string {
  return req.tenant?.slug ?? '';
}

/* ── My Profile field policy ─────────────────────────────────────────
   The profile endpoints are self-service (own record only, no delete),
   but field visibility/editability still follows the caller's OWN
   employee-module field rules: if they hold an employee:edit grant its
   field rule governs writes, otherwise their employee:view rule does.
   Personal fields outside the employee field catalog (display name,
   avatar, bio, social links) are always self-editable. */

const OPEN_RULE: FieldRule = { mode: 'all', list: [] };

// Body keys not governed by the employee field catalog — always self-editable.
const PROFILE_ALWAYS_ALLOW = ['name', 'avatarUrl', 'bio', 'linkedinUrl', 'githubUrl', 'websiteUrl'] as const;

/** Field rule that governs the caller's own profile for a direction. */
function ownProfileFieldRule(req: Request, preferred: 'edit' | 'view'): FieldRule {
  if (req.user?.isSuperAdmin) return OPEN_RULE;
  const perms = req.user?.detailedPermissions ?? [];
  const row =
    (preferred === 'edit' ? perms.find((p) => p.module === 'employee' && p.action === 'edit') : undefined) ??
    perms.find((p) => p.module === 'employee' && p.action === 'view');
  return row?.fields ?? OPEN_RULE;
}

// Catalog fields whose values are stripped from GET /profile when the
// caller's own view rule hides them. Identity/context keys (email, name,
// role, department, workspaces, …) are never stripped from a user's own
// profile — the auth store consumes this response.
const PROFILE_SENSITIVE_CATALOG_FIELDS = ['salary', 'bank_details', 'phone', 'address', 'birthday', 'emergency_contact'] as const;

/** Strips profile response keys the caller's employee:view field rule hides. */
function stripHiddenProfileFields<T extends Record<string, unknown>>(
  profile: T,
  rule: FieldRule,
  readMap: Record<string, readonly string[]>,
): T {
  if (rule.mode === 'all') return profile;
  // getUserProfile returns dateOfBirth for the `birthday` catalog field.
  const map: Record<string, readonly string[]> = { ...readMap, birthday: [...(readMap.birthday ?? []), 'dateOfBirth'] };
  const visible = (catalogId: string) =>
    rule.mode === 'include' ? rule.list.includes(catalogId) : !rule.list.includes(catalogId);
  const out: Record<string, unknown> = { ...profile };
  for (const catalogId of PROFILE_SENSITIVE_CATALOG_FIELDS) {
    if (visible(catalogId)) continue;
    for (const key of map[catalogId] ?? []) delete out[key];
  }
  return out as T;
}

export class AuthController {
  // POST /api/auth/login
  async login(req: Request, res: Response): Promise<void> {
    try {
      const data: LoginRequest = req.body;
      const ctx = auditService.fromReq(req);
      const { authResponse, rawRefreshToken } = await authService.login(
        data,
        getDb(req),
        getSlug(req),
        { ipAddress: ctx.ipAddress, userAgent: ctx.userAgent },
      );
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      auditService
        .log(getDb(req), { ...ctx, actorId: authResponse.user.id, actorName: authResponse.user.email }, 'Login', 'Auth', authResponse.user.id)
        .catch((err) => console.warn('[audit] log failed:', err));
      if (redis) {
        const slug = getSlug(req);
        const d = new Date();
        const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        void redis.incr(`usage:${slug}:${month}:logins`);
      }
      res.json({ success: true, message: 'Login successful', data: authResponse });
    } catch (error) {
      res.status(401).json(errorResponse(error instanceof Error ? error.message : 'Login failed'));
    }
  }

  // POST /api/auth/refresh — reads httpOnly cookie, returns new access token.
  // Optional body.workspaceId keeps the session in the caller's current workspace.
  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const rawToken: string | undefined = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
      if (!rawToken) {
        res.status(401).json(errorResponse('Refresh token required'));
        return;
      }
      const preferredWorkspaceId =
        typeof req.body?.workspaceId === 'string' ? req.body.workspaceId : undefined;
      const { token, rawRefreshToken } = await authService.rotateRefreshToken(rawToken, getDb(req), getSlug(req), preferredWorkspaceId);
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      res.json({ success: true, message: 'Token refreshed', data: { token } });
    } catch (error) {
      res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
      res.status(401).json(errorResponse(error instanceof Error ? error.message : 'Token refresh failed'));
    }
  }

  // POST /api/auth/logout
  async logout(req: Request, res: Response): Promise<void> {
    try {
      const rawToken: string | undefined = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
      if (rawToken) {
        await authService.revokeRefreshToken(rawToken, getDb(req));
      }
    } catch {
      // ignore DB errors on logout
    }
    auditService.log(getDb(req), auditService.fromReq(req), 'Logout', 'Auth').catch((err) => console.warn('[audit] log failed:', err));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    res.json({ success: true, message: 'Logout successful' });
  }

  // POST /api/auth/switch-workspace — re-scope the session to another workspace
  async switchWorkspace(req: Request, res: Response): Promise<void> {
    try {
      const workspaceId = typeof req.body?.workspaceId === 'string' ? req.body.workspaceId.trim() : '';
      if (!workspaceId) {
        res.status(400).json(errorResponse('workspaceId is required'));
        return;
      }
      const authResponse = await authService.switchWorkspace(
        req.user!.userId,
        workspaceId,
        getDb(req),
        getSlug(req),
      );
      res.json({ success: true, message: 'Workspace switched', data: authResponse });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to switch workspace';
      const status = message.includes('not a member') ? 403 : 400;
      res.status(status).json(errorResponse(message));
    }
  }

  // GET /api/auth/profile
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.getUserProfile(req.user!.userId, req.user!.workspaceId!, getDb(req), getTenantSlug(req));
      const { read } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const data = stripHiddenProfileFields(profile as unknown as Record<string, unknown>, ownProfileFieldRule(req, 'view'), read);
      res.json({ success: true, message: 'Profile retrieved successfully', data });
    } catch (error) {
      res.status(404).json(errorResponse(error instanceof Error ? error.message : 'Failed to retrieve profile'));
    }
  }

  // PUT /api/auth/profile
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const { read, write } = await loadModulePolicy(getTenantSlug(req), 'employee', getDb(req));
      const writeRule = expandFieldRule(ownProfileFieldRule(req, 'edit'), {
        ...write,
        birthday: [...(write.birthday ?? []), 'dateOfBirth'],
      });
      const violations = disallowedWriteFields(req.body ?? {}, writeRule, PROFILE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const profile = await authService.updateUserProfile(req.user!.userId, req.user!.workspaceId!, req.body, getDb(req), getTenantSlug(req));
      const data = stripHiddenProfileFields(profile as unknown as Record<string, unknown>, ownProfileFieldRule(req, 'view'), read);
      res.json({ success: true, message: 'Profile updated successfully', data });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update profile');
    }
  }

  // POST /api/auth/change-password
  async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user!.userId, currentPassword, newPassword, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'PasswordChange', 'Auth', req.user!.userId).catch((err) => console.warn('[audit] log failed:', err));
      res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
      res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to change password');
    }
  }

  // POST /api/auth/verify-token
  async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      if (!token) { res.status(401).json(errorResponse('Token required')); return; }
      const decoded = await authService.verifyToken(token, getDb(req));
      res.json({ success: true, message: 'Token is valid', data: decoded });
    } catch (error) {
      res.status(401).json(errorResponse(error instanceof Error ? error.message : 'Token verification failed'));
    }
  }

  // POST /api/auth/forgot-password — always returns the same generic message so
  // it can't be used to enumerate which emails have accounts.
  async forgotPassword(req: Request, res: Response): Promise<void> {
    const genericMessage = 'If an account exists for that email, a reset link has been sent.';
    try {
      const { email } = req.body as { email?: string };
      if (!email) {
        res.status(400).json(errorResponse('Email is required'));
        return;
      }
      const result = await authService.createPasswordResetToken(email, getDb(req));
      if (result) {
        const db = getDb(req);
        const slug = getSlug(req);
        const resetUrl =
          `${config.frontendUrl}/reset-password?token=${encodeURIComponent(result.rawToken)}` +
          (slug ? `&slug=${encodeURIComponent(slug)}` : '');
        // Fire-and-forget: never block the response or reveal delivery status.
        emailService
          .sendPasswordReset(result.email, result.firstName, resetUrl, db)
          .catch((err) => logApiError(req, 'auth.forgotPassword.email', err));
      }
      res.json(successResponse(null, genericMessage));
    } catch (err) {
      // Even on an internal error, don't leak — return the same generic message.
      logApiError(req, 'auth.forgotPassword', err);
      res.json(successResponse(null, genericMessage));
    }
  }

  // POST /api/auth/reset-password
  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword } = req.body as { token?: string; newPassword?: string };
      if (!token || !newPassword) {
        res.status(400).json(errorResponse('Reset token and new password are required'));
        return;
      }
      await authService.resetPasswordWithToken(token, newPassword, getDb(req));
      res.json(successResponse(null, 'Your password has been reset. You can now sign in.'));
    } catch (err) {
      sendCrudError(req, res, err, 'Failed to reset password');
    }
  }
}

const authController = new AuthController();
export default authController;
