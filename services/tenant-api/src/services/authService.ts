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

// Position permissions are the specific grant for a job title.
// Role permissions are the fallback baseline when the user has no position assigned.
function resolvePermissions(positionPerms: string[], rolePerms: string[]): string[] {
  return positionPerms.length > 0 ? positionPerms : rolePerms;
}

export class AuthService {
  // ── Token ──────────────────────────────────────────────────────────────────

  generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) throw new Error('JWT secret is not configured');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn as any });
  }

  generateRefreshToken(userId: string, tenantSlug: string): string {
    if (!config.jwtRefreshSecret) throw new Error('JWT refresh secret is not configured');
    return jwt.sign(
      { userId, tenantSlug, type: 'refresh' },
      config.jwtRefreshSecret,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      { expiresIn: config.jwtRefreshExpiresIn as any },
    );
  }

  async refreshAccessToken(
    refreshToken: string,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ token: string; refreshToken: string }> {
    let decoded: { userId: string; tenantSlug: string; type: string };
    try {
      decoded = jwt.verify(refreshToken, config.jwtRefreshSecret) as typeof decoded;
    } catch {
      throw new Error('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh') throw new Error('Invalid token type');
    if (decoded.tenantSlug && tenantSlug && decoded.tenantSlug !== tenantSlug) {
      throw new Error('Refresh token is not valid for this workspace');
    }

    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true, email: true, role: true, roleId: true, isActive: true,
        position: { select: { permissions: { select: { permission: { select: { key: true } } } } } },
        roleRef: { select: { id: true, permissions: { select: { permission: { select: { key: true } } } } } },
      },
    });

    if (!user) throw new Error('User not found');
    if (!user.isActive) throw new Error('Account is deactivated');

    const positionPerms = user.position?.permissions.map((pp) => pp.permission.key) ?? [];
    const rolePerms = user.roleRef?.permissions.map((rp) => rp.permission.key) ?? [];
    const permissions = positionPerms.length > 0 ? positionPerms : rolePerms;

    const newToken = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      roleId: user.roleRef?.id ?? user.roleId ?? '',
      permissions,
      tenantSlug,
    });
    const newRefreshToken = this.generateRefreshToken(user.id, tenantSlug);
    return { token: newToken, refreshToken: newRefreshToken };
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
        role: true, roleId: true, departmentId: true, positionId: true, avatar: true, isActive: true,
        position: {
          select: {
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
        roleRef: {
          select: {
            id: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });

    if (!user) throw new Error('User not found');
    if (!user.isActive) throw new Error('Account is deactivated');

    const valid = await this.verifyPassword(password, user.password);
    if (!valid) throw new Error('Invalid email or password');

    const positionPerms = user.position?.permissions.map((pp) => pp.permission.key) ?? [];
    const rolePerms = user.roleRef?.permissions.map((rp) => rp.permission.key) ?? [];
    const permissions = resolvePermissions(positionPerms, rolePerms);

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      roleId: user.roleRef?.id ?? user.roleId ?? '',
      permissions,
      tenantSlug,
    });
    const refreshToken = this.generateRefreshToken(user.id, tenantSlug);

    const { password: _, position, roleRef, ...userWithoutPassword } = user;
    return {
      user: {
        ...userWithoutPassword,
        permissions,
      },
      token,
      refreshToken,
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

    const roleRecord = await db.role.findUnique({
      where: { name: role },
      select: {
        id: true,
        permissions: { select: { permission: { select: { key: true } } } },
      },
    });
    const roleId = roleRecord?.id ?? '';
    const rolePerms = roleRecord?.permissions.map((rp) => rp.permission.key) ?? [];

    let positionPerms: string[] = [];
    if (positionId) {
      const posRecord = await db.position.findUnique({
        where: { id: positionId },
        select: { permissions: { select: { permission: { select: { key: true } } } } },
      });
      positionPerms = posRecord?.permissions.map((pp) => pp.permission.key) ?? [];
    }

    const permissions = resolvePermissions(positionPerms, rolePerms);

    const user = await db.user.create({
      data: {
        email, password: hashedPassword, firstName, lastName, role,
        roleId: roleId || undefined,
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

    const token = this.generateToken({ userId: user.id, email: user.email, role: user.role, roleId, permissions, tenantSlug });
    const refreshToken = this.generateRefreshToken(user.id, tenantSlug);
    return { user: { ...user, permissions }, token, refreshToken };
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  async getUserProfile(userId: string, db: PrismaClient) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, roleId: true, avatar: true, phone: true, address: true,
        dateOfBirth: true, hireDate: true, isActive: true,
        positionId: true, salary: true,
        department: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        position: {
          select: {
            id: true, title: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
        roleRef: {
          select: {
            id: true, name: true, label: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });

    if (!user) throw new Error('User not found');
    const { position, roleRef, ...rest } = user;
    const positionPerms = position?.permissions.map((pp) => pp.permission.key) ?? [];
    const rolePerms = roleRef?.permissions.map((rp) => rp.permission.key) ?? [];
    return {
      ...rest,
      position: position ? { id: position.id, title: position.title } : null,
      permissions: resolvePermissions(positionPerms, rolePerms),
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

  async verifyToken(token: string, db: PrismaClient): Promise<Omit<JWTPayload, 'permissions'>> {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    const user = await db.user.findUnique({ where: { id: decoded.userId }, select: { isActive: true } });
    if (!user?.isActive) throw new Error('Invalid or inactive user');
    return decoded;
  }
}
