import { PrismaClient } from '@prisma/tenant-client';
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();

interface DatabaseStatus {
  isConnected: boolean;
  hasSchema: boolean;
  tablesExist: boolean;
  error?: string;
}

/**
 * Check if database connection is working
 */
async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$connect();
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
}

/**
 * Check if database has the required schema and tables
 */
async function checkDatabaseSchema(): Promise<DatabaseStatus> {
  const status: DatabaseStatus = {
    isConnected: false,
    hasSchema: false,
    tablesExist: false,
  };

  try {
    // Check connection
    status.isConnected = await checkDatabaseConnection();
    if (!status.isConnected) {
      status.error = 'Database connection failed';
      return status;
    }

    // Check if essential tables exist by trying to query them directly
    // This is the safest approach - no raw SQL, just Prisma operations
    const essentialTables = [
      { name: 'companies', query: () => prisma.company.count() },
      { name: 'users', query: () => prisma.user.count() },
      { name: 'departments', query: () => prisma.department.count() },
      { name: 'positions', query: () => prisma.position.count() },
      { name: 'attendance', query: () => prisma.attendance.count() },
      { name: 'payroll', query: () => prisma.payroll.count() },
      { name: 'leave_requests', query: () => prisma.leaveRequest.count() },
      { name: 'projects', query: () => prisma.project.count() },
      { name: 'jobs', query: () => prisma.job.count() },
      { name: 'tests', query: () => prisma.test.count() }
    ];
    
    const existingTables: string[] = [];
    
    for (const table of essentialTables) {
      try {
        // Try to query the table - if it exists and is accessible, this will succeed
        await table.query();
        existingTables.push(table.name);
      } catch (error) {
        // If query fails, table either doesn't exist or is not accessible
        console.error(`❌ Error checking table ${table.name}:`, error instanceof Error ? error.message : 'Unknown error');
      }
    }
    
    const tableCount = existingTables.length;
    const tables = existingTables.map(tableName => ({ table_name: tableName }));

    console.log(`📊 Found ${tables.length} tables in database`);

    if (tables.length === 0) {
      console.log('⚠️  No tables found in database');
      status.hasSchema = false;
      status.tablesExist = false;
      return status;
    }

    // Check for specific tables that should exist based on our schema
    const expectedTables = [
      'companies',
      'users',
      'departments',
      'positions',
      'attendance',
      'attendance_rules',
      'leave_requests',
      'payroll',
      'projects',
      'tasks',
      'jobs',
      'public_holidays',
      'tests',
      'questions',
      'test_attempts',
      'question_answers',
      'test_invitations',
      'messages',
      'groups',
      'group_members',
      'project_users',
      'task_users',
      'task_comments',
      'salary_allowances'
    ];

    // Check if we have the essential tables
    const requiredEssentialTables = ['companies', 'users', 'departments', 'positions', 'attendance'];
    const missingEssentialTables = requiredEssentialTables.filter(table => !existingTables.includes(table));
    
    if (missingEssentialTables.length === 0) {
      console.log('✅ All essential tables exist');
      status.hasSchema = true;
      status.tablesExist = true;
    } else {
      console.log(`⚠️  Missing essential tables: ${missingEssentialTables.join(', ')}`);
      status.hasSchema = false;
      status.tablesExist = false;
      status.error = `Missing essential tables: ${missingEssentialTables.join(', ')}`;
    }

    return status;

  } catch (error) {
    console.error('❌ Error checking database schema:', error);
    status.error = `Schema check failed: ${error}`;
    return status;
  }
}

/**
 * Push schema to database using Prisma
 */
async function pushSchemaToDatabase(): Promise<boolean> {
  try {
    console.log('🚀 Pushing schema to database...');
    
    // Use Prisma db push to sync schema
    execSync('bunx prisma db push', { 
      stdio: 'inherit',
      cwd: process.cwd()
    });
    
    console.log('✅ Schema pushed successfully');
    return true;
  } catch (error) {
    console.error('❌ Failed to push schema:', error);
    return false;
  }
}

/**
 * Generate Prisma client
 */
async function generatePrismaClient(): Promise<boolean> {
  try {
    console.log('🔧 Generating Prisma client...');
    
    execSync('bunx prisma generate', { 
      stdio: 'inherit',
      cwd: process.cwd()
    });
    
    console.log('✅ Prisma client generated successfully');
    return true;
  } catch (error) {
    console.error('❌ Failed to generate Prisma client:', error);
    return false;
  }
}

/**
 * Check if .env file exists and has DATABASE_URL
 */
function checkEnvironmentSetup(): boolean {
  const envPath = join(process.cwd(), '.env');
  
  if (!existsSync(envPath)) {
    console.error('❌ .env file not found');
    return false;
  }

  // Check if DATABASE_URL is set
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL not found in environment variables');
    return false;
  }

  console.log('✅ Environment setup looks good');
  return true;
}

/**
 * Main database setup function
 */
async function setupDatabase(): Promise<void> {
  console.log('🔍 Starting database setup check...\n');

  // Check environment setup
  if (!checkEnvironmentSetup()) {
    console.log('\n❌ Please set up your .env file with DATABASE_URL');
    process.exit(1);
  }

  // Check current database status
  const status = await checkDatabaseSchema();

  if (status.isConnected && status.hasSchema && status.tablesExist) {
    console.log('\n🎉 Database is already set up and ready to use!');
    return;
  }

  if (!status.isConnected) {
    console.log('\n❌ Cannot connect to database. Please check your DATABASE_URL and ensure the database server is running.');
    process.exit(1);
  }

  // Database is connected but schema is missing or incomplete
  console.log('\n⚠️  Database schema is missing or incomplete. Setting up...\n');

  // Generate Prisma client first
  if (!(await generatePrismaClient())) {
    console.log('\n❌ Failed to generate Prisma client');
    process.exit(1);
  }

  // Push schema to database
  if (!(await pushSchemaToDatabase())) {
    console.log('\n❌ Failed to push schema to database');
    process.exit(1);
  }

  // Verify the setup
  console.log('\n🔍 Verifying database setup...');
  const finalStatus = await checkDatabaseSchema();

  if (finalStatus.isConnected && finalStatus.hasSchema && finalStatus.tablesExist) {
    console.log('\n🎉 Database setup completed successfully!');
    console.log('\n📋 Next steps:');
    console.log('1. Run "bun run db:seed" to populate with sample data');
    console.log('2. Run "bun run dev" to start the development server');
  } else {
    console.log('\n❌ Database setup verification failed');
    console.log('Error:', finalStatus.error);
    process.exit(1);
  }
}

/**
 * Quick database health check
 */
async function healthCheck(): Promise<void> {
  console.log('🏥 Running database health check...\n');
  
  const status = await checkDatabaseSchema();
  
  if (status.isConnected && status.hasSchema && status.tablesExist) {
    console.log('✅ Database is healthy and ready');
  } else {
    console.log('❌ Database health check failed');
    console.log('Status:', status);
    process.exit(1);
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];

  try {
    switch (command) {
      case 'setup':
        await setupDatabase();
        break;
      case 'check':
      case 'health':
        await healthCheck();
        break;
      default:
        console.log('🔧 Database Setup Utility');
        console.log('\nUsage:');
        console.log('  bun run src/utils/db-setup.ts setup   - Set up database schema');
        console.log('  bun run src/utils/db-setup.ts check   - Check database health');
        console.log('  bun run src/utils/db-setup.ts health  - Check database health');
        break;
    }
  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (import.meta.main) {
  main();
}

export {
  setupDatabase,
  checkDatabaseSchema,
  checkDatabaseConnection,
  healthCheck,
  type DatabaseStatus
};
