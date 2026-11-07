/**
 * Image upload validation shared by the website CMS media library and email templates.
 * Accepts a base64 data URL and checks the file signature matches the declared type.
 */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export type DecodedImage = { ok: true; mime: string; data: Buffer<ArrayBuffer> } | { ok: false; status: 400 | 413; message: string };

export function decodeImageDataUrl(dataUrl: unknown): DecodedImage {
  const match = typeof dataUrl === 'string' ? dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!match) return { ok: false, status: 400, message: 'Choose a PNG, JPEG, WebP, or GIF image' };
  const data = Buffer.from(match[2]!, 'base64') as Buffer<ArrayBuffer>;
  if (!data.length || data.length > MAX_IMAGE_BYTES) return { ok: false, status: 413, message: 'Images must be smaller than 8 MB' };
  const mime = match[1]!;
  const validSignature = mime === 'image/png' ? data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mime === 'image/jpeg' ? data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
    : mime === 'image/webp' ? data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
    : data.toString('ascii', 0, 6) === 'GIF87a' || data.toString('ascii', 0, 6) === 'GIF89a';
  if (!validSignature) return { ok: false, status: 400, message: 'The image contents do not match the selected image type' };
  return { ok: true, mime, data };
}
