import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import prisma from '../config/database';
import { config } from '../config/server';
import { AttendanceRulesService } from './attendanceRulesService';
import type{ 
  LoginRequest, 
  RegisterRequest, 
  SignupRequest,
  AuthResponse, 
  JWTPayload,
  CreateUserRequest 
} from '../types';

export class AuthService {
  // Generate JWT token
  private generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) {
      throw new Error('JWT secret is not configured');
    }
    return jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });
  }

  // Hash password
  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  // Verify password
  private async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  // Signup - Create company and admin user
  async signup(data: SignupRequest): Promise<AuthResponse> {
    const { email, password, firstName, lastName, companyName, companySize } = data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Check if company already exists
    const existingCompany = await prisma.company.findUnique({
      where: { email },
    });

    if (existingCompany) {
      throw new Error('Company with this email already exists');
    }

    // Hash password
    const hashedPassword = await this.hashPassword(password);

    // Create company and user in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create company
      const company = await tx.company.create({
        data: {
          name: companyName,
          email: email, // Use user email as company email for now
          companySize: companySize,
        },
      });

      // Create a default position for the company
      const position = await tx.position.create({
        data: {
          title: 'Administrator',
          description: 'System Administrator',
          companyId: company.id,
        }
      });

      // Create default attendance rules for the company
      const attendanceRulesService = new AttendanceRulesService();
      const defaultRules = attendanceRulesService.getDefaultRules();
      await tx.attendanceRules.create({
        data: {
          companyId: company.id,
          ...defaultRules
        } as any
      });

      // Create admin user
      const user = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName,
          lastName,
          role: UserRole.ADMIN, // First user is always admin
          companyId: company.id,
          positionId: position.id,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          companyId: true,
          departmentId: true,
          positionId: true,
          avatar: true,
        },
      });

      return { user, company };
    });

    // Generate token
    const token = this.generateToken({
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      companyId: result.user.companyId,
    });

    return {
      user: result.user,
      token,
    };
  }

  // Register a new user
  async register(data: RegisterRequest): Promise<AuthResponse> {
    const { email, password, firstName, lastName, role, companyId, departmentId, positionId } = data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Verify company exists
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      throw new Error('Company not found');
    }

    // Verify department exists if provided
    if (departmentId) {
      const department = await prisma.department.findUnique({
        where: { id: departmentId },
      });

      if (!department || department.companyId !== companyId) {
        throw new Error('Department not found or does not belong to the company');
      }
    }

    // Hash password
    const hashedPassword = await this.hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role,
        companyId,
        departmentId,
        positionId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        companyId: true,
        departmentId: true,
        positionId: true,
        avatar: true,
      },
    });

    // Generate token
    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    return {
      user,
      token,
    };
  }

  // Login user
  async login(data: LoginRequest): Promise<AuthResponse> {
    const { email, password } = data;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        firstName: true,
        lastName: true,
        role: true,
        companyId: true,
        departmentId: true,
        positionId: true,
        avatar: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new Error('Invalid email or password');
    }

    if (!user.isActive) {
      throw new Error('Account is deactivated');
    }

    // Verify password
    const isPasswordValid = await this.verifyPassword(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // Generate token
    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      token,
    };
  }

  // Create user (admin/HR only)
  async createUser(data: CreateUserRequest, createdByUserId: string): Promise<AuthResponse> {
    const { email, password, firstName, lastName, role, departmentId, managerId, positionId, salary, phone, address, dateOfBirth } = data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Get creator's company
    const creator = await prisma.user.findUnique({
      where: { id: createdByUserId },
      select: { companyId: true },
    });

    if (!creator) {
      throw new Error('Creator not found');
    }

    // Verify department exists and belongs to the same company
    if (departmentId) {
      const department = await prisma.department.findUnique({
        where: { id: departmentId },
      });

      if (!department || department.companyId !== creator.companyId) {
        throw new Error('Department not found or does not belong to the company');
      }
    }

    // Verify manager exists and belongs to the same company
    if (managerId) {
      const manager = await prisma.user.findUnique({
        where: { id: managerId },
        select: { companyId: true },
      });

      if (!manager || manager.companyId !== creator.companyId) {
        throw new Error('Manager not found or does not belong to the company');
      }
    }

    // Hash password
    const hashedPassword = await this.hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role,
        companyId: creator.companyId,
        departmentId,
        managerId,
        positionId,
        salary: salary ? salary : undefined,
        phone,
        address,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        companyId: true,
        departmentId: true,
        positionId: true,
        avatar: true,
      },
    });

    // Generate token
    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    return {
      user,
      token,
    };
  }

  // Get user profile
  async getUserProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        avatar: true,
        phone: true,
        address: true,
        dateOfBirth: true,
        hireDate: true,
        isActive: true,
        positionId: true,
        salary: true,
        company: {
          select: {
            id: true,
            name: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        manager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  // Update user profile
  async updateUserProfile(userId: string, updateData: any) {
    const user = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        avatar: true,
        phone: true,
        address: true,
        dateOfBirth: true,
        positionId: true,
        company: {
          select: {
            id: true,
            name: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        manager: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    return user;
  }

  // Change password
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    // Get user with password
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Verify current password
    const isCurrentPasswordValid = await this.verifyPassword(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    // Hash new password
    const hashedNewPassword = await this.hashPassword(newPassword);

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedNewPassword },
    });

    return { message: 'Password updated successfully' };
  }

  // Verify token
  async verifyToken(token: string): Promise<JWTPayload> {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
      
      // Verify user still exists and is active
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { isActive: true },
      });

      if (!user || !user.isActive) {
        throw new Error('Invalid or inactive user');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }
}
