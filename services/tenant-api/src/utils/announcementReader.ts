import type { Request } from 'express';
import type { AnnouncementReader } from '../services/announcementService';
import { getDb } from './getDb';
import { resolveWidestScope } from './permissionScope';

/** The signed-in user as an announcement reader. */
export async function announcementReader(req: Request): Promise<AnnouncementReader> {
  const user = req.user!;
  const base = { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, userId: user.userId };
  if (user.isSuperAdmin) return { ...base, canManage: true };
  const grants = await Promise.all(
    ['create', 'edit', 'approve'].map((action) => resolveWidestScope(user.userId, user.workspaceId!, 'announcements', action, getDb(req))),
  );
  return { ...base, canManage: grants.some(Boolean) };
}
