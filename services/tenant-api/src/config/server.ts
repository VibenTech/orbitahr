import dotenv from 'dotenv';

import { normalizeJwtExpiresIn } from './jwtExpiresIn';

dotenv.config();

const jwtSecretRaw = process.env.JWT_SECRET?.trim() ?? '';
if (jwtSecretRaw.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 non-whitespace characters');
}
const jwtRefreshRaw = process.env.JWT_REFRESH_SECRET?.trim() ?? '';
if (jwtRefreshRaw.length < 32) {
  throw new Error('JWT_REFRESH_SECRET must be at least 32 non-whitespace characters');
}

const jobsCorsConfigured = Boolean(process.env['PUBLIC_JOBS_CORS_ORIGINS']?.trim());

if (
  jobsCorsConfigured === false &&
  (process.env.NODE_ENV ?? '').toLowerCase() === 'production'
) {
  throw new Error(
    'PUBLIC_JOBS_CORS_ORIGINS must be set in production for /api/public/jobs CORS.',
  );
}

const jwtExpiresInRaw = (process.env.JWT_EXPIRES_IN ?? '').trim() || '15m';
const jwtRefreshExpiresInRaw =
  (process.env.JWT_REFRESH_EXPIRES_IN ?? '').trim() || '7d';

export const config = {
  // Server
  port: process.env.PORT || 4002,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL || '',

  // JWT — access token short-lived; refresh token rotated on every use
  jwtSecret: jwtSecretRaw,
  jwtExpiresIn: normalizeJwtExpiresIn('JWT_EXPIRES_IN', jwtExpiresInRaw),
  jwtRefreshSecret: jwtRefreshRaw,
  jwtRefreshExpiresIn: normalizeJwtExpiresIn(
    'JWT_REFRESH_EXPIRES_IN',
    jwtRefreshExpiresInRaw,
  ),

  // MinIO (S3-compatible)
  minioEndpoint: process.env.MINIO_ENDPOINT || 'localhost',
  minioPort: parseInt(process.env.MINIO_PORT || '9000'),
  minioUseSsl: process.env.MINIO_USE_SSL === 'true',
  minioAccessKey: process.env.MINIO_ACCESS_KEY || '',
  minioSecretKey: process.env.MINIO_SECRET_KEY || '',
  minioBucket: process.env.MINIO_BUCKET || 'worksyncpro',

  // Email (Resend)
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendFromEmail: process.env.RESEND_FROM_EMAIL || 'noreply@worksyncpro.com',
  
  // CORS
  frontendUrl: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || (process.env.NODE_ENV === 'development' ? '10000' : '500')),
  
  // File uploads (multer routes; documented in repo root `.env.example` — `MAX_UPLOAD_FILE_SIZE_BYTES`)
  maxUploadFileSizeBytes: Number.parseInt(
    process.env.MAX_UPLOAD_FILE_SIZE_BYTES ?? '',
    10,
  ) || 10 * 1024 * 1024,

  // Validation
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
};

export default config;
