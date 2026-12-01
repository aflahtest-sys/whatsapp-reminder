'use server';

import bcrypt from 'bcryptjs';
import { and, eq, gt, inArray, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, schema } from './db';
import { createSession, requireUser } from './session';
import { daysFromNow, hashToken, newToken } from './tokens';
import { deleteObject } from './storage';
import { encryptToken } from './crypto';

const { users, invites, sites, siteAssignments, clientLinks, projects, updates, media } = schema;

/* ---------- site engineers ---------- */

const inviteSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
});

export async function inviteEngineer(formData: FormData) {
  const admin = await requireUser();
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect('/team?error=invalid');
  const exists = await db.query.users.findFirst({ where: eq(users.email, parsed.data.email) });
  if (exists) redirect('/team?error=exists');

  // Only accept site ids that belong to this company.
  const wanted = formData.getAll('siteIds').map(String);
  const validSites = wanted.length
    ? await db.select({ id: sites.id }).from(sites).where(and(eq(sites.companyId, admin.companyId), inArray(sites.id, wanted)))
    : [];

  const token = newToken();
  await db.insert(invites).values({
    companyId: admin.companyId,
    ...parsed.data,
    siteIds: validSites.map((s) => s.id),
    tokenHash: hashToken(token),
    expiresAt: daysFromNow(7),
  });
  revalidatePath('/team');
  redirect(`/team?invite=${token}`);
}

export async function revokeInvite(inviteId: string) {
  const admin = await requireUser();
  await db.delete(invites).where(and(eq(invites.id, inviteId), eq(invites.companyId, admin.companyId)));
  revalidatePath('/team');
}

export async function removeEngineer(userId: string) {
  const admin = await requireUser();
  await db.delete(users).where(and(eq(users.id, userId), eq(users.companyId, admin.companyId), eq(users.role, 'SITE_ENGINEER')));
  revalidatePath('/team');
}

export async function setEngineerSites(userId: string, formData: FormData) {
  const admin = await requireUser();
  const eng = await db.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.companyId, admin.companyId), eq(users.role, 'SITE_ENGINEER')),
  });
  if (!eng) redirect('/team');
  const wanted = formData.getAll('siteIds').map(String);
  const valid = wanted.length
    ? await db.select({ id: sites.id }).from(sites).where(and(eq(sites.companyId, admin.companyId), inArray(sites.id, wanted)))
    : [];
  await db.transaction(async (tx) => {
    await tx.delete(siteAssignments).where(eq(siteAssignments.userId, userId));
    if (valid.length) await tx.insert(siteAssignments).values(valid.map((s) => ({ siteId: s.id, userId })));
  });
  revalidatePath('/team');
  redirect('/team?saved=1');
}

export async function acceptInvite(token: string, formData: FormData) {
  const password = String(formData.get('password') ?? '');
  if (password.length < 8 || password.length > 200) redirect(`/invite/${token}?error=password`);
  const invite = await db.query.invites.findFirst({
    where: and(eq(invites.tokenHash, hashToken(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())),
  });
  if (!invite) redirect(`/invite/${token}`);

  const taken = await db.query.users.findFirst({ where: eq(users.email, invite.email) });
  if (taken) redirect(`/invite/${token}`);

  const userId = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({
      companyId: invite.companyId, name: invite.name, email: invite.email,
      passwordHash: await bcrypt.hash(password, 10), role: 'SITE_ENGINEER',
    }).returning();
    if (invite.siteIds.length) {
      const still = await tx.select({ id: sites.id }).from(sites).where(inArray(sites.id, invite.siteIds));
      if (still.length) await tx.insert(siteAssignments).values(still.map((s) => ({ siteId: s.id, userId: u.id })));
    }
    await tx.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, invite.id));
    return u.id;
  });
  await createSession(userId);
  redirect('/field');
}

/* ---------- client magic links ---------- */

async function ownProject(companyId: string, projectId: string) {
  const p = await db.query.projects.findFirst({ where: and(eq(projects.id, projectId), eq(projects.companyId, companyId)) });
  if (!p) redirect('/dashboard');
  return p;
}

export async function createClientLink(projectId: string, formData: FormData) {
  const admin = await requireUser();
  await ownProject(admin.companyId, projectId);
  const label = String(formData.get('label') ?? '').trim().slice(0, 60) || 'Client';
  const days = Math.min(Math.max(Number(formData.get('days')) || 90, 1), 365);
  const token = newToken();
  await db.insert(clientLinks).values({ projectId, label, tokenHash: hashToken(token), tokenEnc: encryptToken(token), expiresAt: daysFromNow(days) });
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}?link=${token}#client-access`);
}

export async function revokeClientLink(linkId: string) {
  const admin = await requireUser();
  const link = await db.query.clientLinks.findFirst({ where: eq(clientLinks.id, linkId), with: { project: true } });
  if (!link || link.project.companyId !== admin.companyId) redirect('/dashboard');
  await db.update(clientLinks).set({ revokedAt: new Date() }).where(eq(clientLinks.id, linkId));
  revalidatePath(`/projects/${link.projectId}`);
}

/* ---------- feed moderation ---------- */

export async function deleteUpdate(updateId: string) {
  const admin = await requireUser();
  const upd = await db.query.updates.findFirst({ where: eq(updates.id, updateId), with: { project: true, media: true } });
  if (!upd || upd.project.companyId !== admin.companyId) redirect('/dashboard');
  await db.delete(updates).where(eq(updates.id, updateId));
  await Promise.all(upd.media.map((m) => deleteObject(m.storageKey)));
  revalidatePath(`/projects/${upd.projectId}`);
}
