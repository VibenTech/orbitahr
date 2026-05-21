// Test environment bootstrap — provides minimal env vars so services that
// import config/server.ts don't throw during module evaluation in tests.
// Real secrets from ../../.env are used in dev/CI; these are safe test-only defaults.
process.env.JWT_SECRET ??= 'test-jwt-secret-min-32-characters-long!';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-min-32-chars-long!';
process.env.JWT_EXPIRES_IN ??= '7d';
process.env.JWT_REFRESH_EXPIRES_IN ??= '30d';
process.env.PLATFORM_JWT_SECRET ??= 'test-platform-jwt-secret-32-chars-!';
process.env.NODE_ENV ??= 'test';
process.env.PUBLIC_JOBS_CORS_ORIGINS ??= '*';
process.env.MAX_UPLOAD_FILE_SIZE_BYTES ??= '10485760';
