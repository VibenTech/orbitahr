import { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import { AttendanceRulesService } from '../services/attendanceRulesService';
import { seedCurrencies } from './currencies';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Seed the company's available currencies (USD enabled + default)
  await seedCurrencies(prisma);
  console.log('✅ Currencies seeded');

  // Create default attendance rules for the company
  const attendanceRulesService = new AttendanceRulesService();
  const defaultRules = attendanceRulesService.getDefaultRules();
  await prisma.attendanceRules.upsert({
    where: { id: 'att-rules-default' },
    update: {},
    create: {
      ...defaultRules
    } as any
  });
  console.log('✅ Attendance rules created for company');

  // Create positions
  const positions = await Promise.all([
    prisma.position.upsert({
      where: { id: 'pos-admin' },
      update: {},
      create: {
        id: 'pos-admin',
        title: 'System Administrator',
        description: 'System Administrator and IT Management',
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-manager' },
      update: {},
      create: {
        id: 'pos-manager',
        title: 'Sales Manager',
        description: 'Sales Team Management',
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-hr' },
      update: {},
      create: {
        id: 'pos-hr',
        title: 'HR Specialist',
        description: 'Human Resources Specialist',
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-employee' },
      update: {},
      create: {
        id: 'pos-employee',
        title: 'Software Developer',
        description: 'Software Development and Engineering',
      },
    }),
  ]);
  console.log('✅ Positions created');

  // Create departments
  const departments = await Promise.all([
    prisma.department.upsert({
      where: { id: 'dept-it' },
      update: {},
      create: {
        id: 'dept-it',
        name: 'Information Technology',
        description: 'IT and Software Development',
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-hr' },
      update: {},
      create: {
        id: 'dept-hr',
        name: 'Human Resources',
        description: 'Human Resources and People Operations',
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-sales' },
      update: {},
      create: {
        id: 'dept-sales',
        name: 'Sales',
        description: 'Sales and Business Development',
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-marketing' },
      update: {},
      create: {
        id: 'dept-marketing',
        name: 'Marketing',
        description: 'Marketing and Communications',
      },
    }),
  ]);

  console.log('✅ Departments created:', departments.length);

  const systemRoles = await prisma.role.findMany({
    where: { name: { in: ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'] } },
    select: { id: true, name: true },
  });
  const roleIdByName = Object.fromEntries(systemRoles.map((r) => [r.name, r.id])) as Record<
    string,
    string
  >;

  const adminRoleId = roleIdByName['ADMIN'];
  if (adminRoleId) {
    const allPermissions = await prisma.permission.findMany({ select: { id: true } });
    await prisma.rolePermission.createMany({
      data: allPermissions.map((p) => ({ roleId: adminRoleId, permissionId: p.id })),
      skipDuplicates: true,
    });
    console.log('✅ ADMIN role granted all permissions');
  }

  // Hash password
  const hashedPassword = await bcrypt.hash('password', 12);

  // Create users
  const users = await Promise.all([
    // Admin user
    prisma.user.upsert({
      where: { email: 'admin@orbitahr.app' },
      update: { roleId: roleIdByName['ADMIN'] },
      create: {
        email: 'admin@orbitahr.app',
        password: hashedPassword,
        firstName: 'John',
        lastName: 'Admin',
        roleId: roleIdByName['ADMIN'],
        departmentId: departments[0].id, // IT
        positionId: positions[0].id, // System Administrator
        basicSalary: 120000,
        phone: '+1-555-0001',
        address: '123 Admin St, Tech City, TC 12345',
      },
    }),
    // Manager user
    prisma.user.upsert({
      where: { email: 'manager@orbitahr.app' },
      update: { roleId: roleIdByName['MANAGER'] },
      create: {
        email: 'manager@orbitahr.app',
        password: hashedPassword,
        firstName: 'Sarah',
        lastName: 'Manager',
        roleId: roleIdByName['MANAGER'],
        departmentId: departments[2].id, // Sales
        positionId: positions[1].id, // Sales Manager
        basicSalary: 95000,
        phone: '+1-555-0002',
        address: '456 Manager Ave, Tech City, TC 12345',
      },
    }),
    // HR user
    prisma.user.upsert({
      where: { email: 'hr@orbitahr.app' },
      update: { roleId: roleIdByName['HR'] },
      create: {
        email: 'hr@orbitahr.app',
        password: hashedPassword,
        firstName: 'Emily',
        lastName: 'HR',
        roleId: roleIdByName['HR'],
        departmentId: departments[1].id, // HR
        positionId: positions[2].id, // HR Specialist
        basicSalary: 75000,
        phone: '+1-555-0003',
        address: '789 HR Blvd, Tech City, TC 12345',
      },
    }),
    // Employee user
    prisma.user.upsert({
      where: { email: 'employee@orbitahr.app' },
      update: { roleId: roleIdByName['EMPLOYEE'] },
      create: {
        email: 'employee@orbitahr.app',
        password: hashedPassword,
        firstName: 'Mike',
        lastName: 'Employee',
        roleId: roleIdByName['EMPLOYEE'],
        departmentId: departments[0].id, // IT
        positionId: positions[3].id, // Software Developer
        basicSalary: 80000,
        phone: '+1-555-0004',
        address: '321 Employee Rd, Tech City, TC 12345',
      },
    }),
  ]);

  console.log('✅ Users created:', users.length);

  // Get current year for leave balances and payroll
  const currentYear = new Date().getFullYear();

  // Update employee to have manager
  await prisma.user.update({
    where: { email: 'employee@orbitahr.app' },
    data: { managerId: users[0].id }, // Admin as manager
  });

  // Sample projects / tasks (fixed ids — safe to re-run seed)
  const projects = await Promise.all([
    prisma.project.upsert({
      where: { id: 'proj-website-redesign' },
      update: {},
      create: {
        id: 'proj-website-redesign',
        name: 'Website Redesign',
        description: 'Complete redesign of company website',
        departmentId: departments[0].id,
        createdById: users[0].id,
        budget: 50000,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-06-30'),
      },
    }),
    prisma.project.upsert({
      where: { id: 'proj-sales-campaign' },
      update: {},
      create: {
        id: 'proj-sales-campaign',
        name: 'Sales Campaign Q1',
        description: 'Q1 sales campaign and lead generation',
        departmentId: departments[2].id,
        createdById: users[1].id,
        budget: 25000,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-03-31'),
      },
    }),
  ]);

  console.log('✅ Projects created:', projects.length);

  const tasks = await Promise.all([
    prisma.task.upsert({
      where: { id: 'task-homepage-design' },
      update: {},
      create: {
        id: 'task-homepage-design',
        title: 'Design new homepage',
        description: 'Create wireframes and mockups for new homepage',
        projectId: projects[0].id,
        createdById: users[0].id,
        dueDate: new Date('2024-02-15'),
      },
    }),
    prisma.task.upsert({
      where: { id: 'task-responsive-design' },
      update: {},
      create: {
        id: 'task-responsive-design',
        title: 'Implement responsive design',
        description: 'Make the website responsive for mobile devices',
        projectId: projects[0].id,
        createdById: users[0].id,
        dueDate: new Date('2024-03-01'),
      },
    }),
  ]);

  console.log('✅ Tasks created:', tasks.length);

  await Promise.all([
    prisma.taskUser.upsert({
      where: { taskId_userId: { taskId: tasks[0].id, userId: users[3].id } },
      update: {},
      create: { taskId: tasks[0].id, userId: users[3].id },
    }),
    prisma.taskUser.upsert({
      where: { taskId_userId: { taskId: tasks[1].id, userId: users[3].id } },
      update: {},
      create: { taskId: tasks[1].id, userId: users[3].id },
    }),
  ]);

  console.log('✅ Task assignments created');

  const today = new Date();
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const attendanceSeed = (
    userId: string,
    checkInHour: number,
    checkInMin: number,
    checkOut?: { hour: number; min: number },
  ) =>
    prisma.attendance.upsert({
      where: { userId_date: { userId, date: todayDate } },
      update: {},
      create: {
        userId,
        date: todayDate,
        checkIn: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
          checkInHour,
          checkInMin,
        ),
        ...(checkOut
          ? {
              checkOut: new Date(
                today.getFullYear(),
                today.getMonth(),
                today.getDate(),
                checkOut.hour,
                checkOut.min,
              ),
            }
          : {}),
        status: 'PRESENT',
      },
    });

  await Promise.all([
    attendanceSeed(users[0].id, 9, 0, { hour: 17, min: 0 }),
    attendanceSeed(users[1].id, 8, 30, { hour: 17, min: 30 }),
    attendanceSeed(users[2].id, 9, 15),
    attendanceSeed(users[3].id, 9, 5, { hour: 18, min: 0 }),
  ]);

  console.log('✅ Attendance records created');

  const currentMonth = new Date().getMonth() + 1;

  const payrollSeed = (
    userId: string,
    baseSalary: number,
    allowances: number,
    deductions: number,
    netSalary: number,
  ) =>
    prisma.payroll.upsert({
      where: {
        userId_month_year: { userId, month: currentMonth, year: currentYear },
      },
      update: {},
      create: {
        userId,
        month: currentMonth,
        year: currentYear,
        baseSalary,
        allowances,
        deductions,
        netSalary,
        status: 'PROCESSED',
        payDate: new Date(),
      },
    });

  await Promise.all([
    payrollSeed(users[0].id, 10000, 2000, 1500, 10500),
    payrollSeed(users[1].id, 7916.67, 1500, 1200, 8216.67),
    payrollSeed(users[2].id, 6250, 1000, 900, 6350),
    payrollSeed(users[3].id, 6666.67, 1200, 1000, 6866.67),
  ]);

  console.log('✅ Payroll records created');

  // Create leave types
  const leaveTypes = await Promise.all([
    prisma.leaveType.upsert({
      where: { id: 'leave-annual' },
      update: {},
      create: {
        id: 'leave-annual',
        name: 'Annual Leave',
        description: 'Annual vacation leave',
        maxDaysPerYear: 21,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-sick' },
      update: {},
      create: {
        id: 'leave-sick',
        name: 'Sick Leave',
        description: 'Medical and health-related leave',
        maxDaysPerYear: 10,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-casual' },
      update: {},
      create: {
        id: 'leave-casual',
        name: 'Casual Leave',
        description: 'Personal and casual leave',
        maxDaysPerYear: 7,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-emergency' },
      update: {},
      create: {
        id: 'leave-emergency',
        name: 'Emergency Leave',
        description: 'Emergency and urgent personal matters',
        maxDaysPerYear: 5,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-maternity' },
      update: {},
      create: {
        id: 'leave-maternity',
        name: 'Maternity Leave',
        description: 'Maternity leave for new mothers',
        maxDaysPerYear: 90,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-paternity' },
      update: {},
      create: {
        id: 'leave-paternity',
        name: 'Paternity Leave',
        description: 'Paternity leave for new fathers',
        maxDaysPerYear: 14,
        isPaid: true,
        requiresApproval: true,
      },
    }),
    prisma.leaveType.upsert({
      where: { id: 'leave-compensatory' },
      update: {},
      create: {
        id: 'leave-compensatory',
        name: 'Compensatory Leave',
        description: 'Compensatory leave for overtime work',
        maxDaysPerYear: 10,
        isPaid: true,
        requiresApproval: true,
      },
    }),
  ]);
  console.log('✅ Leave types created');

  // Create employee leave balances for all users
  const employeeLeaveBalances = [];

  for (const user of users) {
    for (const leaveType of leaveTypes) {
      employeeLeaveBalances.push({
        userId: user.id,
        leaveTypeId: leaveType.id,
        year: currentYear,
        totalDays: leaveType.maxDaysPerYear,
        usedDays: 0,
        remainingDays: leaveType.maxDaysPerYear,
        isActive: true
      });
    }
  }

  // Create all employee leave balances
  await prisma.employeeLeaveBalance.createMany({
    data: employeeLeaveBalances,
    skipDuplicates: true
  });

  console.log('✅ Employee leave balances created for all users');

  // Seed policy documents (global) and employee vault documents
  const adminUser = users[0];
  const hrUser = users[2];
  const employeeUser = users[3];

  await prisma.employeeDocument.createMany({
    data: [
      {
        userId: adminUser.id,
        category: 'POLICY',
        title: 'Employee handbook.pdf',
        fileUrl: '/mock-files/handbook.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1548231,
        uploadedById: adminUser.id,
      },
      {
        userId: adminUser.id,
        category: 'POLICY',
        title: 'Parental leave policy.pdf',
        fileUrl: '/mock-files/parental-leave.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 421045,
        uploadedById: hrUser.id,
      },
      {
        userId: adminUser.id,
        category: 'POLICY',
        title: 'Expense policy.pdf',
        fileUrl: '/mock-files/expense-policy.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 815234,
        uploadedById: adminUser.id,
      },
      {
        userId: adminUser.id,
        category: 'POLICY',
        title: 'Code of conduct.pdf',
        fileUrl: '/mock-files/code-of-conduct.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1205342,
        uploadedById: adminUser.id,
      },
      // Vault documents for employee@orbitahr.app
      {
        userId: employeeUser.id,
        category: 'OFFER_LETTER',
        title: 'Offer Letter - Mike Employee.pdf',
        fileUrl: '/mock-files/offer-letter.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 254812,
        uploadedById: hrUser.id,
      },
      {
        userId: employeeUser.id,
        category: 'NDA',
        title: 'Signed NDA.pdf',
        fileUrl: '/mock-files/nda.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 120532,
        uploadedById: employeeUser.id,
      },
    ],
    skipDuplicates: true,
  });
  console.log('✅ Employee documents seeded');

  console.log('🎉 Database seeding completed successfully!');
  if (process.env['NODE_ENV'] !== 'production') {
    console.log('\n📋 Demo Accounts:');
    console.log('Admin: admin@orbitahr.app / password');
    console.log('Manager: manager@orbitahr.app / password');
    console.log('HR: hr@orbitahr.app / password');
    console.log('Employee: employee@orbitahr.app / password');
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
