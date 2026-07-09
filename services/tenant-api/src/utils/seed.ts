// Dev/demo seed for a tenant database on the new schema.
// Idempotent — safe to run repeatedly against the same DB.
//
// Usage:  cd services/tenant-api && bun run db:seed
// Target: DATABASE_URL (falls back to TENANT_DEV_DATABASE_URL for local dev)

import { PrismaClient } from '@prisma/tenant-client';
import { buildSystemRoles, SUPER_ADMIN_ROLE_NAME, type SeedRole } from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';

if (!process.env.DATABASE_URL && process.env.TENANT_DEV_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TENANT_DEV_DATABASE_URL;
}

const prisma = new PrismaClient();

const TENANT_SLUG = process.env.TENANT_SLUG ?? 'dev';
const TENANT_NAME = process.env.TENANT_NAME ?? 'OrbitaHR Dev';
const DEMO_PASSWORD = 'password';

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', isBase: true },
  { code: 'EUR', name: 'Euro', symbol: '€', isBase: false },
  { code: 'GBP', name: 'British Pound', symbol: '£', isBase: false },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', isBase: false },
];

async function upsertRole(organizationId: string, roleDef: SeedRole): Promise<string> {
  let role = await prisma.role.findFirst({
    where: { organizationId, name: roleDef.name },
    select: { id: true },
  });
  if (!role) {
    role = await prisma.role.create({
      data: {
        organizationId,
        name: roleDef.name,
        description: roleDef.description,
        color: roleDef.color,
        isSystem: roleDef.isSystem,
      },
      select: { id: true },
    });
  }
  for (const p of roleDef.permissions) {
    await prisma.permission.upsert({
      where: { roleId_module_action: { roleId: role.id, module: p.module, action: p.action } },
      update: { scope: p.scope },
      create: { roleId: role.id, module: p.module, action: p.action, scope: p.scope },
    });
  }
  // Prune permissions that are no longer part of the catalog for this role
  await prisma.permission.deleteMany({
    where: {
      roleId: role.id,
      NOT: { OR: roleDef.permissions.map((p) => ({ module: p.module, action: p.action })) },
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
  console.log('🌱 Seeding tenant database (new schema)...');

  // ── Organization (exactly one row per tenant DB) ────────────────────────
  let organization = await prisma.organization.findFirst();
  if (!organization) {
    organization = await prisma.organization.create({
      data: { name: TENANT_NAME, slug: TENANT_SLUG },
    });
  }
  console.log(`✅ Organization: ${organization.name} (${organization.slug})`);

  // ── Roles + permissions ─────────────────────────────────────────────────
  const roleIdsByName = new Map<string, string>();
  for (const roleDef of buildSystemRoles()) {
    roleIdsByName.set(roleDef.name, await upsertRole(organization.id, roleDef));
  }
  console.log(`✅ Roles: ${[...roleIdsByName.keys()].join(', ')}`);

  // ── Departments ─────────────────────────────────────────────────────────
  const departmentIdsByName = new Map<string, string>();
  for (const name of ['Engineering', 'HR', 'Finance', 'Operations']) {
    let dept = await prisma.department.findFirst({
      where: { organizationId: organization.id, name },
      select: { id: true },
    });
    if (!dept) {
      dept = await prisma.department.create({
        data: { organizationId: organization.id, name },
        select: { id: true },
      });
    }
    departmentIdsByName.set(name, dept.id);
  }
  console.log('✅ Departments seeded');

  // ── Office ──────────────────────────────────────────────────────────────
  const officeCount = await prisma.office.count();
  if (officeCount === 0) {
    await prisma.office.create({
      data: {
        organizationId: organization.id,
        name: 'Headquarters',
        city: 'Karachi',
        country: 'Pakistan',
        timezone: 'Asia/Karachi',
      },
    });
  }

  // ── Currencies ──────────────────────────────────────────────────────────
  for (const c of CURRENCIES) {
    await prisma.currency.upsert({
      where: { organizationId_code: { organizationId: organization.id, code: c.code } },
      update: { name: c.name, symbol: c.symbol, isBase: c.isBase },
      create: { organizationId: organization.id, ...c },
    });
  }
  console.log('✅ Currencies seeded');

  // ── Users + employees + role assignments ────────────────────────────────
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const employeeIdsByEmail = new Map<string, string>();

  for (const spec of DEMO_USERS) {
    const roleId = roleIdsByName.get(spec.roleName);
    if (!roleId) throw new Error(`Role not seeded: ${spec.roleName}`);

    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, status: 'active', passwordHash },
      create: {
        organizationId: organization.id,
        email: spec.email,
        passwordHash,
        name: spec.name,
        status: 'active',
      },
    });

    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: user.id, roleId } },
      update: {},
      create: { userId: user.id, roleId },
    });

    const managerEmployeeId = spec.managerEmail
      ? employeeIdsByEmail.get(spec.managerEmail)
      : undefined;

    const employee = await prisma.employee.upsert({
      where: { userId: user.id },
      update: {
        firstName: spec.firstName,
        lastName: spec.lastName,
        jobTitle: spec.jobTitle,
        departmentId: departmentIdsByName.get(spec.departmentName),
        departmentName: spec.departmentName,
        managerId: managerEmployeeId ?? null,
      },
      create: {
        organizationId: organization.id,
        userId: user.id,
        firstName: spec.firstName,
        lastName: spec.lastName,
        email: spec.email,
        jobTitle: spec.jobTitle,
        departmentId: departmentIdsByName.get(spec.departmentName),
        departmentName: spec.departmentName,
        managerId: managerEmployeeId,
        status: 'active',
        startDate: new Date('2025-01-06'),
      },
    });
    employeeIdsByEmail.set(spec.email, employee.id);
  }
  console.log('✅ Users + employees seeded');

  // ── Sample holidays ─────────────────────────────────────────────────────
  const holidayCount = await prisma.holiday.count();
  if (holidayCount === 0) {
    await prisma.holiday.createMany({
      data: [
        { organizationId: organization.id, name: 'New Year', date: new Date('2026-01-01'), type: 'public' },
        { organizationId: organization.id, name: 'Independence Day', date: new Date('2026-08-14'), type: 'public' },
      ],
    });
  }

  // ── Demo dashboard content ──────────────────────────────────────────
  // Birthdays within the next 30 days (year part is irrelevant for birthdays)
  const today = new Date();
  const dobIn = (daysFromNow: number, yearsOld: number) => {
    const d = new Date(today.getTime() + daysFromNow * 86_400_000);
    return new Date(d.getFullYear() - yearsOld, d.getMonth(), d.getDate());
  };
  await prisma.user.update({ where: { email: 'hr@orbitahr.app' }, data: { dateOfBirth: dobIn(5, 31) } });
  await prisma.user.update({ where: { email: 'employee@orbitahr.app' }, data: { dateOfBirth: dobIn(12, 27) } });

  // Today's attendance: admin + employee present, hr late, manager on approved leave
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const at = (h: number, m: number) => new Date(dayStart.getTime() + (h * 60 + m) * 60_000);
  const attendanceSpecs: Array<{ email: string; status: string; checkIn: [number, number] }> = [
    { email: 'admin@orbitahr.app', status: 'present', checkIn: [8, 55] },
    { email: 'hr@orbitahr.app', status: 'late', checkIn: [9, 40] },
    { email: 'employee@orbitahr.app', status: 'present', checkIn: [9, 2] },
  ];
  for (const spec of attendanceSpecs) {
    const employeeId = employeeIdsByEmail.get(spec.email);
    if (!employeeId) continue;
    await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date: dayStart } },
      update: { status: spec.status },
      create: {
        organizationId: organization.id,
        employeeId,
        date: dayStart,
        status: spec.status,
        checkIn: at(spec.checkIn[0], spec.checkIn[1]),
        source: 'web',
        isLate: spec.status === 'late',
      },
    });
  }

  const managerEmployeeId = employeeIdsByEmail.get('manager@orbitahr.app');
  const employeeEmployeeId = employeeIdsByEmail.get('employee@orbitahr.app');
  if (managerEmployeeId && (await prisma.leaveRequest.count({ where: { employeeId: managerEmployeeId } })) === 0) {
    await prisma.leaveRequest.create({
      data: {
        organizationId: organization.id,
        employeeId: managerEmployeeId,
        type: 'annual',
        startDate: dayStart,
        endDate: new Date(dayStart.getTime() + 86_400_000),
        days: 2,
        status: 'approved',
        approverName: 'Alex Admin',
        reason: 'Family time',
      },
    });
  }
  // One pending request so the approvals KPI has something to show
  if (employeeEmployeeId && (await prisma.leaveRequest.count({ where: { employeeId: employeeEmployeeId, status: 'pending' } })) === 0) {
    await prisma.leaveRequest.create({
      data: {
        organizationId: organization.id,
        employeeId: employeeEmployeeId,
        type: 'annual',
        startDate: new Date(dayStart.getTime() + 7 * 86_400_000),
        endDate: new Date(dayStart.getTime() + 9 * 86_400_000),
        days: 3,
        status: 'pending',
        reason: 'Short trip',
      },
    });
  }

  // Latest payroll run + a published announcement
  if ((await prisma.payrollRun.count()) === 0) {
    await prisma.payrollRun.create({
      data: {
        organizationId: organization.id,
        period: today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        status: 'draft',
        runDate: new Date(today.getFullYear(), today.getMonth(), 28),
        employeeCount: DEMO_USERS.length,
      },
    });
  }
  if ((await prisma.announcement.count()) === 0) {
    await prisma.announcement.create({
      data: {
        organizationId: organization.id,
        title: 'Welcome to the new OrbitaHR',
        category: 'news',
        body: 'The new dashboard is live — panels are configurable per role under Settings → Configure panels.',
        status: 'published',
        authorName: 'Alex Admin',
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
