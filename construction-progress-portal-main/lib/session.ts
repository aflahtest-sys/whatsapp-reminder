import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from './db';

const STAFF_COOKIE = 'bt_session';
const CLIENT_COOKIE = 'bt_client';
const STAFF_MAX_AGE = 60 * 60 * 24 * 7;
const CLIENT_MAX_AGE = 60 * 60 * 24 * 30;

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars)');
  return new TextEncoder().encode(s);
}

async function sign(payload: Record<string, string>, maxAge: number) {
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(`${maxAge}s`).sign(key());
}

function setCookie(name: string, token: string, maxAge: number) {
  cookies().set(name, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge,
  });
}

/* ---------- staff (PM + site engineers) ---------- */

export async function createSession(userId: string) {
  setCookie(STAFF_COOKIE, await sign({ uid: userId }, STAFF_MAX_AGE), STAFF_MAX_AGE);
}
export function destroySession() { cookies().delete(STAFF_COOKIE); }

/** Logged-in staff user (any role) with company, or null. */
export async function getUser() {
  const token = cookies().get(STAFF_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return (await db.query.users.findFirst({
      where: eq(schema.users.id, String(payload.uid)),
      with: { company: true },
    })) ?? null;
  } catch { return null; }
}

export const homeFor = (role: 'ADMIN' | 'SITE_ENGINEER') => (role === 'ADMIN' ? '/dashboard' : '/field');

/** Project-manager only. Engineers are bounced to their own area. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/field');
  return user;
}

export async function requireEngineer() {
  const user = await getUser();
  if (!user) redirect('/login');
  if (user.role !== 'SITE_ENGINEER') redirect('/dashboard');
  return user;
}

/** Site ids an engineer may post to. */
export async function assignedSiteIds(userId: string) {
  const rows = await db.select({ siteId: schema.siteAssignments.siteId })
    .from(schema.siteAssignments).where(eq(schema.siteAssignments.userId, userId));
  return rows.map((r) => r.siteId);
}

/* ---------- clients (magic link) ---------- */

export async function createClientSession(linkId: string, projectId: string) {
  setCookie(CLIENT_COOKIE, await sign({ lid: linkId, pid: projectId }, CLIENT_MAX_AGE), CLIENT_MAX_AGE);
}
export function destroyClientSession() { cookies().delete(CLIENT_COOKIE); }

/** Valid (unrevoked, unexpired) client link for the current cookie, with project + company. */
export async function getClientAccess() {
  const token = cookies().get(CLIENT_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const link = await db.query.clientLinks.findFirst({
      where: and(
        eq(schema.clientLinks.id, String(payload.lid)),
        isNull(schema.clientLinks.revokedAt),
        gt(schema.clientLinks.expiresAt, new Date()),
      ),
      with: { project: { with: { company: true } } },
    });
    return link ?? null;
  } catch { return null; }
}
