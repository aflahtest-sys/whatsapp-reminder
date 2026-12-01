import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Reversible encryption for client link tokens so the PM can show a link again later.
 * AES-256-GCM. Key comes from LINK_ENC_KEY (preferred, so rotating SESSION_SECRET never
 * breaks stored links) or falls back to SESSION_SECRET.
 */
function key(): Buffer {
  const secret = process.env.LINK_ENC_KEY || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('LINK_ENC_KEY or SESSION_SECRET (32+ chars) is required');
  return createHash('sha256').update('client-link-v1:' + secret).digest();
}

export function encryptToken(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}

/** Returns null when the value is missing or can't be decrypted (e.g. the key changed). */
export function decryptToken(stored: string | null | undefined): string | null {
  if (!stored) return null;
  try {
    const buf = Buffer.from(stored, 'base64url');
    const d = createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
