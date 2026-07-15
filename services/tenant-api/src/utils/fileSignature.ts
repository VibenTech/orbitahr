/**
 * Magic-byte (file-signature) sniffing. The upload MIME allowlist only checks
 * the client-supplied Content-Type, which is trivially spoofable — an attacker
 * could store an HTML/SVG payload as `image/png` in a world-readable avatar/logo
 * folder (H-7). Sniffing the actual bytes closes that: for image categories we
 * require a genuine image and store the *detected* type, not the client's claim.
 */

const IMAGE_MIME_SET = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

/** Detect a file's true MIME from its leading bytes, for the types we support.
 *  Returns null when the signature is unrecognized. */
export function sniffMime(buffer: Buffer): string | null {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    return 'image/png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buffer.length >= 4 && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif';
  }
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  if (buffer.length >= 4 && buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }
  return null;
}

export function isImageMime(mime: string | null): boolean {
  return mime !== null && IMAGE_MIME_SET.has(mime);
}
