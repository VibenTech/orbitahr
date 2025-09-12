import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/server';
import { generalLimiter, devLimiter } from './middleware/rateLimiting';
import { setupSwagger } from './config/swagger';

// Import routes
import authRoutes from './routes/auth';
import employeeRoutes from './routes/employees';
import attendanceRoutes from './routes/attendance';
import settingsRoutes from './routes/settings';
import leaveRoutes from './routes/leave';
import testRoutes from './routes/tests';
import dashboardRoutes from './routes/dashboard';
import departmentRoutes from './routes/departments';
import holidayRoutes from './routes/holidays';
import managerRoutes from './routes/managers';
import attendanceRulesRoutes from './routes/attendance-rules';
import positionRoutes from './routes/positions';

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
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'WorkSyncPro API is running',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// Development-only endpoint to reset rate limits
if (config.isDevelopment) {
  app.post('/dev/reset-rate-limit', (req, res) => {
    // This is a simple way to reset rate limits in development
    res.json({ 
      message: 'Rate limit reset for development',
      timestamp: new Date().toISOString()
    });
  });
}

// Setup Swagger documentation
setupSwagger(app);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/managers', managerRoutes);
app.use('/api/attendance-rules', attendanceRulesRoutes);
app.use('/api/positions', positionRoutes);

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
