import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '../types';
import { getDb } from '../utils/getDb';

export const requireProjectAccess = (minimumRole?: 'VIEWER' | 'COMMENTER' | 'COLLABORATOR' | 'OWNER') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }

      const { role, userId, isSuperAdmin, workspaceId } = req.user;

      // Super admins and Workspace Admins bypass project-level membership checks
      if (isSuperAdmin || role === UserRole.ADMIN) {
        next();
        return;
      }

      // Resolve the project ID from params, body, or query
      let projectId = req.params['id'] || req.params['projectId'] || req.body?.projectId || req.query?.projectId;
      if (typeof projectId !== 'string' || !projectId.trim()) {
        res.status(400).json({ success: false, message: 'Project ID is required' });
        return;
      }

      const db = getDb(req);
      const targetProjectId = projectId.trim();

      // Look up the project and verify workspace boundary
      const project = await db.project.findFirst({
        where: {
          id: targetProjectId,
          deletedAt: null,
          ...(workspaceId ? { workspaceId } : {}),
        },
        select: {
          id: true,
          client: true,
          workspaceId: true,
        },
      });

      if (!project) {
        res.status(404).json({ success: false, message: 'Project not found' });
        return;
      }

      // Look up the employee record for this user in the workspace
      const employee = await db.employee.findFirst({
        where: {
          userId,
          deletedAt: null,
          ...(workspaceId ? { workspaceId: project.workspaceId } : {}),
        },
        select: { id: true },
      });

      const membership = employee
        ? await db.projectMember.findUnique({
            where: {
              projectId_employeeId: {
                projectId: project.id,
                employeeId: employee.id,
              },
            },
          })
        : null;

      // Managers bypass membership checks only for internal projects (no external client set)
      const isInternalProject = !project.client || project.client.trim() === '';
      if (!membership && role === UserRole.MANAGER && isInternalProject) {
        next();
        return;
      }

      if (!membership) {
        res.status(403).json({ success: false, message: 'Access denied: You are not a member of this project' });
        return;
      }

      // Check access roles if specified
      if (minimumRole) {
        const rolesOrder = ['VIEWER', 'COMMENTER', 'COLLABORATOR', 'OWNER'];
        const currentRole = membership.roleInProject.toUpperCase() === 'MEMBER'
          ? 'COLLABORATOR'
          : membership.roleInProject.toUpperCase();
        
        const userRoleOrder = rolesOrder.indexOf(currentRole);
        const minRoleOrder = rolesOrder.indexOf(minimumRole.toUpperCase());

        if (userRoleOrder < minRoleOrder) {
          res.status(403).json({ success: false, message: 'Access denied: Insufficient project permission level' });
          return;
        }
      }

      next();
    } catch (error) {
      res.status(500).json({ success: false, message: 'Authorization error checking project access' });
    }
  };
};

