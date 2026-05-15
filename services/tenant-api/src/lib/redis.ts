import Redis from 'ioredis';

export const redis = process.env['REDIS_URL'] ? new Redis(process.env['REDIS_URL']) : null;
if (redis) {
  redis.on('error', (err) => console.warn('[Redis] connection error:', err.message));
}
