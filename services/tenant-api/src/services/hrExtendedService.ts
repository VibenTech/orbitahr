import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

/**
 * Per-employee legal/compliance document dossier (contracts, ID, visa, tax
 * forms…). Distinct from the general Document repository — see routes/documents.ts.
 * `viewerEmployeeId` is the acting employee's own Employee.id (null for a user
 * with no Employee record in this workspace, e.g. a platform-provisioned admin).
 */
export class EmployeeDocumentService {
  async list(
    viewerEmployeeId: string | null,
    viewerRole: string,
    queryEmployeeId: string | undefined,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown[]>> {
    const employeeId = queryEmployeeId ?? viewerEmployeeId ?? undefined;
    if (!employeeId) {
      return { success: false, message: 'employeeId is required' };
    }
    if (employeeId !== viewerEmployeeId) {
      if (viewerRole === 'ADMIN' || viewerRole === 'HR') {
        // may list any employee's documents
      } else if (viewerRole === 'MANAGER') {
        const target = await (db as any).employee.findFirst({
          where: { id: employeeId, workspaceId },
          select: { managerId: true },
        });
        if (target?.managerId !== viewerEmployeeId) {
          return { success: false, message: 'You can only view your own or your team documents' };
        }
      } else {
        return { success: false, message: 'You can only view your own documents' };
      }
    }
    const docs = await (db as any).employeeDocument.findMany({
      where: { employeeId, workspaceId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: { select: { id: true, name: true, email: true } } },
    });
    return { success: true, message: 'Documents', data: docs };
  }

  /** All legal documents across every employee — HR/Admin only, for the "Employee Documents" tab. */
  async listAll(workspaceId: string, db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const docs = await (db as any).employeeDocument.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, department: { select: { name: true } } } },
        uploadedBy: { select: { id: true, name: true, email: true } },
      },
    });
    return { success: true, message: 'Documents', data: docs };
  }

  async create(
    viewerId: string,
    viewerEmployeeId: string | null,
    viewerRole: string,
    workspaceId: string,
    data: {
      employeeId: string;
      category: string;
      title: string;
      fileUrl: string;
      objectKey?: string;
      mimeType?: string;
      sizeBytes?: number;
      expiryDate?: string;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    if (data.employeeId !== viewerEmployeeId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Only HR/Admin can upload documents for other employees' };
    }
    const employee = await (db as any).employee.findFirst({ where: { id: data.employeeId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!employee) return { success: false, message: 'Employee not found' };

    const doc = await (db as any).employeeDocument.create({
      data: {
        workspaceId,
        employeeId: data.employeeId,
        category: data.category,
        title: data.title,
        fileUrl: data.fileUrl,
        objectKey: data.objectKey ?? null,
        mimeType: data.mimeType ?? null,
        sizeBytes: data.sizeBytes ?? null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        uploadedById: viewerId,
      },
    });
    return { success: true, message: 'Document saved', data: doc };
  }

  async update(
    viewerRole: string,
    workspaceId: string,
    id: string,
    data: { category?: string; title?: string; expiryDate?: string | null; isVerified?: boolean },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    if (viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Only HR/Admin can update employee documents' };
    }
    const doc = await (db as any).employeeDocument.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!doc) return { success: false, message: 'Document not found' };

    const update: any = {};
    if (data.category !== undefined) update.category = data.category;
    if (data.title !== undefined) update.title = data.title;
    if (data.expiryDate !== undefined) update.expiryDate = data.expiryDate ? new Date(data.expiryDate) : null;
    if (data.isVerified !== undefined) update.isVerified = data.isVerified;

    const row = await (db as any).employeeDocument.update({ where: { id }, data: update });
    return { success: true, message: 'Document updated', data: row };
  }

  async delete(
    viewerEmployeeId: string | null,
    viewerRole: string,
    workspaceId: string,
    id: string,
    db: PrismaClient,
  ): Promise<ApiResponse<null>> {
    const doc = await (db as any).employeeDocument.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!doc) return { success: false, message: 'Document not found' };
    if (doc.employeeId !== viewerEmployeeId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Not allowed to delete this document' };
    }
    await (db as any).employeeDocument.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true, message: 'Document removed', data: null };
  }
}

export const employeeDocumentService = new EmployeeDocumentService();
