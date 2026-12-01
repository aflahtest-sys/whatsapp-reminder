export const MAX_IMAGES = 10;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;   // after browser compression
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
export const MAX_NOTE = 2000;

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];

/** Identify file type from magic bytes so a wrong Content-Type can't smuggle other content in. */
export function sniffMime(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('ascii', 4, 8) === 'ftyp') return b.toString('ascii', 8, 12).startsWith('qt') ? 'video/quicktime' : 'video/mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  return null;
}

export const kindOf = (mime: string) => (mime.startsWith('video/') ? 'VIDEO' : 'IMAGE') as 'VIDEO' | 'IMAGE';

export { fitWithin } from './fit';
