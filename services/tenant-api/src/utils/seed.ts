// Dev/demo seed for a tenant database on the enterprise schema
// (TenantConfig singleton + Workspace + WorkspaceMembership + RBAC v2).
// Idempotent — safe to run repeatedly against the same DB.
//
// Usage:  cd services/tenant-api && bun run db:seed
// Target: DATABASE_URL (falls back to TENANT_DEV_DATABASE_URL for local dev)

import { PrismaClient, type PermissionAction, type PermissionScope } from '@prisma/tenant-client';
import { buildSystemRoles, SUPER_ADMIN_ROLE_NAME, type SeedRole } from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';

if (!process.env.DATABASE_URL && process.env.TENANT_DEV_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TENANT_DEV_DATABASE_URL;
}

const prisma = new PrismaClient();

const TENANT_SLUG = process.env.TENANT_SLUG ?? 'dev';
const TENANT_NAME = process.env.TENANT_NAME ?? 'OrbitaHR Dev';
const WORKSPACE_SLUG = 'main';
const WORKSPACE_NAME = 'Main Workspace';
const DEMO_PASSWORD = 'password';

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', isBase: true },
  { code: 'EUR', name: 'Euro', symbol: '€', isBase: false },
  { code: 'GBP', name: 'British Pound', symbol: '£', isBase: false },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', isBase: false },
];

// ── Catalog → schema enum mapping ─────────────────────────────────────────
// The shared seed catalog still speaks lowercase ('view', 'own'|'team'|'all');
// the new schema stores enums. 'all' maps to WORKSPACE for regular roles —
// the Super Admin role gets ALL (and bypasses checks anyway).

function toAction(action: string): PermissionAction {
  return action.toUpperCase() as PermissionAction;
}

function toScope(scope: string, roleName: string): PermissionScope {
  if (scope === 'own') return 'OWN';
  if (scope === 'team') return 'TEAM';
  return roleName === SUPER_ADMIN_ROLE_NAME ? 'ALL' : 'WORKSPACE';
}

async function upsertRole(roleDef: SeedRole): Promise<string> {
  // System roles are ORGANIZATION-kind (workspaceId null → org-wide).
  let role = await prisma.role.findFirst({
    where: { workspaceId: null, name: roleDef.name },
    select: { id: true },
  });
  if (!role) {
    role = await prisma.role.create({
      data: {
        name: roleDef.name,
        kind: 'ORGANIZATION',
        description: roleDef.description,
        color: roleDef.color,
        isSystem: roleDef.isSystem,
      },
      select: { id: true },
    });
  }
  for (const p of roleDef.permissions) {
    const action = toAction(p.action);
    await prisma.permission.upsert({
      where: { roleId_module_action: { roleId: role.id, module: p.module, action } },
      update: { scope: toScope(p.scope, roleDef.name) },
      create: {
        roleId: role.id,
        module: p.module,
        action,
        scope: toScope(p.scope, roleDef.name),
      },
    });
  }
  // Prune permissions that are no longer part of the catalog for this role
  await prisma.permission.deleteMany({
    where: {
      roleId: role.id,
      NOT: {
        OR: roleDef.permissions.map((p) => ({ module: p.module, action: toAction(p.action) })),
      },
    },
  });
  return role.id;
}

interface DemoUserSpec {
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  roleName: string;
  jobTitle: string;
  departmentName: string;
  /** email of the manager's user (must be seeded earlier in the list) */
  managerEmail?: string;
}

const DEMO_USERS: DemoUserSpec[] = [
  {
    email: 'admin@orbitahr.app',
    name: 'Alex Admin',
    firstName: 'Alex',
    lastName: 'Admin',
    roleName: SUPER_ADMIN_ROLE_NAME,
    jobTitle: 'System Administrator',
    departmentName: 'Operations',
  },
  {
    email: 'hr@orbitahr.app',
    name: 'Hannah Reyes',
    firstName: 'Hannah',
    lastName: 'Reyes',
    roleName: 'HR Manager',
    jobTitle: 'HR Specialist',
    departmentName: 'HR',
  },
  {
    email: 'manager@orbitahr.app',
    name: 'Marcus Lee',
    firstName: 'Marcus',
    lastName: 'Lee',
    roleName: 'People Manager',
    jobTitle: 'Engineering Manager',
    departmentName: 'Engineering',
  },
  {
    email: 'employee@orbitahr.app',
    name: 'Emma Jones',
    firstName: 'Emma',
    lastName: 'Jones',
    roleName: 'Employee',
    jobTitle: 'Software Engineer',
    departmentName: 'Engineering',
    managerEmail: 'manager@orbitahr.app',
  },
];

async function main() {
  console.log('🌱 Seeding tenant database (enterprise schema)...');

  // ── TenantConfig (singleton, id = 1) ──────────────────────────────────
  await prisma.tenantConfig.upsert({
    where: { id: 1 },
    update: { name: TENANT_NAME, slug: TENANT_SLUG },
    create: { id: 1, name: TENANT_NAME, slug: TENANT_SLUG },
  });
  console.log(`✅ TenantConfig: ${TENANT_NAME} (${TENANT_SLUG})`);

  // ── Default workspace ─────────────────────────────────────────────────
  const workspace = await prisma.workspace.upsert({
    where: { slug: WORKSPACE_SLUG },
    update: { name: WORKSPACE_NAME, isDefault: true },
    create: { slug: WORKSPACE_SLUG, name: WORKSPACE_NAME, isDefault: true },
  });
  console.log(`✅ Workspace: ${workspace.name} (${workspace.slug})`);

  // ── Roles + permissions (org-wide system roles) ───────────────────────
  const roleIdsByName = new Map<string, string>();
  for (const roleDef of buildSystemRoles()) {
    roleIdsByName.set(roleDef.name, await upsertRole(roleDef));
  }
  console.log(`✅ Roles: ${[...roleIdsByName.keys()].join(', ')}`);

  // ── Departments ───────────────────────────────────────────────────────
  const departmentIdsByName = new Map<string, string>();
  for (const name of ['Engineering', 'HR', 'Finance', 'Operations']) {
    const dept = await prisma.department.upsert({
      where: { workspaceId_name: { workspaceId: workspace.id, name } },
      update: {},
      create: { workspaceId: workspace.id, name },
      select: { id: true },
    });
    departmentIdsByName.set(name, dept.id);
  }
  console.log('✅ Departments seeded');

  // ── Office ────────────────────────────────────────────────────────────
  await prisma.office.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Headquarters' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'Headquarters',
      city: 'Karachi',
      country: 'Pakistan',
      timezone: 'Asia/Karachi',
    },
  });

  // ── Currencies (tenant-global master data) ────────────────────────────
  for (const c of CURRENCIES) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: { name: c.name, symbol: c.symbol, isBase: c.isBase },
      create: c,
    });
  }
  console.log('✅ Currencies seeded');

  // ── Leave types (master data — rules live on LeavePolicy) ─────────────
  const annualLeave = await prisma.leaveType.upsert({
    where: { code: 'annual' },
    update: {},
    create: { code: 'annual', name: 'Annual Leave', isPaid: true, color: 'blue', sortOrder: 1 },
  });
  await prisma.leaveType.upsert({
    where: { code: 'sick' },
    update: {},
    create: { code: 'sick', name: 'Sick Leave', isPaid: true, color: 'red', sortOrder: 2 },
  });
  const annualPolicyExists = await prisma.leavePolicy.findFirst({
    where: { leaveTypeId: annualLeave.id, workspaceId: null, isActive: true },
    select: { id: true },
  });
  if (!annualPolicyExists) {
    await prisma.leavePolicy.create({
      data: {
        leaveTypeId: annualLeave.id,
        name: 'Annual Leave Policy',
        accrualBasis: 'MONTHLY',
        accrualRate: 2.08,
        carryOverLimit: 5,
        advanceNoticeDays: 7,
      },
    });
  }
  console.log('✅ Leave types + default policy seeded');

  // ── Users + memberships + employees + role assignments ────────────────
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const employeeIdsByEmail = new Map<string, string>();

  for (const spec of DEMO_USERS) {
    const roleId = roleIdsByName.get(spec.roleName);
    if (!roleId) throw new Error(`Role not seeded: ${spec.roleName}`);

    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, status: 'ACTIVE', passwordHash },
      create: {
        email: spec.email,
        passwordHash,
        name: spec.name,
        status: 'ACTIVE',
      },
    });

    const membership = await prisma.workspaceMembership.upsert({
      where: { userId_workspaceId: { userId: user.id, workspaceId: workspace.id } },
      update: { status: 'ACTIVE', isDefault: true },
      create: { userId: user.id, workspaceId: workspace.id, status: 'ACTIVE', isDefault: true },
    });

    // Org-wide assignment (workspaceId null) — compound unique with null
    // can't be upserted, so find-then-create.
    const existingAssignment = await prisma.roleAssignment.findFirst({
      where: { userId: user.id, roleId, workspaceId: null },
      select: { id: true },
    });
    if (!existingAssignment) {
      await prisma.roleAssignment.create({ data: { userId: user.id, roleId } });
    }

    const managerEmployeeId = spec.managerEmail
      ? employeeIdsByEmail.get(spec.managerEmail)
      : undefined;

    const employee = await prisma.employee.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
      update: {
        firstName: spec.firstName,
        lastName: spec.lastName,
        jobTitle: spec.jobTitle,
        departmentId: departmentIdsByName.get(spec.departmentName),
        managerId: managerEmployeeId ?? null,
        membershipId: membership.id,
      },
      create: {
        workspaceId: workspace.id,
        userId: user.id,
        membershipId: membership.id,
        firstName: spec.firstName,
        lastName: spec.lastName,
        email: spec.email,
        jobTitle: spec.jobTitle,
        departmentId: departmentIdsByName.get(spec.departmentName),
        managerId: managerEmployeeId,
        status: 'ACTIVE',
        startDate: new Date('2025-01-06'),
      },
    });
    employeeIdsByEmail.set(spec.email, employee.id);
  }
  // Permission caches may be stale after role re-seeding
  await prisma.effectivePermissionCache.deleteMany({});
  console.log('✅ Users + memberships + employees seeded');

  // ── Sample holidays ───────────────────────────────────────────────────
  const holidayCount = await prisma.holiday.count({ where: { workspaceId: workspace.id } });
  if (holidayCount === 0) {
    await prisma.holiday.createMany({
      data: [
        { workspaceId: workspace.id, name: 'New Year', date: new Date('2026-01-01'), type: 'PUBLIC' },
        { workspaceId: workspace.id, name: 'Independence Day', date: new Date('2026-08-14'), type: 'PUBLIC' },
      ],
    });
  }

  // ── Demo dashboard content ────────────────────────────────────────────
  // Birthdays within the next 30 days (year part is irrelevant for birthdays)
  const today = new Date();
  const dobIn = (daysFromNow: number, yearsOld: number) => {
    const d = new Date(today.getTime() + daysFromNow * 86_400_000);
    return new Date(Date.UTC(d.getFullYear() - yearsOld, d.getMonth(), d.getDate()));
  };
  await prisma.employee.updateMany({
    where: { workspaceId: workspace.id, email: 'hr@orbitahr.app' },
    data: { dateOfBirth: dobIn(5, 31) },
  });
  await prisma.employee.updateMany({
    where: { workspaceId: workspace.id, email: 'employee@orbitahr.app' },
    data: { dateOfBirth: dobIn(12, 27) },
  });

  // Today's attendance: admin + employee present, hr late, manager on approved leave
  const dayStart = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const at = (h: number, m: number) => new Date(dayStart.getTime() + (h * 60 + m) * 60_000);
  const attendanceSpecs: Array<{ email: string; status: 'PRESENT' | 'LATE'; checkIn: [number, number] }> = [
    { email: 'admin@orbitahr.app', status: 'PRESENT', checkIn: [8, 55] },
    { email: 'hr@orbitahr.app', status: 'LATE', checkIn: [9, 40] },
    { email: 'employee@orbitahr.app', status: 'PRESENT', checkIn: [9, 2] },
  ];
  for (const spec of attendanceSpecs) {
    const employeeId = employeeIdsByEmail.get(spec.email);
    if (!employeeId) continue;
    await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date: dayStart } },
      update: { status: spec.status },
      create: {
        workspaceId: workspace.id,
        employeeId,
        date: dayStart,
        status: spec.status,
        checkIn: at(spec.checkIn[0], spec.checkIn[1]),
        source: 'WEB',
        isLate: spec.status === 'LATE',
      },
    });
  }

  const managerEmployeeId = employeeIdsByEmail.get('manager@orbitahr.app');
  const employeeEmployeeId = employeeIdsByEmail.get('employee@orbitahr.app');
  if (managerEmployeeId && (await prisma.leaveRequest.count({ where: { employeeId: managerEmployeeId } })) === 0) {
    await prisma.leaveRequest.create({
      data: {
        workspaceId: workspace.id,
        employeeId: managerEmployeeId,
        leaveTypeId: annualLeave.id,
        startDate: dayStart,
        endDate: new Date(dayStart.getTime() + 86_400_000),
        days: 2,
        status: 'APPROVED',
        reason: 'Family time',
      },
    });
  }
  // One pending request so the approvals KPI has something to show
  if (employeeEmployeeId && (await prisma.leaveRequest.count({ where: { employeeId: employeeEmployeeId, status: 'PENDING' } })) === 0) {
    await prisma.leaveRequest.create({
      data: {
        workspaceId: workspace.id,
        employeeId: employeeEmployeeId,
        leaveTypeId: annualLeave.id,
        startDate: new Date(dayStart.getTime() + 7 * 86_400_000),
        endDate: new Date(dayStart.getTime() + 9 * 86_400_000),
        days: 3,
        status: 'PENDING',
        reason: 'Short trip',
      },
    });
  }

  // Latest payroll run + a published announcement
  if ((await prisma.payrollRun.count({ where: { workspaceId: workspace.id } })) === 0) {
    await prisma.payrollRun.create({
      data: {
        workspaceId: workspace.id,
        period: today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        status: 'DRAFT',
        runDate: new Date(today.getFullYear(), today.getMonth(), 28),
        employeeCount: DEMO_USERS.length,
      },
    });
  }
  if ((await prisma.announcement.count({ where: { workspaceId: workspace.id } })) === 0) {
    await prisma.announcement.create({
      data: {
        workspaceId: workspace.id,
        title: 'Welcome to the new OrbitaHR',
        category: 'news',
        body: 'The new dashboard is live — panels are configurable per role under Settings → Configure panels.',
        status: 'PUBLISHED',
        pinToTop: true,
      },
    });
  }
  console.log('✅ Demo dashboard data seeded');

  console.log('\n🎉 Seeding complete. Demo logins (password for all: "password"):');
  for (const spec of DEMO_USERS) {
    console.log(`   ${spec.roleName.padEnd(14)} ${spec.email}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
