import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

/** Models in schema but missing from checked-in `@prisma/tenant-client` until `prisma generate` succeeds. */
function xdb(db: PrismaClient): any {
  return db;
}

export class EmployeeDocumentService {
  async list(
    viewerId: string,
    viewerRole: string,
    queryUserId: string | undefined,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown[]>> {
    let userId = queryUserId ?? viewerId;
    if (userId !== viewerId) {
      if (viewerRole === 'ADMIN' || viewerRole === 'HR') {
        // may list any user's documents
      } else if (viewerRole === 'MANAGER') {
        const target = await xdb(db).user.findUnique({
          where: { id: userId },
          select: { managerId: true },
        });
        if (target?.managerId !== viewerId) {
          return { success: false, message: 'You can only view your own or your team documents' };
        }
      } else {
        return { success: false, message: 'You can only view your own documents' };
      }
    }
    const docs = await xdb(db).employeeDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
    return { success: true, message: 'Documents', data: docs };
  }

  async create(
    viewerId: string,
    viewerRole: string,
    data: {
      userId: string;
      category: string;
      title: string;
      fileUrl: string;
      objectKey?: string;
      mimeType?: string;
      sizeBytes?: number;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    if (data.userId !== viewerId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Only HR/Admin can upload documents for other users' };
    }
    const doc = await xdb(db).employeeDocument.create({
      data: {
        userId: data.userId,
        category: data.category,
        title: data.title,
        fileUrl: data.fileUrl,
        objectKey: data.objectKey ?? null,
        mimeType: data.mimeType ?? null,
        sizeBytes: data.sizeBytes ?? null,
        uploadedById: viewerId,
      },
    });
    return { success: true, message: 'Document saved', data: doc };
  }

  async delete(viewerId: string, viewerRole: string, id: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const doc = await xdb(db).employeeDocument.findUnique({ where: { id } });
    if (!doc) return { success: false, message: 'Document not found' };
    if (doc.userId !== viewerId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Not allowed to delete this document' };
    }
    await xdb(db).employeeDocument.delete({ where: { id } });
    return { success: true, message: 'Document removed', data: null };
  }
}
