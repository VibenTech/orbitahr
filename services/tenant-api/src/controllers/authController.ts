import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { AuthService } from '../services/authService';
import type { ApiResponse, LoginRequest, CreateUserRequest } from '../types';

const authService = new AuthService();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

function getSlug(req: Request): string {
  return req.tenant?.slug ?? '';
}

export class AuthController {
  // POST /api/auth/login
  async login(req: Request, res: Response): Promise<void> {
    try {
      const data: LoginRequest = req.body;
      const result = await authService.login(data, getDb(req), getSlug(req));
      res.json({ success: true, message: 'Login successful', data: result });
    } catch (error) {
      res.status(401).json({ success: false, message: error instanceof Error ? error.message : 'Login failed' });
    }
  }

  // POST /api/auth/create-user (admin/HR)
  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const data: CreateUserRequest = req.body;
      const result = await authService.createUser(data, getDb(req), getSlug(req));
      res.status(201).json({ success: true, message: 'User created successfully', data: result });
    } catch (error) {
      res.status(400).json({ success: false, message: error instanceof Error ? error.message : 'User creation failed' });
    }
  }

  // GET /api/auth/profile
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.getUserProfile(req.user!.userId, getDb(req));
      res.json({ success: true, message: 'Profile retrieved successfully', data: profile });
    } catch (error) {
      res.status(404).json({ success: false, message: error instanceof Error ? error.message : 'Failed to retrieve profile' });
    }
  }

  // PUT /api/auth/profile
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const profile = await authService.updateUserProfile(req.user!.userId, req.body, getDb(req));
      res.json({ success: true, message: 'Profile updated successfully', data: profile });
    } catch (error) {
      res.status(400).json({ success: false, message: error instanceof Error ? error.message : 'Failed to update profile' });
    }
  }

  // POST /api/auth/change-password
  async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user!.userId, currentPassword, newPassword, getDb(req));
      res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
      res.status(400).json({ success: false, message: error instanceof Error ? error.message : 'Failed to change password' });
    }
  }

  // POST /api/auth/verify-token
  async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      if (!token) { res.status(401).json({ success: false, message: 'Token required' }); return; }
      const decoded = await authService.verifyToken(token, getDb(req));
      res.json({ success: true, message: 'Token is valid', data: decoded });
    } catch (error) {
      res.status(401).json({ success: false, message: error instanceof Error ? error.message : 'Token verification failed' });
    }
  }

  // POST /api/auth/refresh
  async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        res.status(400).json({ success: false, message: 'Refresh token required' });
        return;
      }
      const result = await authService.refreshAccessToken(refreshToken, getDb(req), getSlug(req));
      res.json({ success: true, message: 'Token refreshed', data: result });
    } catch (error) {
      res.status(401).json({ success: false, message: error instanceof Error ? error.message : 'Token refresh failed' });
    }
  }

  // POST /api/auth/logout
  async logout(_req: Request, res: Response): Promise<void> {
    res.json({ success: true, message: 'Logout successful' });
  }
}

const authController = new AuthController();
export default authController;
