import type { PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import type {
  AuthResponse,
  AuthUser,
  JWTPayload,
  LoginRequest,
  UserRole,
} from '../types';

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_TTL_DAYS = 7;

/** bcrypt hash of the string "secret" — used only to normalize login timing when the email is unknown. */
const BCRYPT_TIMING_BASELINE_HASH =
  '$2a$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Select fragment loading the user's roles + permissions + employee link. */
const USER_AUTH_INCLUDE = {
  employee: {
    select: { id: true, firstName: true, lastName: true, departmentId: true, avatarUrl: true },
  },
  roleAssignments: {
    select: {
      role: {
        select: {
          id: true,
          name: true,
          isSystem: true,
          permissions: { select: { module: true, action: true } },
        },
      },
    },
  },
} as const;

type UserWithAuth = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  avatarUrl: string | null;
  positionId: string | null;
  passwordHash?: string | null;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    departmentId: string | null;
    avatarUrl: string | null;
  } | null;
  roleAssignments: Array<{
    role: {
      id: string;
      name: string;
      isSystem: boolean;
      permissions: Array<{ module: string; action: string }>;
    };
  }>;
};

export function canonicalRole(roleName: string): UserRole {
  const n = roleName.toLowerCase();
  if (n === SUPER_ADMIN_ROLE_NAME.toLowerCase() || n === 'admin') return 'ADMIN';
  if (n.includes('hr')) return 'HR';
  if (n.includes('manager') || n.includes('lead')) return 'MANAGER';
  if (n.includes('guest')) return 'GUEST';
  return 'EMPLOYEE';
}

export function isSuperAdminRole(role: { name: string; isSystem: boolean }): boolean {
  return role.isSystem && role.name === SUPER_ADMIN_ROLE_NAME;
}

/** Deduped `${module}:${action}` permission strings across all assigned roles. */
export function collectPermissions(user: Pick<UserWithAuth, 'roleAssignments'>): string[] {
  const keys = new Set<string>();
  for (const { role } of user.roleAssignments) {
    for (const p of role.permissions) keys.add(`${p.module}:${p.action}`);
  }
  return Array.from(keys);
}

function toAuthUser(user: UserWithAuth): AuthUser {
  const primaryRole = user.roleAssignments[0]?.role;
  const roleName = primaryRole?.name ?? '';
  const [firstFromName, ...restName] = (user.name ?? '').trim().split(/\s+/);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    firstName: user.employee?.firstName ?? firstFromName ?? '',
    lastName: user.employee?.lastName ?? restName.join(' '),
    role: primaryRole ? canonicalRole(roleName) : 'EMPLOYEE',
    roleName,
    roleId: primaryRole?.id ?? '',
    isSuperAdmin: user.roleAssignments.some((a) => isSuperAdminRole(a.role)),
    permissions: collectPermissions(user),
    avatarUrl: user.avatarUrl ?? user.employee?.avatarUrl ?? null,
    employeeId: user.employee?.id ?? null,
    departmentId: user.employee?.departmentId ?? null,
    positionId: user.positionId,
    status: user.status,
  };
}

export class AuthService {
  // ── Access token ───────────────────────────────────────────────────────────

  generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) throw new Error('JWT secret is not configured');
    return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  }

  // ── Stateful refresh token (Session row stores sha256 hash, httpOnly cookie) ─

  async createRefreshToken(
    userId: string,
    db: PrismaClient,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<string> {
    const raw = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addDays(new Date(), REFRESH_TOKEN_TTL_DAYS);

    // Single-session model: invalidate any existing sessions for this user
    await db.session.deleteMany({ where: { userId } });
    await db.session.create({
      data: {
        userId,
        token: tokenHash,
        expiresAt,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      },
    });
    return raw;
  }

  async rotateRefreshToken(
    rawToken: string,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ token: string; rawRefreshToken: string }> {
    const tokenHash = hashToken(rawToken);
    const stored = await db.session.findUnique({ where: { token: tokenHash } });

    if (!stored) throw new Error('Invalid refresh token');
    if (stored.expiresAt < new Date()) {
      await db.session.delete({ where: { token: tokenHash } });
      throw new Error('Refresh token expired');
    }

    const user = await db.user.findUnique({
      where: { id: stored.userId },
      select: {
        id: true, email: true, name: true, status: true, avatarUrl: true, positionId: true,
        ...USER_AUTH_INCLUDE,
      },
    });

    if (!user) throw new Error('User not found');
    if (user.status !== 'active') throw new Error('Account is deactivated');

    const newAccessToken = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: user.roleAssignments[0]?.role.id ?? '',
      permissions: collectPermissions(user),
      tenantSlug,
    });
    const newRawRefresh = await this.createRefreshToken(user.id, db);
    return { token: newAccessToken, rawRefreshToken: newRawRefresh };
  }

  async revokeRefreshToken(rawToken: string, db: PrismaClient): Promise<void> {
    const tokenHash = hashToken(rawToken);
    await db.session.deleteMany({ where: { token: tokenHash } });
  }

  async revokeAllUserTokens(userId: string, db: PrismaClient): Promise<void> {
    await db.session.deleteMany({ where: { userId } });
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  private async verifyPassword(password: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(password, hashed);
  }

  // ── Login ──────────────────────────────────────────────────────────────────

  async login(
    data: LoginRequest,
    db: PrismaClient,
    tenantSlug: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ authResponse: AuthResponse; rawRefreshToken: string }> {
    const { email, password } = data;

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true, email: true, name: true, status: true, avatarUrl: true,
        positionId: true, passwordHash: true, deletedAt: true,
        ...USER_AUTH_INCLUDE,
      },
    });

    // Always run bcrypt to reduce user-enumeration via timing or missing-user short-circuit.
    const hashForCompare = user?.passwordHash ?? BCRYPT_TIMING_BASELINE_HASH;
    const valid = await this.verifyPassword(password, hashForCompare);
    if (!user || !valid || user.deletedAt) {
      throw new Error('Invalid email or password');
    }
    if (user.status !== 'active') {
      throw new Error('Invalid email or password');
    }

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: user.roleAssignments[0]?.role.id ?? '',
      permissions: collectPermissions(user),
      tenantSlug,
    });
    const rawRefreshToken = await this.createRefreshToken(user.id, db, meta);

    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    return { authResponse: { user: toAuthUser(user), token }, rawRefreshToken };
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  async getUserProfile(userId: string, db: PrismaClient) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, name: true, status: true, avatarUrl: true,
        positionId: true, jobType: true, workingHours: true, lastLoginAt: true,
        dateOfBirth: true, createdAt: true,
        emergencyContactName: true, emergencyContactPhone: true, emergencyContactRelation: true,
        position: { select: { id: true, name: true } },
        employee: {
          select: {
            id: true, firstName: true, lastName: true, phone: true, address: true,
            departmentId: true, jobTitle: true, employmentType: true, status: true,
            startDate: true, location: true, avatarUrl: true,
            department: { select: { id: true, name: true } },
            manager: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
        ...({
          roleAssignments: USER_AUTH_INCLUDE.roleAssignments,
        }),
      },
    });

    if (!user) throw new Error('User not found');
    const { employee, position, roleAssignments, ...rest } = user;
    const authUser = toAuthUser({ ...user, employee: employee ?? null } as unknown as UserWithAuth);
    return {
      ...rest,
      ...authUser,
      hireDate: employee?.startDate ?? null,
      phone: employee?.phone ?? null,
      address: employee?.address ?? null,
      isActive: user.status === 'active',
      department: employee?.department ?? null,
      manager: employee?.manager ?? null,
      position: position ? { id: position.id, title: position.name } : null,
      employmentType: employee?.employmentType ?? null,
      jobTitle: employee?.jobTitle ?? null,
    };
  }

  async updateUserProfile(userId: string, updateData: Record<string, unknown>, db: PrismaClient) {
    const allowedUser = [
      'name', 'avatarUrl', 'dateOfBirth',
      'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation',
      'bankAccountNumber', 'bankName', 'bankBranchCode',
    ];
    const allowedEmployee = ['phone', 'address', 'bio', 'linkedinUrl', 'githubUrl', 'websiteUrl'];

    const userData = Object.fromEntries(
      Object.entries(updateData).filter(([k]) => allowedUser.includes(k)),
    );
    if (typeof userData.dateOfBirth === 'string') {
      userData.dateOfBirth = new Date(userData.dateOfBirth);
    }
    const employeeData = Object.fromEntries(
      Object.entries(updateData).filter(([k]) => allowedEmployee.includes(k)),
    );

    if (Object.keys(userData).length > 0) {
      await db.user.update({ where: { id: userId }, data: userData });
    }
    if (Object.keys(employeeData).length > 0) {
      await db.employee.updateMany({ where: { userId }, data: employeeData });
    }
    return this.getUserProfile(userId, db);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string, db: PrismaClient) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user) throw new Error('User not found');
    if (!user.passwordHash) throw new Error('Password login is not enabled for this account');

    const valid = await this.verifyPassword(currentPassword, user.passwordHash);
    if (!valid) throw new Error('Current password is incorrect');

    await db.user.update({
      where: { id: userId },
      data: { passwordHash: await this.hashPassword(newPassword) },
    });
    // Revoke all sessions on password change
    await this.revokeAllUserTokens(userId, db);
    return { message: 'Password updated successfully' };
  }

  async verifyToken(token: string, db: PrismaClient): Promise<Omit<JWTPayload, 'permissions'>> {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: { status: true, deletedAt: true },
    });
    if (!user || user.status !== 'active' || user.deletedAt) {
      throw new Error('Invalid or inactive user');
    }
    return decoded;
  }
}
