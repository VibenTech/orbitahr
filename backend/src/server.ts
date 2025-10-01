import app from './app';
import { config } from './config/server';
import prisma from './config/database';
import { checkDatabaseSchema, setupDatabase } from './utils/db-setup';
import { cronJobManager } from './jobs/cron-setup';

const startServer = async () => {
  try {
    console.log('🔍 Starting server initialization...\n');

    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connected successfully');

    // Check database schema and setup if needed
    console.log('🔍 Checking database schema...');
    const dbStatus = await checkDatabaseSchema();
    
    if (!dbStatus.isConnected) {
      console.error('❌ Database connection failed. Please check your DATABASE_URL and ensure the database server is running.');
      process.exit(1);
    }

    if (!dbStatus.hasSchema || !dbStatus.tablesExist) {
      console.log('⚠️  Database schema is missing or incomplete. Setting up automatically...\n');
      
      try {
        await setupDatabase();
        console.log('✅ Database setup completed successfully\n');
      } catch (setupError) {
        console.error('❌ Automatic database setup failed:', setupError);
        console.log('\n💡 Manual setup options:');
        console.log('   bun run db:setup  - Set up database schema');
        console.log('   bun run db:init   - Set up and seed database');
        process.exit(1);
      }
    } else {
      console.log('✅ Database schema is ready\n');
    }

    // Start server
    const server = app.listen(config.port, () => {
      console.log(`🚀 Server running on port ${config.port}`);
      console.log(`📱 Environment: ${config.nodeEnv}`);
      console.log(`🌐 Frontend URL: ${config.frontendUrl}`);
      console.log(`📊 Health check: http://localhost:${config.port}/health`);
      
      // Start cron jobs
    //   if (config.nodeEnv === 'production') {
    //     cronJobManager.startAllJobs();
    //     console.log('⏰ Cron jobs started (payroll generation disabled)');
    //   } else {
    //     console.log('⏰ Cron jobs configured but not started (development mode, payroll generation disabled)');
    //   }
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n${signal} received. Starting graceful shutdown...`);
      
      server.close(async () => {
        console.log('HTTP server closed');
        
        // Stop cron jobs
        cronJobManager.stopAllJobs();
        console.log('Cron jobs stopped');
        
        await prisma.$disconnect();
        console.log('Database connection closed');
        
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
