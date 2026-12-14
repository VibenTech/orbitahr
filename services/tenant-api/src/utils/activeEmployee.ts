import type { PrismaClient } from '@prisma/tenant-client';

/**
 * For things handed to someone going forward (equipment, benefits, shifts): the
 * employee must exist in this workspace and must not have left. Backdated
 * records such as attendance deliberately don't use this — a leaver's last days
 * still have to be entered.
 */
export async function assertStillEmployed(employeeId: string, workspaceId: string, db: PrismaClient): Promise<void> {
  const employee = await db.employee.findFirst({
    where: { id: employeeId, workspaceId, deletedAt: null },
    select: { status: true, firstName: true, lastName: true },
  });
  if (!employee) throw new Error('Employee not found');
  if (employee.status === 'TERMINATED') throw new Error(`${employee.firstName} ${employee.lastName} has left the company`);
}
