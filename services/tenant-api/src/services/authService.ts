import { PLACEHOLDER_OWNER } from '../utils/placeholderOwner';
import type { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import {
  resolveEffectivePermissions,
  type EffectivePermissions,
} from '../utils/effectivePermissions';
import { resolveWidestScope, type PermissionScope } from '../utils/permissionScope';
import type {
  AuthResponse,
  AuthUser,
  JWTPayload,
  LoginRequest,
  UserRole,
  WorkspaceSummary,
} from '../types';
import { fetchTenantPlan } from '../lib/platformApi';

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_TTL_DAYS = 7;
const PASSWORD_RESET_TTL_MINUTES = 60;

/** bcrypt hash of the string "secret" — used only to normalize login timing when the email is unknown. */
const BCRYPT_TIMING_BASELINE_HASH =
  '$2a$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function canonicalRole(roleName: string): UserRole {
  const n = roleName.toLowerCase();
  if (n === 'super admin' || n === 'admin') return 'ADMIN';
  if (n.includes('hr')) return 'HR';
  if (n.includes('manager') || n.includes('lead')) return 'MANAGER';
  if (n.includes('guest')) return 'GUEST';
  return 'EMPLOYEE';
}

/* ── Workspace context resolution ──────────────────────────────────────────
   A User signs in to the tenant; the session is scoped to ONE workspace.
   The active workspace is the user's default membership (isDefault) or the
   first ACTIVE one. The Employee record is looked up per workspace. */

const MEMBERSHIP_INCLUDE = {
  where: { status: 'ACTIVE' as const, deletedAt: null, workspace: { deletedAt: null } },
  select: {
    isDefault: true,
    workspace: { select: { id: true, name: true, slug: true } },
  },
} as const;

interface MembershipRow {
  isDefault: boolean;
  workspace: { id: string; name: string; slug: string };
}

function toWorkspaceSummaries(memberships: MembershipRow[]): WorkspaceSummary[] {
  return memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    isDefault: m.isDefault,
  }));
}

/** Whether this session may see (and switch into) every workspace, not just
 *  its own memberships — the same gate as GET /api/workspaces. */
function canAdministerWorkspaces(resolved: EffectivePermissions): boolean {
  return resolved.isSuperAdmin || resolved.permissions.includes('workspace:view');
}

/** Workspaces for the auth payload (feeds the sidebar switcher). Members see
 *  their memberships; workspace admins see every active workspace, so the
 *  switcher matches Settings → Workspaces. */
async function listWorkspaceSummaries(
  memberships: MembershipRow[],
  resolved: EffectivePermissions,
  db: PrismaClient,
): Promise<WorkspaceSummary[]> {
  if (!canAdministerWorkspaces(resolved)) return toWorkspaceSummaries(memberships);
  const defaults = new Map(memberships.map((m) => [m.workspace.id, m.isDefault]));
  const all = await db.workspace.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, slug: true },
  });
  return all.map((w) => ({ ...w, isDefault: defaults.get(w.id) ?? false }));
}

function pickActiveWorkspace(
  memberships: MembershipRow[],
  preferredWorkspaceId?: string,
): MembershipRow | null {
  if (preferredWorkspaceId) {
    const preferred = memberships.find((m) => m.workspace.id === preferredWorkspaceId);
    if (preferred) return preferred;
  }
  return memberships.find((m) => m.isDefault) ?? memberships[0] ?? null;
}

interface AuthUserSource {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  status: string;
  memberships: MembershipRow[];
}

interface EmployeeContext {
  id: string;
  firstName: string;
  lastName: string;
  departmentId: string | null;
  positionId: string | null;
  avatarUrl: string | null;
}

const EMPLOYEE_CONTEXT_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  departmentId: true,
  positionId: true,
  avatarUrl: true,
} as const;

async function toAuthUser(
  user: AuthUserSource,
  workspaceId: string | null,
  employee: EmployeeContext | null,
  resolved: EffectivePermissions,
  db: PrismaClient,
  tenantSlug: string,
): Promise<AuthUser> {
  const roleName = resolved.primaryRole?.name ?? '';
  const [firstFromName, ...restName] = (user.name ?? '').trim().split(/\s+/);

  // Position permissions are already merged into resolved.detailedPermissions
  // (see effectivePermissions.ts) — same precedence the RBAC admin
  // "Preview As" tool uses (roleService.previewEffective).
  const permissionRules = resolved.detailedPermissions;

  // Real, server-verified scope for leave approval — lets the frontend gate
  // the two-stage (manager/HR) approve buttons without guessing from the
  // flat `permissions` list, which doesn't carry scope.
  const leaveApprovalScope = resolved.isSuperAdmin
    ? 'all'
    : workspaceId
      ? await resolveWidestScope(user.id, workspaceId, 'leave', 'approve', db, resolved.detailedPermissions)
      : null;

  const [{ features, maxWorkspaces }, workspaceCount] = await Promise.all([
    fetchTenantPlan(tenantSlug),
    db.workspace.count({ where: { deletedAt: null } }),
  ]);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    firstName: employee?.firstName ?? firstFromName ?? '',
    lastName: employee?.lastName ?? restName.join(' '),
    role: resolved.primaryRole ? canonicalRole(roleName) : 'EMPLOYEE',
    roleName,
    roleId: resolved.primaryRole?.id ?? '',
    isSuperAdmin: resolved.isSuperAdmin,
    permissions: resolved.permissions,
    permissionRules,
    leaveApprovalScope,
    avatarUrl: user.avatarUrl ?? employee?.avatarUrl ?? null,
    employeeId: employee?.id ?? null,
    departmentId: employee?.departmentId ?? null,
    positionId: employee?.positionId ?? null,
    status: user.status,
    workspaceId,
    workspaces: await listWorkspaceSummaries(user.memberships, resolved, db),
    features,
    workspaceLimitReached: maxWorkspaces !== null && workspaceCount >= maxWorkspaces,
    maxWorkspaces,
  };
}

export class AuthService {
  // ── Access token ───────────────────────────────────────────────────────────

  generateToken(payload: JWTPayload): string {
    if (!config.jwtSecret) throw new Error('JWT secret is not configured');
    return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  }

  // ── Stateful refresh token (Session row stores sha256 hash, httpOnly cookie) ─

  /**
   * Issue a refresh token for a FRESH login. Single-session model: every prior
   * session (and its rotation lineage) is dropped, and a brand-new family is
   * started. Rotation-within-a-family goes through issueRotatedToken instead.
   */
  async createRefreshToken(
    userId: string,
    db: PrismaClient,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<string> {
    const raw = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addDays(new Date(), REFRESH_TOKEN_TTL_DAYS);

    // Fresh login invalidates any existing sessions for this user.
    await db.session.deleteMany({ where: { userId } });
    await db.session.create({
      data: {
        userId,
        token: tokenHash,
        familyId: crypto.randomUUID(),
        expiresAt,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      },
    });
    return raw;
  }

  /**
   * Issue the successor token during rotation: the caller has already marked the
   * predecessor rotated. The new token stays in the same family so a later
   * replay of any predecessor still trips reuse detection.
   */
  private async issueRotatedToken(
    userId: string,
    familyId: string,
    db: PrismaClient,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<string> {
    const raw = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(raw);
    const expiresAt = addDays(new Date(), REFRESH_TOKEN_TTL_DAYS);
    await db.session.create({
      data: {
        userId,
        token: tokenHash,
        familyId,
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
    preferredWorkspaceId?: string,
  ): Promise<{ token: string; rawRefreshToken: string }> {
    const tokenHash = hashToken(rawToken);
    const stored = await db.session.findUnique({ where: { token: tokenHash } });

    if (!stored) throw new Error('Invalid refresh token');

    // Reuse detection: a token that was already rotated to a successor is being
    // replayed. Either an attacker is using a stolen token after the legitimate
    // client rotated it, or vice-versa — we can't tell which, so we invalidate
    // the ENTIRE family (logs every holder out) and refuse. This is the whole
    // point of rotation: theft is contained to a single rotation cycle.
    if (stored.rotatedAt) {
      await db.session.deleteMany({ where: { familyId: stored.familyId } });
      throw new Error('Refresh token reuse detected — session revoked');
    }

    if (stored.expiresAt < new Date()) {
      await db.session.deleteMany({ where: { familyId: stored.familyId } });
      throw new Error('Refresh token expired');
    }

    const user = await db.user.findUnique({
      where: { id: stored.userId },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        memberships: MEMBERSHIP_INCLUDE,
      },
    });

    if (!user || user.deletedAt) throw new Error('User not found');
    if (user.status !== 'ACTIVE') throw new Error('Account is deactivated');

    const active = pickActiveWorkspace(user.memberships, preferredWorkspaceId);
    if (!active) throw new Error('No active workspace membership');

    const employeeRecord = await db.employee.findFirst({
      where: { userId: user.id, workspaceId: active.workspace.id },
      select: { deletedAt: true },
    });
    if (employeeRecord?.deletedAt) {
      throw new Error('Your employee account has been removed. Please contact your administrator for assistance.');
    }

    const resolved = await resolveEffectivePermissions(user.id, active.workspace.id, db);
    const newAccessToken = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: resolved.primaryRole?.id ?? '',
      tenantSlug,
      workspaceId: active.workspace.id,
    });

    // Mark the presented token rotated (keeps it around so a later replay is
    // caught above) and issue the successor in the same family.
    await db.session.update({ where: { token: tokenHash }, data: { rotatedAt: new Date() } });
    // Bound growth on long-lived sessions: drop this family's already-expired
    // rows (an expired token can't grant access, so its reuse signal no longer
    // matters). The whole family is still wiped on the next fresh login/logout.
    await db.session.deleteMany({ where: { familyId: stored.familyId, expiresAt: { lt: new Date() } } });
    const newRawRefresh = await this.issueRotatedToken(user.id, stored.familyId, db, {
      ipAddress: stored.ipAddress ?? undefined,
      userAgent: stored.userAgent ?? undefined,
    });
    return { token: newAccessToken, rawRefreshToken: newRawRefresh };
  }

  async revokeRefreshToken(rawToken: string, db: PrismaClient): Promise<void> {
    const tokenHash = hashToken(rawToken);
    // Logout kills the whole family (the active token plus any rotated
    // predecessors still lingering for reuse detection).
    const stored = await db.session.findUnique({ where: { token: tokenHash }, select: { familyId: true } });
    if (stored) {
      await db.session.deleteMany({ where: { familyId: stored.familyId } });
    }
  }

  async revokeAllUserTokens(userId: string, db: PrismaClient): Promise<void> {
    await db.session.deleteMany({ where: { userId } });
  }

  // ── Password reset ──────────────────────────────────────────────────────────

  /** Issue a single-use reset token for the account, if one exists. Returns the
   *  raw token + name for the email, or null when no active account matches — the
   *  caller emails on success and stays silent otherwise (no user enumeration).
   *  Only the sha256 hash is persisted; any prior outstanding tokens are burned. */
  async createPasswordResetToken(
    email: string,
    db: PrismaClient,
  ): Promise<{ rawToken: string; email: string; firstName: string } | null> {
    const user = await db.user.findFirst({
      where: { email: email.trim().toLowerCase(), deletedAt: null },
      select: { id: true, email: true, name: true },
    });
    if (!user) return null;

    const rawToken = crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MINUTES * 60_000);

    await db.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } });

    const firstName = (user.name ?? '').trim().split(' ')[0] || 'there';
    return { rawToken, email: user.email, firstName };
  }

  /** Consume a reset token: set the new password and revoke every session for
   *  the user (a stolen session can't outlive a password reset). Throws a 400 on
   *  an invalid / expired / already-used token. */
  async resetPasswordWithToken(rawToken: string, newPassword: string, db: PrismaClient): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, usedAt: true, expiresAt: true },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw Object.assign(new Error('This reset link is invalid or has expired'), { statusCode: 400 });
    }

    const passwordHash = await this.hashPassword(newPassword);
    await db.$transaction([
      db.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      db.session.deleteMany({ where: { userId: record.userId } }),
    ]);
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
        id: true,
        email: true,
        name: true,
        status: true,
        avatarUrl: true,
        passwordHash: true,
        deletedAt: true,
        memberships: MEMBERSHIP_INCLUDE,
      },
    });

    // Always run bcrypt to reduce user-enumeration via timing or missing-user short-circuit.
    const hashForCompare = user?.passwordHash ?? BCRYPT_TIMING_BASELINE_HASH;
    const valid = await this.verifyPassword(password, hashForCompare);
    if (!user || !valid || user.deletedAt) {
      throw new Error('Invalid email or password');
    }
    if (user.status !== 'ACTIVE') {
      throw new Error('Invalid email or password');
    }

    const active = pickActiveWorkspace(user.memberships);
    if (!active) throw new Error('No active workspace membership for this account');

    const employeeRecord = await db.employee.findFirst({
      where: { userId: user.id, workspaceId: active.workspace.id },
      select: { deletedAt: true },
    });
    if (employeeRecord?.deletedAt) {
      throw new Error('Your employee account has been removed. Please contact your administrator for assistance.');
    }

    const authResponse = await this.buildAuthResponse(user, active, tenantSlug, db);
    const rawRefreshToken = await this.createRefreshToken(user.id, db, meta);

    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    return { authResponse, rawRefreshToken };
  }

  // ── Workspace switching ────────────────────────────────────────────────────

  /** Re-scope the session to another workspace the user is a member of. */
  async switchWorkspace(
    userId: string,
    workspaceId: string,
    db: PrismaClient,
    tenantSlug: string,
  ): Promise<AuthResponse> {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        avatarUrl: true,
        deletedAt: true,
        memberships: MEMBERSHIP_INCLUDE,
      },
    });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') throw new Error('User not found');

    let target = user.memberships.find((m) => m.workspace.id === workspaceId);
    if (!target) {
      // Workspace admins can switch into any workspace they can see in
      // Settings → Workspaces, not just their memberships. Permissions are
      // resolved against the TARGET workspace, so only tenant-wide grants
      // (workspaceId = null assignments) carry over; entering enrolls them
      // as an active member so refresh/login keeps the session stable.
      const workspace = await db.workspace.findFirst({
        where: { id: workspaceId, deletedAt: null },
        select: { id: true, name: true, slug: true },
      });
      if (!workspace) throw new Error('Workspace not found');
      const resolved = await resolveEffectivePermissions(user.id, workspace.id, db);
      if (!canAdministerWorkspaces(resolved)) {
        throw new Error('You are not a member of this workspace');
      }
      await db.workspaceMembership.upsert({
        where: { userId_workspaceId: { userId: user.id, workspaceId: workspace.id } },
        create: { userId: user.id, workspaceId: workspace.id, status: 'ACTIVE', isDefault: false },
        update: { status: 'ACTIVE', deletedAt: null },
      });
      target = { isDefault: false, workspace };
    }

    const employeeRecord = await db.employee.findFirst({
      where: { userId: user.id, workspaceId: target.workspace.id },
      select: { deletedAt: true },
    });
    if (employeeRecord?.deletedAt) {
      throw new Error('Your employee account has been removed. Please contact your administrator for assistance.');
    }

    return this.buildAuthResponse(user, target, tenantSlug, db);
  }

  private async buildAuthResponse(
    user: AuthUserSource & { deletedAt?: Date | null },
    active: MembershipRow,
    tenantSlug: string,
    db: PrismaClient,
  ): Promise<AuthResponse> {
    const [resolved, employee] = await Promise.all([
      resolveEffectivePermissions(user.id, active.workspace.id, db),
      db.employee.findFirst({
        where: { userId: user.id, workspaceId: active.workspace.id, deletedAt: null },
        select: EMPLOYEE_CONTEXT_SELECT,
      }),
    ]);

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      roleId: resolved.primaryRole?.id ?? '',
      tenantSlug,
      workspaceId: active.workspace.id,
    });

    return { user: await toAuthUser(user, active.workspace.id, employee, resolved, db, tenantSlug), token };
  }

  // ── Profile ────────────────────────────────────────────────────────────────

  async getUserProfile(userId: string, workspaceId: string, db: PrismaClient, tenantSlug: string) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        avatarUrl: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: MEMBERSHIP_INCLUDE,
      },
    });
    if (!user) throw new Error('User not found');

    const [resolved, employee, placeholderOwner] = await Promise.all([
      resolveEffectivePermissions(userId, workspaceId, db),
      db.employee.findFirst({
        where: { userId, workspaceId, deletedAt: null },
        select: {
          ...EMPLOYEE_CONTEXT_SELECT,
          phone: true,
          address: true,
          bio: true,
          linkedinUrl: true,
          githubUrl: true,
          websiteUrl: true,
          jobTitle: true,
          employmentType: true,
          workingHours: true,
          status: true,
          startDate: true,
          location: true,
          dateOfBirth: true,
          emergencyContactName: true,
          emergencyContactPhone: true,
          emergencyContactRelation: true,
          bankAccountNumber: true,
          bankName: true,
          bankBranchCode: true,
          department: { select: { id: true, name: true } },
          position: { select: { id: true, name: true } },
          manager: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
      db.employee.count({ where: { userId, workspaceId, deletedAt: null, ...PLACEHOLDER_OWNER } }),
    ]);

    const authUser = await toAuthUser(user, workspaceId, employee, resolved, db, tenantSlug);
    return {
      ...authUser,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      isActive: user.status === 'ACTIVE',
      hireDate: employee?.startDate ?? null,
      phone: employee?.phone ?? null,
      address: employee?.address ?? null,
      bio: employee?.bio ?? null,
      linkedinUrl: employee?.linkedinUrl ?? null,
      githubUrl: employee?.githubUrl ?? null,
      websiteUrl: employee?.websiteUrl ?? null,
      dateOfBirth: employee?.dateOfBirth ?? null,
      emergencyContactName: employee?.emergencyContactName ?? null,
      emergencyContactPhone: employee?.emergencyContactPhone ?? null,
      emergencyContactRelation: employee?.emergencyContactRelation ?? null,
      bankAccountNumber: employee?.bankAccountNumber ?? null,
      bankName: employee?.bankName ?? null,
      bankBranchCode: employee?.bankBranchCode ?? null,
      workingHours: employee?.workingHours ?? null,
      location: employee?.location ?? null,
      department: employee?.department ?? null,
      manager: employee?.manager ?? null,
      position: employee?.position ? { id: employee.position.id, title: employee.position.name } : null,
      employmentType: employee?.employmentType ?? null,
      jobTitle: employee?.jobTitle ?? null,
      /** The admin login's stand-in record, left out of people pages until it has real details. */
      isPlaceholderOwner: placeholderOwner > 0,
    };
  }

  async updateUserProfile(
    userId: string,
    workspaceId: string,
    updateData: Record<string, unknown>,
    db: PrismaClient,
    tenantSlug: string,
  ) {
    // Identity fields live on User; everything HR-shaped lives on the
    // workspace-scoped Employee record.
    const allowedUser = ['name', 'avatarUrl'];
    const allowedEmployee = [
      'phone', 'address', 'bio', 'linkedinUrl', 'githubUrl', 'websiteUrl',
      'dateOfBirth',
      'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation',
      'bankAccountNumber', 'bankName', 'bankBranchCode',
    ];

    const userData = Object.fromEntries(
      Object.entries(updateData).filter(([k]) => allowedUser.includes(k)),
    );
    const employeeData = Object.fromEntries(
      Object.entries(updateData).filter(([k]) => allowedEmployee.includes(k)),
    );
    if (typeof employeeData.dateOfBirth === 'string') {
      employeeData.dateOfBirth = new Date(employeeData.dateOfBirth);
    }

    if (Object.keys(userData).length > 0) {
      await db.user.update({ where: { id: userId }, data: userData });
    }
    if (Object.keys(employeeData).length > 0) {
      await db.employee.updateMany({ where: { userId, workspaceId }, data: employeeData });
    }
    return this.getUserProfile(userId, workspaceId, db, tenantSlug);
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

  /** Admin/HR override — sets a user's password without knowing the current one. Revokes existing sessions, same as a self-service change. */
  async setPasswordForUser(targetUserId: string, newPassword: string, db: PrismaClient) {
    const user = await db.user.findUnique({ where: { id: targetUserId }, select: { id: true, deletedAt: true, status: true } });
    if (!user || user.deletedAt) throw new Error('User not found');
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      throw Object.assign(new Error('Password must be at least 8 characters'), { statusCode: 400 });
    }

    await db.user.update({
      where: { id: targetUserId },
      data: {
        passwordHash: await this.hashPassword(newPassword),
        // An INVITED account (employee created without a password) becomes
        // usable once an admin sets one — login only admits ACTIVE users, so
        // without this the employee could never sign in. A SUSPENDED account
        // stays suspended: setting a password is not a reactivation.
        ...(user.status === 'INVITED' ? { status: 'ACTIVE' as const } : {}),
      },
    });
    await this.revokeAllUserTokens(targetUserId, db);
    return { message: 'Password updated successfully' };
  }

  async verifyToken(token: string, db: PrismaClient): Promise<JWTPayload> {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: { status: true, deletedAt: true },
    });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new Error('Invalid or inactive user');
    }
    return decoded;
  }
}
