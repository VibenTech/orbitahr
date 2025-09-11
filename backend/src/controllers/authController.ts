import type { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import type { ApiResponse, LoginRequest, RegisterRequest, SignupRequest, CreateUserRequest } from '../types';

const authService = new AuthService();

export class AuthController {
  // Signup - Create company and admin user
  async signup(req: Request, res: Response): Promise<void> {
    try {
      const data: SignupRequest = req.body;
      const result = await authService.signup(data);

      const response: ApiResponse = {
        success: true,
        message: 'Account created successfully',
        data: result,
      };

      res.status(201).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Signup failed',
      };

      res.status(400).json(response);
    }
  }

  // Register a new user
  async register(req: Request, res: Response): Promise<void> {
    try {
      const data: RegisterRequest = req.body;
      const result = await authService.register(data);

      const response: ApiResponse = {
        success: true,
        message: 'User registered successfully',
        data: result,
      };

      res.status(201).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Registration failed',
      };

      res.status(400).json(response);
    }
  }

  // Login user
  async login(req: Request, res: Response): Promise<void> {
    try {
      const data: LoginRequest = req.body;
      const result = await authService.login(data);

      const response: ApiResponse = {
        success: true,
        message: 'Login successful',
        data: result,
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Login failed',
      };

      res.status(401).json(response);
    }
  }

  // Create user (admin/HR only)
  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const data: CreateUserRequest = req.body;
      const createdByUserId = req.user!.id;
      
      const result = await authService.createUser(data, createdByUserId);

      const response: ApiResponse = {
        success: true,
        message: 'User created successfully',
        data: result,
      };

      res.status(201).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'User creation failed',
      };

      res.status(400).json(response);
    }
  }

  // Get user profile
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const profile = await authService.getUserProfile(userId);

      const response: ApiResponse = {
        success: true,
        message: 'Profile retrieved successfully',
        data: profile,
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to retrieve profile',
      };

      res.status(404).json(response);
    }
  }

  // Update user profile
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const updateData = req.body;
      
      const profile = await authService.updateUserProfile(userId, updateData);

      const response: ApiResponse = {
        success: true,
        message: 'Profile updated successfully',
        data: profile,
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to update profile',
      };

      res.status(400).json(response);
    }
  }

  // Change password
  async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const { currentPassword, newPassword } = req.body;
      
      await authService.changePassword(userId, currentPassword, newPassword);

      const response: ApiResponse = {
        success: true,
        message: 'Password changed successfully',
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to change password',
      };

      res.status(400).json(response);
    }
  }

  // Verify token
  async verifyToken(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1];
      console.log(token);
      if (!token) {
        const response: ApiResponse = {
          success: false,
          message: 'Token required',
        };
        res.status(401).json(response);
        return;
      }

      const decoded = await authService.verifyToken(token);

      const response: ApiResponse = {
        success: true,
        message: 'Token is valid',
        data: decoded,
      };

      res.status(200).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Token verification failed',
      };

      res.status(401).json(response);
    }
  }

  // Logout (client-side token removal)
  async logout(req: Request, res: Response): Promise<void> {
    const response: ApiResponse = {
      success: true,
      message: 'Logout successful',
    };

    res.status(200).json(response);
  }
}
