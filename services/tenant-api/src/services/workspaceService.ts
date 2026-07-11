import type { PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Workspace service — creates additional workspaces within a tenant.
   System roles (Role.workspaceId === null) are org-wide by design (see
   packages/shared-types/src/rbacSeed.ts), so a new workspace needs no
   role/permission seeding of its own — existing org-wide RoleAssignments
   apply automatically via the `OR: [{workspaceId: null}, {workspaceId}]`
   pattern used throughout the service layer. Creating a workspace only
   needs the Workspace row itself plus a membership for the creator.
──────────────────────────────────────────────────────────────────── */

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  timezone?: string;
}

export interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  timezone: string | null;
  isDefault: boolean;
  createdAt: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '');
  return base || 'workspace';
}

export class WorkspaceService {
  async create(input: CreateWorkspaceInput, actingUserId: string, db: PrismaClient): Promise<WorkspaceRow> {
    const name = input.name?.trim();
    if (!name) throw new Error('Workspace name is required');
    if (name.length > 100) throw new Error('Workspace name must be 100 characters or fewer');

    const base = slugify(name);
    let slug = base;
    let suffix = 2;
    // Slugs are globally unique — loop until a free one is found.
    while (await db.workspace.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${base}-${suffix++}`;
    }

    const workspace = await db.workspace.create({
      data: {
        name,
        slug,
        description: input.description?.trim() || null,
        timezone: input.timezone?.trim() || null,
        isDefault: false,
      },
    });

    await db.workspaceMembership.create({
      data: {
        userId: actingUserId,
        workspaceId: workspace.id,
        status: 'ACTIVE',
        isDefault: false,
      },
    });

    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description,
      timezone: workspace.timezone,
      isDefault: workspace.isDefault,
      createdAt: workspace.createdAt.toISOString(),
    };
  }
}

export const workspaceService = new WorkspaceService();
