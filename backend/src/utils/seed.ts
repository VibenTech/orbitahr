import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { AttendanceRulesService } from '../services/attendanceRulesService';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Create company
  const company = await prisma.company.upsert({
    where: { email: 'admin@worksyncpro.com' },
    update: {},
    create: {
      name: 'WorkSyncPro Inc.',
      email: 'admin@worksyncpro.com',
      phone: '+1-555-0123',
      address: '123 Business St, Tech City, TC 12345',
      website: 'https://worksyncpro.com',
    },
  });

  console.log('✅ Company created:', company.name);

  // Create default attendance rules for the company
  const attendanceRulesService = new AttendanceRulesService();
  const defaultRules = attendanceRulesService.getDefaultRules();
  await prisma.attendanceRules.upsert({
    where: { companyId: company.id },
    update: {},
    create: {
      companyId: company.id,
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
        companyId: company.id,
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-manager' },
      update: {},
      create: {
        id: 'pos-manager',
        title: 'Sales Manager',
        description: 'Sales Team Management',
        companyId: company.id,
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-hr' },
      update: {},
      create: {
        id: 'pos-hr',
        title: 'HR Specialist',
        description: 'Human Resources Specialist',
        companyId: company.id,
      },
    }),
    prisma.position.upsert({
      where: { id: 'pos-employee' },
      update: {},
      create: {
        id: 'pos-employee',
        title: 'Software Developer',
        description: 'Software Development and Engineering',
        companyId: company.id,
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
        companyId: company.id,
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-hr' },
      update: {},
      create: {
        id: 'dept-hr',
        name: 'Human Resources',
        description: 'Human Resources and People Operations',
        companyId: company.id,
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-sales' },
      update: {},
      create: {
        id: 'dept-sales',
        name: 'Sales',
        description: 'Sales and Business Development',
        companyId: company.id,
      },
    }),
    prisma.department.upsert({
      where: { id: 'dept-marketing' },
      update: {},
      create: {
        id: 'dept-marketing',
        name: 'Marketing',
        description: 'Marketing and Communications',
        companyId: company.id,
      },
    }),
  ]);

  console.log('✅ Departments created:', departments.length);

  // Hash password
  const hashedPassword = await bcrypt.hash('password', 12);

  // Create users
  const users = await Promise.all([
    // Admin user
    prisma.user.upsert({
      where: { email: 'admin@worksyncpro.com' },
      update: {},
      create: {
        email: 'admin@worksyncpro.com',
        password: hashedPassword,
        firstName: 'John',
        lastName: 'Admin',
        role: UserRole.ADMIN,
        companyId: company.id,
        departmentId: departments[0].id, // IT
        positionId: positions[0].id, // System Administrator
        basicSalary: 120000,
        phone: '+1-555-0001',
        address: '123 Admin St, Tech City, TC 12345',
      },
    }),
    // Manager user
    prisma.user.upsert({
      where: { email: 'manager@worksyncpro.com' },
      update: {},
      create: {
        email: 'manager@worksyncpro.com',
        password: hashedPassword,
        firstName: 'Sarah',
        lastName: 'Manager',
        role: UserRole.MANAGER,
        companyId: company.id,
        departmentId: departments[2].id, // Sales
        positionId: positions[1].id, // Sales Manager
        basicSalary: 95000,
        phone: '+1-555-0002',
        address: '456 Manager Ave, Tech City, TC 12345',
      },
    }),
    // HR user
    prisma.user.upsert({
      where: { email: 'hr@worksyncpro.com' },
      update: {},
      create: {
        email: 'hr@worksyncpro.com',
        password: hashedPassword,
        firstName: 'Emily',
        lastName: 'HR',
        role: UserRole.HR,
        companyId: company.id,
        departmentId: departments[1].id, // HR
        positionId: positions[2].id, // HR Specialist
        basicSalary: 75000,
        phone: '+1-555-0003',
        address: '789 HR Blvd, Tech City, TC 12345',
      },
    }),
    // Employee user
    prisma.user.upsert({
      where: { email: 'employee@worksyncpro.com' },
      update: {},
      create: {
        email: 'employee@worksyncpro.com',
        password: hashedPassword,
        firstName: 'Mike',
        lastName: 'Employee',
        role: UserRole.EMPLOYEE,
        companyId: company.id,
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
    where: { email: 'employee@worksyncpro.com' },
    data: { managerId: users[0].id }, // Admin as manager
  });

  // Create some sample projects
  const projects = await Promise.all([
    prisma.project.create({
      data: {
        name: 'Website Redesign',
        description: 'Complete redesign of company website',
        companyId: company.id,
        departmentId: departments[0].id, // IT
        createdById: users[0].id, // Admin
        budget: 50000,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-06-30'),
      },
    }),
    prisma.project.create({
      data: {
        name: 'Sales Campaign Q1',
        description: 'Q1 sales campaign and lead generation',
        companyId: company.id,
        departmentId: departments[2].id, // Sales
        createdById: users[1].id, // Manager
        budget: 25000,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-03-31'),
      },
    }),
  ]);

  console.log('✅ Projects created:', projects.length);

  // Create some sample tasks
  const tasks = await Promise.all([
    prisma.task.create({
      data: {
        title: 'Design new homepage',
        description: 'Create wireframes and mockups for new homepage',
        projectId: projects[0].id,
        createdById: users[0].id,
        dueDate: new Date('2024-02-15'),
      },
    }),
    prisma.task.create({
      data: {
        title: 'Implement responsive design',
        description: 'Make the website responsive for mobile devices',
        projectId: projects[0].id,
        createdById: users[0].id,
        dueDate: new Date('2024-03-01'),
      },
    }),
  ]);

  console.log('✅ Tasks created:', tasks.length);

  // Assign tasks to users
  await Promise.all([
    prisma.taskUser.create({
      data: {
        taskId: tasks[0].id,
        userId: users[3].id, // Employee
      },
    }),
    prisma.taskUser.create({
      data: {
        taskId: tasks[1].id,
        userId: users[3].id, // Employee
      },
    }),
  ]);

  console.log('✅ Task assignments created');

  // Create some sample attendance records
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  await Promise.all([
    prisma.attendance.create({
      data: {
        userId: users[0].id,
        date: today,
        checkIn: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 0),
        checkOut: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 17, 0),
        status: 'PRESENT',
      },
    }),
    prisma.attendance.create({
      data: {
        userId: users[1].id,
        date: today,
        checkIn: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 30),
        checkOut: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 17, 30),
        status: 'PRESENT',
      },
    }),
    prisma.attendance.create({
      data: {
        userId: users[2].id,
        date: today,
        checkIn: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 15),
        status: 'PRESENT',
      },
    }),
    prisma.attendance.create({
      data: {
        userId: users[3].id,
        date: today,
        checkIn: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 5),
        checkOut: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 18, 0),
        status: 'PRESENT',
      },
    }),
  ]);

  console.log('✅ Attendance records created');

  // Create some sample payroll records
  const currentMonth = new Date().getMonth() + 1;

  await Promise.all([
    prisma.payroll.create({
      data: {
        userId: users[0].id,
        month: currentMonth,
        year: currentYear,
        baseSalary: 10000,
        allowances: 2000,
        deductions: 1500,
        netSalary: 10500,
        status: 'PROCESSED',
        payDate: new Date(),
      },
    }),
    prisma.payroll.create({
      data: {
        userId: users[1].id,
        month: currentMonth,
        year: currentYear,
        baseSalary: 7916.67,
        allowances: 1500,
        deductions: 1200,
        netSalary: 8216.67,
        status: 'PROCESSED',
        payDate: new Date(),
      },
    }),
    prisma.payroll.create({
      data: {
        userId: users[2].id,
        month: currentMonth,
        year: currentYear,
        baseSalary: 6250,
        allowances: 1000,
        deductions: 900,
        netSalary: 6350,
        status: 'PROCESSED',
        payDate: new Date(),
      },
    }),
    prisma.payroll.create({
      data: {
        userId: users[3].id,
        month: currentMonth,
        year: currentYear,
        baseSalary: 6666.67,
        allowances: 1200,
        deductions: 1000,
        netSalary: 6866.67,
        status: 'PROCESSED',
        payDate: new Date(),
      },
    }),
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
        companyId: company.id,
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
        companyId: company.id,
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
        companyId: company.id,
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
        companyId: company.id,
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
        companyId: company.id,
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
        companyId: company.id,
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
        companyId: company.id,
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

  console.log('🎉 Database seeding completed successfully!');
  console.log('\n📋 Demo Accounts:');
  console.log('Admin: admin@worksyncpro.com / password');
  console.log('Manager: manager@worksyncpro.com / password');
  console.log('HR: hr@worksyncpro.com / password');
  console.log('Employee: employee@worksyncpro.com / password');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
