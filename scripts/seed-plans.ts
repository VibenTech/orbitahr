import { PrismaClient } from '../packages/prisma-master/client';

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      name: 'FREE',
      monthlyPrice: 0,
      maxUsers: 10,
      features: ['core_hrms'],
    },
    {
      name: 'STARTER',
      monthlyPrice: 49,
      maxUsers: 25,
      features: ['core_hrms', 'attendance', 'leave'],
    },
    {
      name: 'PROFESSIONAL',
      monthlyPrice: 79,
      maxUsers: 50,
      features: ['core_hrms', 'attendance', 'leave', 'payroll'],
    },
    {
      name: 'GROWTH',
      monthlyPrice: 99,
      maxUsers: 100,
      features: ['core_hrms', 'attendance', 'leave', 'payroll', 'recruitment'],
    },
    {
      name: 'ENTERPRISE',
      monthlyPrice: 299,
      maxUsers: 500,
      features: [
        'core_hrms',
        'attendance',
        'leave',
        'payroll',
        'recruitment',
        'performance',
        'analytics',
        'api_access',
        'custom_branding',
      ],
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { name: plan.name as any },
      update: plan,
      create: plan,
    });
  }

  console.log('[seed] Plans seeded successfully');
}

main()
  .catch((e) => {
    console.error('[seed] Failed to seed plans:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
