import type { Request, Response } from 'express';
import crypto from 'crypto';
import { AuthService } from '../services/authService';
import { auditService } from '../services/auditService';
import { config } from '../config/server';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { emailService } from '../services/emailService';

const authService = new AuthService();

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_OPTS = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'strict' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/api/auth',
};

function getSlug(req: Request): string {
  const slugHeader = req.headers['x-tenant-slug'];
  const slug = Array.isArray(slugHeader) ? slugHeader[0] : slugHeader;
  return slug || req.tenant?.slug || '';
}

function getFrontendUrl(req: Request): string {
  return config.frontendUrl || `${req.protocol}://${req.hostname}`;
}

export class GuestInviteController {
  // POST /api/projects/:id/invite-guest
  async inviteGuest(req: Request, res: Response): Promise<void> {
    try {
      const projectIdRaw = req.params['id'];
      if (!projectIdRaw || typeof projectIdRaw !== 'string') {
        res.status(400).json(errorResponse('Project ID is required'));
        return;
      }
      const projectId = projectIdRaw;

      const { email, projectRole } = req.body;
      if (!email || typeof email !== 'string') {
        res.status(400).json(errorResponse('Guest email is required'));
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const db = getDb(req);

      // Verify project exists
      const project = await db.project.findUnique({
        where: { id: projectId },
        select: { id: true, name: true },
      });

      if (!project) {
        res.status(404).json(errorResponse('Project not found'));
        return;
      }

      // Check if user is already a member of the project
      const existingMember = await db.projectUser.findFirst({
        where: {
          projectId,
          user: {
            email: cleanEmail,
          },
        },
      });

      if (existingMember) {
        res.status(400).json(errorResponse('User is already a member of this project'));
        return;
      }

      // Check if an active invite already exists for this email on this project
      const existingInvite = await db.projectInvite.findFirst({
        where: {
          projectId,
          email: cleanEmail,
          expiresAt: { gte: new Date() },
        },
      });

      if (existingInvite) {
        res.status(400).json(errorResponse('An active invitation has already been sent to this email address'));
        return;
      }

      // Generate invitation token
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days expiry

      await db.projectInvite.create({
        data: {
          email: cleanEmail,
          projectId,
          projectRole: projectRole || 'VIEWER',
          token: tokenHash,
          invitedById: req.user!.userId,
          expiresAt,
        },
      });

      // Send guest invitation email
      const workspaceSlug = getSlug(req);
      const inviteUrl = `${getFrontendUrl(req)}/join?token=${rawToken}&tenant=${workspaceSlug}`;

      await emailService.sendProjectGuestInvite(cleanEmail, project.name, inviteUrl, 7);

      // Log audit
      auditService.log(db, auditService.fromReq(req), 'INVITE_SENT', 'Project', projectId)
        .catch((err) => console.warn('[audit] log failed:', err));

      res.status(201).json({
        success: true,
        message: 'Guest invitation sent successfully',
      });
    } catch (error) {
      res.status(500).json(errorResponse(error instanceof Error ? error.message : 'Failed to invite guest'));
    }
  }

  // POST /api/auth/accept-guest-invite
  async acceptGuestInvite(req: Request, res: Response): Promise<void> {
    try {
      const { token, newPassword, firstName, lastName, phone, address } = req.body;

      if (!token) {
        res.status(400).json(errorResponse('Invitation token is required'));
        return;
      }

      if (!newPassword || newPassword.length < 8) {
        res.status(400).json(errorResponse('Password must be at least 8 characters long'));
        return;
      }

      const db = getDb(req);
      const tenantSlug = getSlug(req);

      const { authResponse, rawRefreshToken } = await authService.acceptGuestInvite(
        token,
        newPassword,
        { firstName, lastName, phone, address },
        db,
        tenantSlug,
      );

      // Set cookie and response
      res.cookie(REFRESH_COOKIE, rawRefreshToken, REFRESH_COOKIE_OPTS);
      res.json({
        success: true,
        message: 'Guest registration completed successfully',
        data: authResponse,
      });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to accept invitation'));
    }
  }

  // DELETE /api/projects/:id/invites/:inviteId
  async revokeInvite(req: Request, res: Response): Promise<void> {
    try {
      const projectIdRaw = req.params['id'];
      const inviteIdRaw = req.params['inviteId'];

      if (!projectIdRaw || typeof projectIdRaw !== 'string' || !inviteIdRaw || typeof inviteIdRaw !== 'string') {
        res.status(400).json(errorResponse('Project ID and Invite ID are required'));
        return;
      }

      const projectId = projectIdRaw;
      const inviteId = inviteIdRaw;
      const db = getDb(req);

      const invite = await db.projectInvite.findUnique({
        where: { id: inviteId },
      });

      if (!invite || invite.projectId !== projectId) {
        res.status(404).json(errorResponse('Invitation not found in this project'));
        return;
      }

      await db.projectInvite.delete({
        where: { id: inviteId },
      });

      res.json({
        success: true,
        message: 'Guest invitation revoked successfully',
      });
    } catch (error) {
      res.status(500).json(errorResponse(error instanceof Error ? error.message : 'Failed to revoke invitation'));
    }
  }
}

