import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/**
 * Audiences an announcement can be addressed to: "all", "managers" (anyone with
 * a direct report), or a department by name. "eng" is what the form saved for
 * Engineering before it listed the workspace's own departments.
 */
const EVERYONE = 'all';
const MANAGERS = 'managers';
const LEGACY_DEPARTMENT_CODES: Record<string, string> = { eng: 'engineering' };

/** Every audience value that includes this person, lowercased. */
export async function audiencesOf(
  reader: { employeeId: string | null; departmentId: string | null },
  workspaceId: string,
  db: PrismaClient,
): Promise<string[]> {
  const [report, department] = await Promise.all([
    reader.employeeId
      ? db.employee.findFirst({ where: { workspaceId, managerId: reader.employeeId, deletedAt: null, status: { not: 'TERMINATED' } }, select: { id: true } })
      : null,
    reader.departmentId ? db.department.findFirst({ where: { id: reader.departmentId, workspaceId }, select: { name: true } }) : null,
  ]);
  const audiences = [EVERYONE];
  if (report) audiences.push(MANAGERS);
  if (department) {
    const name = department.name.toLowerCase();
    audiences.push(name, ...Object.keys(LEGACY_DEPARTMENT_CODES).filter((code) => LEGACY_DEPARTMENT_CODES[code] === name));
  }
  return audiences;
}

/** The active members an audience value addresses. */
export function membersOfAudience(audience: string, workspaceId: string): Prisma.UserWhereInput {
  const members: Prisma.UserWhereInput = { memberships: { some: { workspaceId, status: 'ACTIVE', deletedAt: null } } };
  const value = audience.trim().toLowerCase();
  if (!value || value === EVERYONE) return members;
  const inWorkspace = { workspaceId, deletedAt: null };
  if (value === MANAGERS) {
    return { ...members, employees: { some: { ...inWorkspace, subordinates: { some: { deletedAt: null, status: { not: 'TERMINATED' } } } } } };
  }
  const department = { name: { equals: LEGACY_DEPARTMENT_CODES[value] ?? value, mode: 'insensitive' as const } };
  return { ...members, employees: { some: { ...inWorkspace, department } } };
}
