import type { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { UserRole } from '../types';
import type {
    AuthResponse,
    CreateUserRequest,
    JWTPayload,
    LoginRequest,
} from '../types';

// Base permissions granted by role alone — position.permissions are merged on top
const BASE_ROLE_PERMISSIONS: Record<string, string[]> = {
  [UserRole.ADMIN]: [
    'employees:manage',
    'attendance:view_own', 'attendance:view_team', 'attendance:view_all',
    'attendance:approve_team', 'attendance:approve_all',
    'leave:view_own', 'leave:view_team', 'leave:view_all',
    'leave:approve_team', 'leave:approve_all',
    'payroll:view_own', 'payroll:view_team', 'payroll:view_all', 'payroll:manage',
    'jobs:manage', 'settings:manage', 'projects:manage', 'assets:manage', 'team:view',
  ],
  [UserRole.HR]: [
    'employees:manage',
    'attendance:view_own', 'attendance:view_all', 'attendance:approve_all',
    'leave:view_own', 'leave:view_all', 'leave:approve_all',
    'payroll:view_own', 'payroll:view_all', 'payroll:manage',
    'jobs:manage', 'projects:view', 'assets:manage', 'team:view',
  ],
  [UserRole.MANAGER]: [
    'attendance:view_own', 'attendance:view_team', 'attendance:approve_team',
    'leave:view_own', 'leave:view_team', 'leave:approve_team',
    'payroll:view_own', 'payroll:view_team',
    'projects:manage', 'assets:view', 'team:view',
  ],
  [UserRole.EMPLOYEE]: [
    'attendance:view_own',
    'leave:view_own',
    'payroll:view_own',
    'projects:view', 'assets:view',
  ],
};

function computePermissions(role: string, positionPermissions: string[]): string[] {
  const base = BASE_ROLE_PERMISSIONS[role] ?? [];
  return [...new Set([...base, ...positionPermissions])];
}

export class AuthService {
  // ── Token ──────────────────────────────────────────────────────────────────

  generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) throw new Error('JWT secret is not configured');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn as any });
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  private async verifyPassword(password: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(password, hashed);
  }

  // ── Login ──────────────────────────────────────────────────────────────────

  async login(data: LoginRequest, db: PrismaClient, tenantSlug: string): Promise<AuthResponse> {
    const { email, password } = data;

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true, email: true, password: true, firstName: true, lastName: true,
        role: true, departmentId: true, positionId: true, avatar: true, isActive: true,
        position: { select: { permissions: true } },
      },
    });

    if (!user) throw new Error('User not found');
    if (!user.isActive) throw new Error('Account is deactivated');

    const valid = await this.verifyPassword(password, user.password);
    if (!valid) throw new Error('Invalid email or password');

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantSlug,
    });

    const { password: _, position, ...userWithoutPassword } = user;
    return {
      user: {
        ...userWithoutPassword,
        permissions: computePermissions(user.role, position?.permissions ?? []),
      },
      token,
    };
  }

  // ── Create user (admin/HR) ─────────────────────────────────────────────────

  async createUser(
    data: CreateUserRequest,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<AuthResponse> {
    const { email, password, firstName, lastName, role, departmentId, managerId, positionId, salary, phone, address, dateOfBirth } = data;

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) throw new Error('User with this email already exists');

    if (departmentId) {
      const dept = await db.department.findUnique({ where: { id: departmentId } });
      if (!dept) throw new Error('Department not found');
    }

    if (managerId) {
      const manager = await db.user.findUnique({ where: { id: managerId } });
      if (!manager) throw new Error('Manager not found');
    }

    const hashedPassword = await this.hashPassword(password);

    const user = await db.user.create({
      data: {
        email, password: hashedPassword, firstName, lastName, role,
        departmentId, managerId, positionId,
        salary: salary ?? undefined,
        phone, address,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, departmentId: true, positionId: true, avatar: true,
      },
    });

    const token = this.generateToken({ userId: user.id, email: user.email, role: user.role, tenantSlug });
    return { user, token };
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  async getUserProfile(userId: string, db: PrismaClient) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, avatar: true, phone: true, address: true,
        dateOfBirth: true, hireDate: true, isActive: true,
        positionId: true, salary: true,
        department: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        position: { select: { id: true, title: true, permissions: true } },
      },
    });

    if (!user) throw new Error('User not found');
    const { position, ...rest } = user;
    return {
      ...rest,
      position: position ? { id: position.id, title: position.title } : null,
      permissions: computePermissions(user.role, position?.permissions ?? []),
    };
  }

  async updateUserProfile(userId: string, updateData: Record<string, unknown>, db: PrismaClient) {
    return db.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, avatar: true, phone: true, address: true,
        dateOfBirth: true, positionId: true,
        department: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string, db: PrismaClient) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { password: true } });
    if (!user) throw new Error('User not found');

    const valid = await this.verifyPassword(currentPassword, user.password);
    if (!valid) throw new Error('Current password is incorrect');

    await db.user.update({
      where: { id: userId },
      data: { password: await this.hashPassword(newPassword) },
    });

    return { message: 'Password updated successfully' };
  }

  async verifyToken(token: string, db: PrismaClient): Promise<JWTPayload> {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    const user = await db.user.findUnique({ where: { id: decoded.userId }, select: { isActive: true } });
    if (!user?.isActive) throw new Error('Invalid or inactive user');
    return decoded;
  }
}
