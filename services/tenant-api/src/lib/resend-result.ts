/**
 * Resend's Node SDK resolves successfully when the HTTP API rejects a send —
 * callers must inspect `result.error` (see https://github.com/resend/resend-node/issues/346).
 */
export function ensureResendSuccess(
  result: { data?: unknown; error?: unknown },
  logPrefix: string,
): void {
  const { error } = result;
  if (!error) return;

  console.error(`${logPrefix} Resend rejected send:`, error);
  let message = 'Resend rejected the email send';
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  ) {
    message = (error as { message: string }).message;
  }
  throw new Error(message);
}
