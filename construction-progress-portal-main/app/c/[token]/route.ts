import { NextResponse } from 'next/server';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { createClientSession } from '@/lib/session';
import { hashToken } from '@/lib/tokens';
import { rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

/** Magic-link entry: exchange the URL token for a cookie session, then drop the token from the URL. */
export async function GET(req: Request, { params }: { params: { token: string } }) {
  const origin = process.env.APP_URL ?? new URL(req.url).origin;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), { status: 303, headers: { 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' } });

  if (!rateLimit(`magic:${ip}`, 30, 10 * 60_000)) return go('/link-expired?why=rate');
  const link = await db.query.clientLinks.findFirst({
    where: and(eq(schema.clientLinks.tokenHash, hashToken(params.token)), isNull(schema.clientLinks.revokedAt), gt(schema.clientLinks.expiresAt, new Date())),
  });
  if (!link) return go('/link-expired');

  await db.update(schema.clientLinks).set({ lastUsedAt: new Date() }).where(eq(schema.clientLinks.id, link.id));
  await createClientSession(link.id, link.projectId);
  return go('/portal');
}
