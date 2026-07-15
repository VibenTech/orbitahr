import { describe, it, expect } from 'bun:test';
import { sniffMime, isImageMime } from '../utils/fileSignature';

/* H-7 hardening: uploads are verified by their real bytes, not the client's
 * spoofable Content-Type. A payload mislabeled as an image must not sniff as
 * an image (so the upload handler rejects it before it reaches a world-readable
 * avatar/logo folder). */

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const gif = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]);
const pdf = Buffer.from('%PDF-1.7\n');
const html = Buffer.from('<html><script>alert(1)</script></html>');
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

describe('sniffMime', () => {
  it('detects real image types by magic bytes', () => {
    expect(sniffMime(png)).toBe('image/png');
    expect(sniffMime(jpeg)).toBe('image/jpeg');
    expect(sniffMime(gif)).toBe('image/gif');
    expect(sniffMime(webp)).toBe('image/webp');
    expect(sniffMime(pdf)).toBe('application/pdf');
  });

  it('returns null for non-image payloads (HTML / SVG / text)', () => {
    expect(sniffMime(html)).toBeNull();
    expect(sniffMime(svg)).toBeNull();
    expect(sniffMime(Buffer.from('just text'))).toBeNull();
  });

  it('isImageMime only accepts the allowed raster image types', () => {
    expect(isImageMime('image/png')).toBe(true);
    expect(isImageMime('image/webp')).toBe(true);
    expect(isImageMime('application/pdf')).toBe(false);
    expect(isImageMime(null)).toBe(false);
    expect(isImageMime('image/svg+xml')).toBe(false); // SVG is never treated as a safe image
  });

  it('an HTML payload labeled as PNG would be rejected (sniffs as not-an-image)', () => {
    expect(isImageMime(sniffMime(html))).toBe(false);
  });
});
