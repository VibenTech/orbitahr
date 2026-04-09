import app from './app';
import { config } from './config/server';
import prisma from './config/database';
import { cronJobManager } from './jobs/cron-setup';

const startServer = async () => {
  try {
    console.log('🔍 Starting server initialization...\n');

    await prisma.$connect();
    console.log('✅ Database connected successfully\n');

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
