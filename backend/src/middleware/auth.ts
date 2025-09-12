import type{ Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { UserRole ,type JWTPayload} from '../types';
import prisma from '../config/database';

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
        companyId: string;
      };
    }
  }
}

export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required',
      });
    }

    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        companyId: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or inactive user',
      });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Authentication error',
    });
  }
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
      });
    }

    next();
  };
};

export const requireAdmin = requireRole([UserRole.ADMIN]);
export const requireManager = requireRole([UserRole.ADMIN, UserRole.MANAGER]);
export const requireManagerOrAdmin = requireRole([UserRole.ADMIN, UserRole.MANAGER]);
export const requireHR = requireRole([UserRole.ADMIN, UserRole.HR]);
export const requireEmployee = requireRole([UserRole.ADMIN, UserRole.MANAGER, UserRole.HR, UserRole.EMPLOYEE]);
export const requireAnyRole = requireRole([UserRole.ADMIN, UserRole.MANAGER, UserRole.HR, UserRole.EMPLOYEE]);

// Company isolation middleware - ensures users can only access data from their company
export const requireSameCompany = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }

  // For routes that have companyId in params or body
  const companyId = req.params.companyId || req.body.companyId;
  
  if (companyId && companyId !== req.user.companyId) {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Different company',
    });
  }

  next();
};

// Department access control - managers can only access their department
export const requireDepartmentAccess = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }

  // Admin can access all departments
  if (req.user.role === UserRole.ADMIN) {
    return next();
  }

  // For routes that have departmentId in params or body
  const departmentId = req.params.departmentId || req.body.departmentId;
  
  if (departmentId) {
    // Get user's department
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { departmentId: true },
    });

    if (user?.departmentId !== departmentId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Different department',
      });
    }
  }

  next();
};

// Self-access or manager access - users can access their own data or managers can access their team's data
export const requireSelfOrManagerAccess = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }

  const targetUserId = req.params.userId || req.params.id;
  
  if (!targetUserId) {
    return next();
  }

  // Users can always access their own data
  if (req.user.id === targetUserId) {
    return next();
  }

  // Admin can access all users
  if (req.user.role === UserRole.ADMIN) {
    return next();
  }

  // HR can access all users in their company
  if (req.user.role === UserRole.HR) {
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { companyId: true },
    });

    if (targetUser?.companyId === req.user.companyId) {
      return next();
    }
  }

  // Managers can access their team members
  if (req.user.role === UserRole.MANAGER) {
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { managerId: true, companyId: true },
    });

    if (targetUser?.managerId === req.user.id && targetUser.companyId === req.user.companyId) {
      return next();
    }
  }

  return res.status(403).json({
    success: false,
    message: 'Access denied: Insufficient permissions',
  });
};
