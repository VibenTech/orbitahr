import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Team roster — read-only view combining Employee + User + current
   RoleAssignment + Position for the active workspace. Powers the
   "Team & Roles" settings page (who's on the team, their position,
   their assigned RBAC role). Kept separate from employeeService (which
   serves the full Employees module) to avoid touching its query shape.
──────────────────────────────────────────────────────────────────── */

const TEAM_EMPLOYEE_INCLUDE = {
  position: { select: { id: true, name: true } },
} satisfies Prisma.EmployeeInclude;

type TeamEmployee = Prisma.EmployeeGetPayload<{ include: typeof TEAM_EMPLOYEE_INCLUDE }>;

export interface TeamMemberRow {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  avatarUrl: string | null;
  jobTitle: string;
  positionId: string | null;
  position: string | null;
  roleId: string | null;
  roleName: string | null;
  roleColor: string | null;
  isOrgWide: boolean;
  status: string;
}

function toStatusToken(status: string): string {
  return status.toLowerCase().replace(/_/g, '-');
}

export class TeamService {
  async listMembers(workspaceId: string, db: PrismaClient): Promise<TeamMemberRow[]> {
    const employees: TeamEmployee[] = await db.employee.findMany({
      where: { workspaceId, deletedAt: null },
      include: TEAM_EMPLOYEE_INCLUDE,
      orderBy: { firstName: 'asc' },
    });

    const userIds = employees.map((e) => e.userId).filter((id): id is string => !!id);
    const assignments = userIds.length
      ? await db.roleAssignment.findMany({
          where: { userId: { in: userIds }, OR: [{ workspaceId }, { workspaceId: null }] },
          select: { userId: true, workspaceId: true, role: { select: { id: true, name: true, color: true } } },
        })
      : [];

    const roleByUser = new Map<string, { id: string; name: string; color: string; isOrgWide: boolean }>();
    for (const a of assignments) {
      const existing = roleByUser.get(a.userId);
      // Workspace-scoped assignment always wins over an org-wide one.
      if (!existing || a.workspaceId === workspaceId) {
        roleByUser.set(a.userId, {
          id: a.role.id,
          name: a.role.name,
          color: a.role.color,
          isOrgWide: a.workspaceId === null,
        });
      }
    }

    return employees.map((e) => {
      const role = e.userId ? (roleByUser.get(e.userId) ?? null) : null;
      return {
        id: e.id,
        userId: e.userId,
        name: `${e.firstName} ${e.lastName}`.trim(),
        email: e.email,
        avatarUrl: e.avatarUrl,
        jobTitle: e.jobTitle,
        positionId: e.positionId,
        position: e.position?.name ?? null,
        roleId: role?.id ?? null,
        roleName: role?.name ?? null,
        roleColor: role?.color ?? null,
        isOrgWide: role?.isOrgWide ?? false,
        status: toStatusToken(e.status),
      };
    });
  }
}

export const teamService = new TeamService();
