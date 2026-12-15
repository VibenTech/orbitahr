import type { Request } from 'express';
import type { Prisma } from '@prisma/tenant-client';
import { getDb } from './getDb';
import { resolveWidestScope, type PermissionScope } from './permissionScope';

/* Which company documents someone can reach. A document's owner is who its
   `document:<action>` scope is measured against; sharing and being asked to
   sign are separate ways in, and only ever grant reading. */

export interface DocumentViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

/** The caller's widest `document:<action>` scope; 'own' when none is configured. */
export async function documentViewer(req: Request, action: string): Promise<DocumentViewer> {
  const user = req.user!;
  const scope = user.isSuperAdmin ? 'all' : await resolveWidestScope(user.userId, user.workspaceId!, 'document', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

/** Documents owned by the people in the viewer's scope — what they may change or delete. */
export function documentsInScope(viewer: DocumentViewer): Prisma.DocumentWhereInput {
  if (viewer.scope === 'all') return {};
  const self = viewer.employeeId ?? '__none__';
  if (viewer.scope === 'department') {
    return { OR: [{ ownerEmployeeId: self }, { owner: { departmentId: viewer.departmentId ?? '__none__' } }] };
  }
  if (viewer.scope === 'team') return { OR: [{ ownerEmployeeId: self }, { owner: { managerId: self } }] };
  return { ownerEmployeeId: self };
}

/** The above, plus documents shared with the viewer or waiting for their signature — what they may read. */
export function visibleDocuments(viewer: DocumentViewer): Prisma.DocumentWhereInput {
  if (viewer.scope === 'all') return {};
  const self = viewer.employeeId ?? '__none__';
  return {
    OR: [
      documentsInScope(viewer),
      { signerEmployeeId: self },
      { visibility: { in: ['WORKSPACE', 'ORGANIZATION'] } },
      // "Team" is the owner's department and the people who report to the owner.
      {
        visibility: 'TEAM',
        OR: [
          { owner: { departmentId: viewer.departmentId ?? '__none__' } },
          { owner: { subordinates: { some: { id: self } } } },
        ],
      },
    ],
  };
}

/**
 * Documents whose signature request the viewer may follow: their own files and signatures, and
 * those of people in scope. Someone reading a shared document isn't told who else has yet to sign it.
 */
export function signatureRequestsInScope(viewer: DocumentViewer): Prisma.DocumentWhereInput {
  if (viewer.scope === 'all') return {};
  const self = viewer.employeeId ?? '__none__';
  const signers: Prisma.DocumentWhereInput[] = [{ signerEmployeeId: self }, { uploadedByEmployeeId: self }];
  if (viewer.scope === 'department') signers.push({ signer: { departmentId: viewer.departmentId ?? '__none__' } });
  if (viewer.scope === 'team') signers.push({ signer: { managerId: self } });
  return { OR: [documentsInScope(viewer), ...signers] };
}
