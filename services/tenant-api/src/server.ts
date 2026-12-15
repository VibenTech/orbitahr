import path from 'node:path';
import app from './app';
import { config } from './config/server';
import { startAnnouncementPublisher } from './jobs/announcementPublisher';

// In development: apply any pending Prisma migrations before Express starts.
// In production:  CI/CD handles migrations via migrate.yml → infra/scripts/migrate.sh.
async function applyMigrationsIfDev() {
  if (config.nodeEnv !== 'development') return;

  // import.meta.dir = services/tenant-api/src
  // → ../../../packages/prisma-tenant/schema.prisma
  const schemaPath = path.join(import.meta.dir, '../../../packages/prisma-tenant/schema.prisma');

  console.log('🗄️  Applying pending tenant DB migrations (development)...');

  // Local dev has no per-tenant secrets file; fall back to the shared dev DB URL.
  const databaseUrl = process.env['DATABASE_URL'] ?? process.env['TENANT_DEV_DATABASE_URL'];
  if (!databaseUrl) {
    console.error('❌ Set DATABASE_URL or TENANT_DEV_DATABASE_URL to run dev migrations.');
    process.exit(1);
  }

  const result = Bun.spawnSync(
    ['bunx', 'prisma@6.19.3', 'migrate', 'deploy', `--schema=${schemaPath}`],
    { stdout: 'inherit', stderr: 'inherit', env: { ...process.env, DATABASE_URL: databaseUrl } },
  );

  if (result.exitCode !== 0) {
    console.error('❌ Migration failed — fix the migration before starting the server.');
    process.exit(1);
  }

  console.log('✅ Tenant DB migrations up to date\n');
}

const startServer = async () => {
  try {
    const requiredEnvVars = ['JWT_SECRET', 'PLATFORM_JWT_SECRET'];
    for (const v of requiredEnvVars) {
      if (!process.env[v]) throw new Error(`Missing required environment variable: ${v}`);
    }

    await applyMigrationsIfDev();
    console.log('🔍 Starting server initialization...\n');

    // Start server
    const server = app.listen(config.port, () => {
      console.log(`🚀 Server running on port ${config.port}`);
      console.log(`📱 Environment: ${config.nodeEnv}`);
      console.log(`🌐 Frontend URL: ${config.frontendUrl}`);
      console.log(`📊 Health check: http://localhost:${config.port}/health`);
    });

    const stopAnnouncementPublisher = startAnnouncementPublisher();

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n${signal} received. Starting graceful shutdown...`);
      stopAnnouncementPublisher();

      server.close(async () => {
        console.log('HTTP server closed');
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
