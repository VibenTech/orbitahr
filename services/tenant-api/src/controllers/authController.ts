import type { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { auditService } from '../services/auditService';
import { config } from '../config/server';
import type { LoginRequest } from '../types';
import { redis } from '../lib/redis';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';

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
      const profile = await authService.getUserProfile(req.user!.userId, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Profile retrieved successfully', data: profile });
    } catch (error) {
      res.status(404).json(errorResponse(error instanceof Error ? error.message : 'Failed to retrieve profile'));
    }
  }

  // PUT /api/auth/profile
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.updateUserProfile(req.user!.userId, req.user!.workspaceId!, req.body, getDb(req));
      res.json({ success: true, message: 'Profile updated successfully', data: profile });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update profile'));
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
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to change password'));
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
}

const authController = new AuthController();
export default authController;
