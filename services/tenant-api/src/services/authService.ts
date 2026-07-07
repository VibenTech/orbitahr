import type { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { UserRole } from '../types';
import type {
    AuthResponse,
    CreateUserRequest,
    JWTPayload,
    LoginRequest,
} from '../types';

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_TTL_DAYS = 7;
const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_TTL_MINUTES = 60;
const INVITE_TOKEN_BYTES = 32;
const INVITE_TOKEN_TTL_DAYS = 7;

/** bcrypt hash of the string "secret" — used only to normalize login timing when the email is unknown. */
const BCRYPT_TIMING_BASELINE_HASH =
  '$2a$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

// Position permissions are the specific grant for a job title.
// Role permissions are the fallback baseline when the user has no position assigned.
// Now merged to ensure full coverage (Union).
function resolvePermissions(positionPerms: string[], rolePerms: string[]): string[] {
  return Array.from(new Set([...positionPerms, ...rolePerms]));
}

export class AuthService {
  // ── Access token ───────────────────────────────────────────────────────────

  generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) throw new Error('JWT secret is not configured');
    return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  }

  // ── Stateful refresh token (DB-stored hash, httpOnly cookie) ───────────────

  async createRefreshToken(userId: string, db: PrismaClient): Promise<string> {
    const raw = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addDays(new Date(), REFRESH_TOKEN_TTL_DAYS);

    // Invalidate any existing refresh tokens for this user (single-session model)
    await (db as any).refreshToken.deleteMany({ where: { userId } });

    await (db as any).refreshToken.create({ data: { userId, tokenHash, expiresAt } });
    return raw;
  }

  async rotateRefreshToken(
    rawToken: string,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ token: string; rawRefreshToken: string }> {
    const tokenHash = hashToken(rawToken);
    const stored = await (db as any).refreshToken.findUnique({ where: { tokenHash } });

    if (!stored) throw new Error('Invalid refresh token');
    if (stored.expiresAt < new Date()) {
      await (db as any).refreshToken.delete({ where: { tokenHash } });
      throw new Error('Refresh token expired');
    }

    const user = await db.user.findUnique({
      where: { id: stored.userId },
      select: {
        id: true, email: true, roleId: true, isActive: true,
        position: { select: { permissions: { select: { permission: { select: { key: true } } } } } },
        roleRef: { select: { id: true, isSuperAdmin: true, permissions: { select: { permission: { select: { key: true } } } } } },
      },
    });

    if (!user) throw new Error('User not found');
    if (!user.isActive) throw new Error('Account is deactivated');

    const positionPerms = user.position?.permissions.map((pp) => pp.permission.key) ?? [];
    const rolePerms = user.roleRef?.permissions.map((rp) => rp.permission.key) ?? [];
    const permissions = resolvePermissions(positionPerms, rolePerms);

    const newAccessToken = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: user.roleRef?.id ?? user.roleId ?? '',
      permissions,
      tenantSlug,
    });
    const newRawRefresh = await this.createRefreshToken(user.id, db);
    return { token: newAccessToken, rawRefreshToken: newRawRefresh };
  }

  async revokeRefreshToken(rawToken: string, db: PrismaClient): Promise<void> {
    const tokenHash = hashToken(rawToken);
    await (db as any).refreshToken.deleteMany({ where: { tokenHash } });
  }

  async revokeAllUserTokens(userId: string, db: PrismaClient): Promise<void> {
    await (db as any).refreshToken.deleteMany({ where: { userId } });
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
  ): Promise<{ authResponse: AuthResponse; rawRefreshToken: string }> {
    const { email, password } = data;

    const user = await (db as any).user.findUnique({
      where: { email },
      select: {
        id: true, email: true, password: true, firstName: true, lastName: true,
        roleId: true, departmentId: true, positionId: true, avatar: true,
        avatarUrl: true, isActive: true, isOnboarded: true,
        position: {
          select: { permissions: { select: { permission: { select: { key: true } } } } },
        },
        roleRef: {
          select: {
            id: true,
            name: true,
            isSuperAdmin: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });

    // Always run bcrypt to reduce user-enumeration via timing or missing-user short-circuit.
    const hashForCompare = user?.password ?? BCRYPT_TIMING_BASELINE_HASH;
    const valid = await this.verifyPassword(password, hashForCompare);
    if (!user || !valid) {
      throw new Error('Invalid email or password');
    }
    if (!user.isActive) {
      throw new Error('Invalid email or password');
    }

    const positionPerms = user.position?.permissions.map((pp: any) => pp.permission.key) ?? [];
    const rolePerms = user.roleRef?.permissions.map((rp: any) => rp.permission.key) ?? [];
    const permissions = resolvePermissions(positionPerms, rolePerms);

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: user.roleRef?.id ?? user.roleId ?? '',
      permissions,
      tenantSlug,
    });
    const rawRefreshToken = await this.createRefreshToken(user.id, db);

    const { password: _, position, roleRef, ...userWithoutPassword } = user;
    return {
      authResponse: { user: { ...userWithoutPassword, role: roleRef?.name || '', permissions, isSuperAdmin: roleRef?.isSuperAdmin ?? false }, token },
      rawRefreshToken,
    };
  }

  // ── Create user (admin/HR) ─────────────────────────────────────────────────

  async createUser(
    data: CreateUserRequest,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ authResponse: AuthResponse; rawRefreshToken: string }> {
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
        isSuperAdmin: true,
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

    const user = await (db as any).user.create({
      data: {
        email, password: hashedPassword, firstName, lastName,
        roleId: roleId || undefined,
        departmentId, managerId, positionId,
        salary: salary ?? undefined,
        phone, address,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
        isOnboarded: true,
      },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        roleRef: { select: { name: true } }, departmentId: true, positionId: true, avatar: true, avatarUrl: true,
      },
    });

    const token = this.generateToken({ userId: user.id, email: user.email, roleId, permissions, tenantSlug });
    const rawRefreshToken = await this.createRefreshToken(user.id, db);
    const { roleRef, ...restUser } = user;
    return { authResponse: { user: { ...restUser, role: roleRef?.name || '', permissions, isSuperAdmin: roleRecord?.isSuperAdmin ?? false }, token }, rawRefreshToken };
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  async getUserProfile(userId: string, db: PrismaClient) {
    const user = await (db as any).user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        roleId: true, avatar: true, avatarUrl: true, phone: true, address: true,
        city: true, country: true,
        dateOfBirth: true, hireDate: true, isActive: true, isOnboarded: true,
        positionId: true, salary: true, employmentType: true, jobType: true, workingHours: true,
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
            id: true, name: true, label: true, isSuperAdmin: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });

    if (!user) throw new Error('User not found');
    const { position, roleRef, ...rest } = user;
    const positionPerms = position?.permissions.map((pp: any) => pp.permission.key) ?? [];
    const rolePerms = roleRef?.permissions.map((rp: any) => rp.permission.key) ?? [];
    return {
      ...rest,
      role: roleRef?.name || '',
      position: position ? { id: position.id, title: position.title } : null,
      permissions: resolvePermissions(positionPerms, rolePerms),
      isSuperAdmin: roleRef?.isSuperAdmin ?? false,
    };
  }

  async updateUserProfile(userId: string, updateData: Record<string, unknown>, db: PrismaClient) {
    const allowed = [
      'phone', 'address', 'city', 'country', 'dateOfBirth',
      'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation',
      'bankAccountNumber', 'bankName', 'bankBranchCode',
    ];
    const safeData = Object.fromEntries(Object.entries(updateData).filter(([k]) => allowed.includes(k)));
    if ('dateOfBirth' in safeData) {
      if (safeData.dateOfBirth) {
        safeData.dateOfBirth = new Date(safeData.dateOfBirth as string);
      } else {
        safeData.dateOfBirth = null;
      }
    }
    const user = await (db as any).user.update({
      where: { id: userId },
      data: safeData,
      select: {
        id: true, email: true, firstName: true, lastName: true,
        roleRef: { select: { name: true } }, avatar: true, avatarUrl: true, phone: true, address: true,
        city: true, country: true, dateOfBirth: true, positionId: true,
        emergencyContactName: true, emergencyContactPhone: true, emergencyContactRelation: true,
        bankAccountNumber: true, bankName: true, bankBranchCode: true,
        department: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    return {
      ...user,
      role: user.roleRef?.name || '',
    };
  }

  async getMyData(userId: string, db: PrismaClient) {
    const [user, attendance, leaves, payrolls, documents] = await Promise.all([
      (db as any).user.findUnique({
        where: { id: userId },
        select: {
          id: true, email: true, firstName: true, lastName: true, roleRef: { select: { name: true } },
          phone: true, address: true, city: true, country: true, dateOfBirth: true, hireDate: true,
          employmentType: true,
          emergencyContactName: true, emergencyContactPhone: true, emergencyContactRelation: true,
          jobType: true, workingHours: true,
          department: { select: { id: true, name: true } },
          position: { select: { id: true, title: true } },
        },
      }),
      db.attendance.findMany({ where: { userId }, select: { date: true, status: true, checkIn: true, checkOut: true, totalHours: true } }),
      db.leaveRequest.findMany({ where: { userId }, select: { startDate: true, endDate: true, status: true, reason: true, daysRequested: true } }),
      db.payroll.findMany({ where: { userId }, select: { month: true, year: true, netSalary: true, status: true, payDate: true } }),
      (db as any).employeeDocument.findMany({ where: { userId }, select: { title: true, category: true, createdAt: true } }),
    ]);
    const profile = user ? { ...user, role: user.roleRef?.name || '' } : null;
    return { profile, attendance, leaveRequests: leaves, payrolls, documents, exportedAt: new Date().toISOString() };
  }

  async eraseMyData(userId: string, db: PrismaClient) {
    // All three mutations run in a single transaction so a partial failure
    // cannot leave PII fields cleared without the corresponding data deletions,
    // or vice-versa. The account is also deactivated so the user cannot log in
    // after requesting erasure (GDPR right-to-erasure).
    await db.$transaction(async (tx) => {
      await (tx as any).user.update({
        where: { id: userId },
        data: {
          phone: null, address: null, city: null, country: null, dateOfBirth: null,
          emergencyContactName: null, emergencyContactPhone: null, emergencyContactRelation: null,
          bankAccountNumber: null, bankName: null, bankBranchCode: null,
          isActive: false,
        },
      });
      await (tx as any).attendance.deleteMany({ where: { userId } });
      await (tx as any).leaveRequest.deleteMany({ where: { userId } });
    });
    // Revoke all active sessions so the now-deactivated account cannot be used.
    await this.revokeAllUserTokens(userId, db);
    return { message: 'Personal data erased. Account deactivated.' };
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
    // Revoke all refresh tokens on password change
    await this.revokeAllUserTokens(userId, db);
    return { message: 'Password updated successfully' };
  }

  // ── Admin-initiated password reset ─────────────────────────────────────────

  async adminResetPassword(
    targetUserId: string,
    newPassword: string | undefined,
    initiatorId: string,
    db: PrismaClient,
  ): Promise<{ message: string; temporaryPassword?: string }> {
    if (targetUserId === initiatorId) {
      throw new Error('Use the change password option in your own profile instead');
    }

    const user = await db.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
    if (!user) throw new Error('Employee not found');

    const generatedPassword = newPassword ? undefined : crypto.randomBytes(16).toString('base64').slice(0, 20);
    const passwordToSet = newPassword ?? generatedPassword!;

    await db.user.update({
      where: { id: targetUserId },
      data: { password: await this.hashPassword(passwordToSet) },
    });
    // Force the employee to re-authenticate with the new password on every device.
    await this.revokeAllUserTokens(targetUserId, db);

    return { message: 'Password reset successfully', temporaryPassword: generatedPassword };
  }

  async verifyToken(token: string, db: PrismaClient): Promise<Omit<JWTPayload, 'permissions'>> {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    const user = await db.user.findUnique({ where: { id: decoded.userId }, select: { isActive: true } });
    if (!user?.isActive) throw new Error('Invalid or inactive user');
    return decoded;
  }

  // ── Password Reset ─────────────────────────────────────────────────────────

  async forgotPassword(email: string, db: PrismaClient, frontendUrl: string): Promise<void> {
    const user = await db.user.findUnique({ where: { email }, select: { id: true, firstName: true } });
    // Always resolves — never reveal whether the email exists
    if (!user) return;

    const raw = crypto.randomBytes(RESET_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addMinutes(new Date(), RESET_TOKEN_TTL_MINUTES);

    // Delete any existing reset tokens for this user
    await (db as any).passwordResetToken.deleteMany({ where: { userId: user.id } });
    await (db as any).passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });

    const { emailService } = await import('./emailService');
    await emailService.sendPasswordReset(email, user.firstName, `${frontendUrl}/reset-password?token=${raw}`);
  }

  async resetPassword(rawToken: string, newPassword: string, db: PrismaClient): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const hashed = await this.hashPassword(newPassword);

    const userId = await db.$transaction(async (tx) => {
      const stored = await (tx as any).passwordResetToken.findUnique({ where: { tokenHash } });

      if (!stored) throw new Error('Invalid or expired reset token');
      if (stored.usedAt) throw new Error('Reset token has already been used');
      if (stored.expiresAt < new Date()) throw new Error('Reset token has expired');

      await (tx as any).passwordResetToken.update({
        where: { tokenHash },
        data: { usedAt: new Date() },
      });

      await tx.user.update({ where: { id: stored.userId }, data: { password: hashed } });
      return stored.userId as string;
    });

    await this.revokeAllUserTokens(userId, db);
  }

  // ── Invite flow ────────────────────────────────────────────────────────────

  async inviteEmployee(
    data: CreateUserRequest,
    invitedBy: string,
    db: PrismaClient,
    frontendUrl: string,
  ): Promise<void> {
    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing) throw new Error('User with this email already exists');

    const roleRecord = await db.role.findUnique({ where: { name: data.role }, select: { id: true } });

    const tempPassword = crypto.randomBytes(16).toString('hex');
    const user = await (db as any).user.create({
      data: {
        email: data.email,
        password: await this.hashPassword(tempPassword),
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: roleRecord?.id ?? undefined,
        departmentId: data.departmentId,
        managerId: data.managerId,
        positionId: data.positionId,
        isOnboarded: false,
        isActive: true,
      },
      select: { id: true, firstName: true },
    });

    const raw = crypto.randomBytes(INVITE_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addDays(new Date(), INVITE_TOKEN_TTL_DAYS);

    await (db as any).inviteToken.upsert({
      where: { userId: user.id },
      create: { userId: user.id, tokenHash, expiresAt },
      update: { tokenHash, expiresAt, acceptedAt: null },
    });

    const { emailService } = await import('./emailService');
    await emailService.sendInvite(
      data.email,
      user.firstName,
      `${frontendUrl}/accept-invite?token=${raw}`,
      INVITE_TOKEN_TTL_DAYS,
    );
  }

  async acceptInvite(
    rawToken: string,
    newPassword: string,
    profileData: Record<string, unknown>,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ authResponse: AuthResponse; rawRefreshToken: string }> {
    const tokenHash = hashToken(rawToken);

    const ALLOWED_PROFILE_FIELDS = ['firstName', 'lastName', 'phone', 'dateOfBirth', 'address', 'avatar', 'avatarUrl'] as const;
    const safeProfileData = Object.fromEntries(
      Object.entries(profileData as Record<string, unknown>).filter(([key]) =>
        (ALLOWED_PROFILE_FIELDS as readonly string[]).includes(key),
      ),
    );

    // Hash the password BEFORE entering the transaction to avoid holding a DB
    // connection open for ~300ms during the CPU-intensive bcrypt operation.
    const hashed = await this.hashPassword(newPassword);

    return db.$transaction(async (tx) => {
      const claim = await (tx as any).inviteToken.updateMany({
        where: {
          tokenHash,
          acceptedAt: null,
          expiresAt: { gte: new Date() },
        },
        data: { acceptedAt: new Date() },
      });
      if (claim.count !== 1) {
        throw new Error('Invalid or expired invite link, or it was already accepted');
      }

      const stored = await (tx as any).inviteToken.findUnique({
        where: { tokenHash },
        include: {
          user: { select: { id: true, email: true, roleRef: { select: { name: true } }, roleId: true, firstName: true, isActive: true } },
        },
      });
      if (!stored?.user) {
        throw new Error('Invalid invite link');
      }
      const user = await (tx as any).user.update({
        where: { id: stored.userId },
        data: {
          password: hashed,
          isOnboarded: true,
          ...safeProfileData,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          roleId: true,
          avatar: true,
          avatarUrl: true,
          position: { select: { permissions: { select: { permission: { select: { key: true } } } } } },
          roleRef: { select: { id: true, name: true, permissions: { select: { permission: { select: { key: true } } } } } },
        },
      });

      const positionPerms = user.position?.permissions.map((pp: any) => pp.permission.key) ?? [];
      const rolePerms = user.roleRef?.permissions.map((rp: any) => rp.permission.key) ?? [];
      const permissions = resolvePermissions(positionPerms, rolePerms);

      const token = this.generateToken({
        userId: user.id,
        email: user.email,
        roleId: user.roleRef?.id ?? user.roleId ?? '',
        permissions,
        tenantSlug,
      });
      const rawRefreshToken = await this.createRefreshToken(user.id, tx as PrismaClient);
      const { position, roleRef, ...rest } = user;
      return { authResponse: { user: { ...rest, role: roleRef?.name || '', permissions }, token }, rawRefreshToken };
    });
  }

  async acceptGuestInvite(
    rawToken: string,
    newPassword: string,
    profileData: Record<string, unknown>,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<{ authResponse: AuthResponse; rawRefreshToken: string }> {
    const tokenHash = hashToken(rawToken);
    const { firstName, lastName, phone, address } = profileData;

    const hashedPassword = await this.hashPassword(newPassword);

    return db.$transaction(async (tx) => {
      const invite = await (tx as any).projectInvite.findUnique({
        where: { token: tokenHash },
        include: { project: true }
      });

      if (!invite) {
        throw new Error('Invalid or expired project invitation token');
      }

      if (invite.expiresAt < new Date()) {
        throw new Error('Project invitation has expired');
      }

      const existingUser = await tx.user.findUnique({
        where: { email: invite.email }
      });

      if (existingUser) {
        throw new Error('A user with this email address already exists. Please log in and contact the project owner to add you directly.');
      }

      const guestRole = await tx.role.findUnique({ where: { name: 'GUEST' } });
      const user = await (tx as any).user.create({
        data: {
          email: invite.email,
          password: hashedPassword,
          firstName: firstName || '',
          lastName: lastName || '',
          phone,
          address,
          roleId: guestRole?.id || null,
          isActive: true,
          isOnboarded: true,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          roleRef: { select: { name: true } },
          roleId: true,
          avatar: true,
          avatarUrl: true,
        }
      });

      await (tx as any).projectUser.create({
        data: {
          projectId: invite.projectId,
          userId: user.id,
          role: invite.projectRole,
        }
      });

      await (tx as any).projectInvite.delete({
        where: { id: invite.id }
      });

      const token = this.generateToken({
        userId: user.id,
        email: user.email,
        roleId: '',
        permissions: [],
        tenantSlug,
      });

      const rawRefreshToken = await this.createRefreshToken(user.id, tx as PrismaClient);

      return {
        authResponse: {
          user: {
            ...user,
            role: user.roleRef?.name || '',
            permissions: [],
          },
          token,
        },
        rawRefreshToken,
      };
    });
  }
}

