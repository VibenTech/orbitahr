import { describe, expect, it } from 'bun:test';
import { canReserveStorageBytes, StorageQuotaError } from '../services/storageService';

describe('tenant storage quota reservations', () => {
  it('allows a request exactly at the plan limit and rejects the next byte', () => {
    expect(canReserveStorageBytes(90n, 5n, 5n, 100n)).toBe(true);
    expect(canReserveStorageBytes(90n, 5n, 6n, 100n)).toBe(false);
  });

  it('includes outstanding concurrent reservations in the limit calculation', () => {
    expect(canReserveStorageBytes(80n, 15n, 5n, 100n)).toBe(true);
    expect(canReserveStorageBytes(80n, 16n, 5n, 100n)).toBe(false);
  });

  it('treats a null plan limit as uncapped and rejects invalid negative byte values', () => {
    expect(canReserveStorageBytes(1_000_000n, 50n, 1_000_000n, null)).toBe(true);
    expect(canReserveStorageBytes(0n, 0n, -1n, 100n)).toBe(false);
  });

  it('provides a stable quota exceeded error code for upload endpoints', () => {
    const error = new StorageQuotaError();
    expect(error.code).toBe('STORAGE_QUOTA_EXCEEDED');
    expect(error.message).toContain('storage limit');
  });
});
