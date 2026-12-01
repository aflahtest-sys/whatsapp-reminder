import { createHash, randomBytes } from 'node:crypto';

/** 256-bit URL-safe random token. Show it once; store only hashToken(token). */
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
export const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000);
