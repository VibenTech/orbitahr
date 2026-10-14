import dotenv from 'dotenv';
import { Resend } from 'resend';
import fs from 'fs';

import { normalizeJwtExpiresIn } from './jwtExpiresIn';

dotenv.config();

let isRunningInDocker = false;
try {
  isRunningInDocker = fs.existsSync('/.dockerenv') || (fs.existsSync('/proc/1/cgroup') && fs.readFileSync('/proc/1/cgroup', 'utf8').includes('docker'));
} catch {
  // Ignore
}

const jwtSecretRaw = process.env.JWT_SECRET?.trim() ?? '';
if (jwtSecretRaw.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 non-whitespace characters');
}
const jwtRefreshRaw = process.env.JWT_REFRESH_SECRET?.trim() ?? '';
if (jwtRefreshRaw.length < 32) {
  throw new Error('JWT_REFRESH_SECRET must be at least 32 non-whitespace characters');
}

const jwtExpiresInRaw = (process.env.JWT_EXPIRES_IN ?? '').trim() || '15m';
const jwtRefreshExpiresInRaw =
  (process.env.JWT_REFRESH_EXPIRES_IN ?? '').trim() || '7d';

const envMinioEndpoint = process.env.MINIO_ENDPOINT || 'localhost';
const resolvedMinioEndpoint = (envMinioEndpoint === 'localhost' && isRunningInDocker) ? 'minio' : envMinioEndpoint;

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
  minioEndpoint: resolvedMinioEndpoint,
  minioPort: parseInt(process.env.MINIO_PORT || '9000'),
  minioUseSsl: process.env.MINIO_USE_SSL === 'true',
  minioAccessKey: process.env.MINIO_ACCESS_KEY || '',
  minioSecretKey: process.env.MINIO_SECRET_KEY || '',
  minioBucket: process.env.MINIO_BUCKET || 'orbitahr',

  // Email (Resend)
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendFromEmail: process.env.RESEND_FROM_EMAIL || 'noreply@orbitahr.app',
  resendClient: new Resend((process.env.RESEND_API_KEY || '').trim() || 're_mock_key'),
  
  // CORS
  frontendUrl: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // Rate Limiting (SEC-006 rev 2) — authenticated traffic is limited per USER,
  // anonymous traffic per tenant+IP. Per-IP ceilings must tolerate a whole
  // office sharing one NAT address.
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  // Per authenticated user per window (~3.3 req/s sustained — generous for a
  // human + chat/notification polling, still stops runaway loops)
  rateLimitMaxPerUser: parseInt(
    process.env.RATE_LIMIT_MAX_PER_USER || (process.env.NODE_ENV === 'development' ? '100000' : '3000'),
  ),
  // Per tenant+IP per window for ANONYMOUS requests only (login, public endpoints).
  // RATE_LIMIT_MAX_REQUESTS honored as a legacy fallback.
  rateLimitMaxPerIp: parseInt(
    process.env.RATE_LIMIT_MAX_PER_IP ||
      process.env.RATE_LIMIT_MAX_REQUESTS ||
      (process.env.NODE_ENV === 'development' ? '100000' : '2000'),
  ),
  // Failed auth attempts per tenant+IP+account per 15 min (brute-force guard)
  authRateLimitMaxPerAccount: parseInt(process.env.AUTH_RATE_LIMIT_MAX_PER_ACCOUNT || '15'),
  // Failed auth attempts per tenant+IP per 15 min (credential-stuffing ceiling;
  // sized for shared office NAT)
  authRateLimitMaxPerIp: parseInt(process.env.AUTH_RATE_LIMIT_MAX_PER_IP || '300'),
  // Sensitive operations (user creation, invites, admin resets) per acting user per 15 min
  rateLimitSensitiveMax: parseInt(process.env.RATE_LIMIT_SENSITIVE_MAX || '300'),
  
  // File uploads (multer routes; documented in repo root `.env.example` — `MAX_UPLOAD_FILE_SIZE_BYTES`)
  maxUploadFileSizeBytes: Number.parseInt(
    process.env.MAX_UPLOAD_FILE_SIZE_BYTES ?? '',
    10,
  ) || 10 * 1024 * 1024,

  // Platform API (for fetching tenant features from master DB)
  platformApiUrl: process.env.PLATFORM_API_URL || 'http://platform-api:4001',
  
  // Validation
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
};

export default config;
