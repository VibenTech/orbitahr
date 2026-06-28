import type { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { auditService } from '../services/auditService';
import { config } from '../config/server';
import type { CreateUserRequest, LoginRequest } from '../types';
import { redis } from '../lib/redis';
import { publicServerErrorMessage } from '../utils/publicError';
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

function getFrontendUrl(req: Request): string {
  return config.frontendUrl || `${req.protocol}://${req.hostname}`;
}

export class AuthController {
  // POST /api/auth/login
  async login(req: Request, res: Response): Promise<void> {
    try {
      const data: LoginRequest = req.body;
      const { authResponse, rawRefreshToken } = await authService.login(data, getDb(req), getSlug(req));
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      auditService.log(getDb(req), auditService.fromReq(req), 'LOGIN', 'Auth', authResponse.user.id).catch((err) => console.warn('[audit] log failed:', err));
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

  // POST /api/auth/refresh — reads httpOnly cookie, returns new access token
  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const rawToken: string | undefined = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
      if (!rawToken) {
        res.status(401).json(errorResponse('Refresh token required'));
        return;
      }
      const { token, rawRefreshToken } = await authService.rotateRefreshToken(rawToken, getDb(req), getSlug(req));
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
    auditService.log(getDb(req), auditService.fromReq(req), 'LOGOUT', 'Auth').catch((err) => console.warn('[audit] log failed:', err));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    res.json({ success: true, message: 'Logout successful' });
  }

  // POST /api/auth/create-user (admin/HR)
  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const data: CreateUserRequest = req.body;
      const { authResponse, rawRefreshToken } = await authService.createUser(data, getDb(req), getSlug(req));
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      res.status(201).json({ success: true, message: 'User created successfully', data: authResponse });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'User creation failed'));
    }
  }

  // GET /api/auth/profile
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.getUserProfile(req.user!.userId, getDb(req));
      res.json({ success: true, message: 'Profile retrieved successfully', data: profile });
    } catch (error) {
      res.status(404).json(errorResponse(error instanceof Error ? error.message : 'Failed to retrieve profile'));
    }
  }

  // PUT /api/auth/profile
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.updateUserProfile(req.user!.userId, req.body, getDb(req));
      res.json({ success: true, message: 'Profile updated successfully', data: profile });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update profile'));
    }
  }

  // GET /api/auth/my-data  (GDPR export)
  async getMyData(req: Request, res: Response): Promise<void> {
    try {
      const data = await authService.getMyData(req.user!.userId, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Export failed')));
    }
  }

  // DELETE /api/auth/my-data  (GDPR erasure)
  async eraseMyData(req: Request, res: Response): Promise<void> {
    try {
      const result = await authService.eraseMyData(req.user!.userId, getDb(req));
      res.json({ success: true, message: result.message });
    } catch (error) {
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Erasure failed')));
    }
  }

  // POST /api/auth/change-password
  async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user!.userId, currentPassword, newPassword, getDb(req));
      res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
      res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to change password'));
    }
  }

  // POST /api/auth/admin-reset-password/:userId (admin/HR)
  async adminResetPassword(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.userId as string;
      const newPassword = req.body.newPassword as string | undefined;
      const result = await authService.adminResetPassword(userId, newPassword, req.user!.userId, getDb(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'ADMIN_PASSWORD_RESET', 'Auth', userId).catch((err) => console.warn('[audit] log failed:', err));
      res.json({
        success: true,
        message: result.message,
        data: result.temporaryPassword ? { temporaryPassword: result.temporaryPassword } : undefined,
      });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to reset password'));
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

  // POST /api/auth/forgot-password
  async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      const { email } = req.body;
      await authService.forgotPassword(email, getDb(req), getFrontendUrl(req));
      auditService.log(getDb(req), auditService.fromReq(req), 'PASSWORD_RESET_REQUEST', 'Auth').catch((err) => console.warn('[audit] log failed:', err));
      // Always 200 — never reveal whether email exists
      res.json({ success: true, message: 'If that email is registered, a reset link has been sent' });
    } catch (error) {
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to process request')));
    }
  }

  // POST /api/auth/reset-password
  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword } = req.body;
      await authService.resetPassword(token, newPassword, getDb(req));
      res.json({ success: true, message: 'Password has been reset successfully' });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Password reset failed'));
    }
  }

  // POST /api/auth/invite (HR/Admin)
  async inviteEmployee(req: Request, res: Response): Promise<void> {
    try {
      const data: CreateUserRequest = req.body;
      await authService.inviteEmployee(data, req.user!.userId, getDb(req), getFrontendUrl(req));
      res.status(201).json({ success: true, message: 'Invite sent successfully' });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to send invite'));
    }
  }

  // POST /api/auth/accept-invite (public)
  async acceptInvite(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword, ...profileData } = req.body;
      const { authResponse, rawRefreshToken } = await authService.acceptInvite(
        token, newPassword, profileData, getDb(req), getSlug(req),
      );
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      res.json({ success: true, message: 'Account activated successfully', data: authResponse });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to accept invite'));
    }
  }
}

const authController = new AuthController();
export default authController;
