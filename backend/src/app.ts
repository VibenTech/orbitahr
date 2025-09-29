import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/server';
import { generalLimiter, devLimiter } from './middleware/rateLimiting';
import { setupSwagger } from './config/swagger';
import { checkDatabaseSchema } from './utils/db-setup';

// Import routes
import authRoutes from './routes/auth';
import employeeRoutes from './routes/employees';
import attendanceCrudRoutes from './routes/attendance-crud';
import enhancedAttendanceRoutes from './routes/enhanced-attendance';
import settingsRoutes from './routes/settings';
import leaveRoutes from './routes/leave';
import leaveTypeRoutes from './routes/leave-types';
import testRoutes from './routes/tests';
import dashboardRoutes from './routes/dashboard';
import departmentRoutes from './routes/departments';
import holidayRoutes from './routes/holidays';
import managerRoutes from './routes/managers';
import attendanceRulesRoutes from './routes/attendance-rules';
import positionRoutes from './routes/positions';
import attendanceApprovalRoutes from './routes/attendance-approval';
import payrollRoutes from './routes/payroll';
import payrollSettingsRoutes from './routes/payroll-settings';
import jobRoutes from './routes/jobs';

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Allow localhost and ngrok URLs
    const allowedOrigins = [
      'https://www.worksyncpro.systems',
      'https://worksyncpro.systems',
      'http://localhost:3000',
      // 'http://localhost:3001',
      'http://localhost:3002',
      'http://localhost:3003',
      'http://localhost:3004',
      'http://localhost:3005',
      'http://localhost:3006',
      'http://localhost:3007',
    ];
    
    const isAllowed = allowedOrigins.some(allowedOrigin => {
      if (typeof allowedOrigin === 'string') {
        return origin === allowedOrigin;
      }
      return (allowedOrigin as RegExp).test(origin);
    });
    
    if (isAllowed) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
}));

// Rate limiting - use development-friendly limiter in dev mode
// app.use(config.isDevelopment ? devLimiter : generalLimiter);

// Logging
if (config.isDevelopment) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [System]
 *     responses:
 *       200:
 *         description: API is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: WorkSyncPro API is running
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 environment:
 *                   type: string
 *                   example: development
 *                 database:
 *                   type: object
 *                   properties:
 *                     connected:
 *                       type: boolean
 *                     schema_ready:
 *                       type: boolean
 *                     tables_exist:
 *                       type: boolean
 */
app.get('/health', async (req, res) => {
  try {
    // Check database status
    const dbStatus = await checkDatabaseSchema();
    
    const isHealthy = dbStatus.isConnected && dbStatus.hasSchema && dbStatus.tablesExist;
    
    res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      message: isHealthy ? 'WorkSyncPro API is running' : 'Database issues detected',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      database: {
        connected: dbStatus.isConnected,
        schema_ready: dbStatus.hasSchema,
        tables_exist: dbStatus.tablesExist,
        error: dbStatus.error || null
      }
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'Health check failed',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      database: {
        connected: false,
        schema_ready: false,
        tables_exist: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    });
  }
});

// Development-only endpoints
if (config.isDevelopment) {
  // Reset rate limits
  app.post('/dev/reset-rate-limit', (req, res) => {
    res.json({ 
      message: 'Rate limit reset for development',
      timestamp: new Date().toISOString()
    });
  });

  // Manual database setup trigger
  app.post('/dev/db-setup', async (req, res) => {
    try {
      const { setupDatabase } = await import('./utils/db-setup');
      await setupDatabase();
      res.json({
        success: true,
        message: 'Database setup completed successfully',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Database setup failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  });

  // Database status check
  app.get('/dev/db-status', async (req, res) => {
    try {
      const dbStatus = await checkDatabaseSchema();
      res.json({
        success: true,
        database: dbStatus,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Database status check failed',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      });
    }
  });
}

// Setup Swagger documentation
setupSwagger(app);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);

app.use('/api/attendance', attendanceCrudRoutes);
app.use('/api/attendance/enhanced', enhancedAttendanceRoutes);
app.use('/api/attendance/approval', attendanceApprovalRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/managers', managerRoutes);
app.use('/api/attendance-rules', attendanceRulesRoutes);
app.use('/api/positions', positionRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/payroll-settings', payrollSettingsRoutes);
app.use('/api/jobs', jobRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Global error handler:', err);

  // Don't leak error details in production
  const message = config.isDevelopment ? err.message : 'Internal server error';
  const stack = config.isDevelopment ? err.stack : undefined;

  res.status(err.status || 500).json({
    success: false,
    message,
    ...(stack && { stack }),
  });
});

export default app;
