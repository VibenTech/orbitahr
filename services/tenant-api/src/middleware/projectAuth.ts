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

      const { role, userId } = req.user;

      // Admins bypass project-level membership checks
      if (role === UserRole.ADMIN) {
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

      // If the ID represents a Task instead of a Project, look up the parent projectId
      const taskRecord = await db.task.findUnique({
        where: { id: projectId.trim() },
        select: { projectId: true },
      });
      if (taskRecord) {
        projectId = taskRecord.projectId;
      }

      const membership = await db.projectUser.findUnique({
        where: {
          projectId_userId: {
            projectId: projectId.trim(),
            userId,
          },
        },
      });

      // Managers bypass membership checks only for internal projects (guests cannot bypass)
      if (!membership && role === UserRole.MANAGER) {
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
        // Default to MEMBER level mapped as COLLABORATOR for backward compatibility
        const currentRole = membership.role.toUpperCase() === 'MEMBER' ? 'COLLABORATOR' : membership.role.toUpperCase();
        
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
