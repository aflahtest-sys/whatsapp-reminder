'use server';

import { and, asc, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, schema } from './db';
import { headers } from 'next/headers';
import { createSession, destroySession, homeFor, requireUser } from './session';
import { rateLimit } from './ratelimit';
import { DEFAULT_PHASES, isHexColor } from './progress';

const { users, companies, projects, phases } = schema;

/* ---------- auth ---------- */

/**
 * OPEN LOGIN: any username is accepted and no password is checked.
 * - If a user with that username (stored in `users.email`) exists, sign in as them.
 * - Otherwise a new ADMIN user is created on the fly.
 */
export async function login(formData: FormData) {
  const username = String(formData.get('username') ?? '').trim().toLowerCase().slice(0, 120);
  if (!username) redirect('/login?error=1');
  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!rateLimit(`login:${ip}`, 20, 15 * 60_000)) {
    redirect('/login?error=rate');
  }

  let user = await db.query.users.findFirst({ where: eq(users.email, username) });
  if (!user) {
    let company = await db.query.companies.findFirst();
    if (!company) [company] = await db.insert(companies).values({ name: 'Project Portal' }).returning();
    [user] = await db.insert(users).values({
      companyId: company.id,
      name: username,
      email: username,
      passwordHash: '!', // no password; not a valid bcrypt hash, so it can never match
      role: 'ADMIN',
    }).returning();
  }
  await createSession(user.id);
  redirect(homeFor(user.role));
}

export async function logout() {
  destroySession();
  redirect('/login');
}

/* ---------- branding ---------- */

const MAX_LOGO_BYTES = 512 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

export async function saveBranding(formData: FormData) {
  const user = await requireUser();
  const name = String(formData.get('name') ?? '').trim();
  const primary = String(formData.get('primaryColor') ?? '');
  const accent = String(formData.get('accentColor') ?? '');
  if (!name || name.length > 80 || !isHexColor(primary) || !isHexColor(accent)) {
    redirect('/settings?error=invalid');
  }
  const update: Partial<typeof companies.$inferInsert> = { name, primaryColor: primary, accentColor: accent };

  const logo = formData.get('logo');
  if (logo instanceof File && logo.size > 0) {
    if (!LOGO_TYPES.includes(logo.type) || logo.size > MAX_LOGO_BYTES) redirect('/settings?error=logo');
    const buf = Buffer.from(await logo.arrayBuffer());
    update.logoUrl = `data:${logo.type};base64,${buf.toString('base64')}`;
  }
  if (formData.get('removeLogo') === 'on') update.logoUrl = null;

  await db.update(companies).set(update).where(eq(companies.id, user.companyId));
  revalidatePath('/', 'layout');
  redirect('/settings?saved=1');
}

/* ---------- projects ---------- */

const optionalText = z.string().trim().max(500).optional().transform((v) => (v ? v : null));
const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? new Date(v) : null))
  .refine((d) => d === null || !Number.isNaN(d.getTime()), 'Invalid date');

const projectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  clientName: z.string().trim().min(1).max(120),
  clientEmail: z.string().trim().email().optional().or(z.literal('')).transform((v) => v || null),
  clientPhone: optionalText,
  description: optionalText,
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']),
  startDate: optionalDate,
  endDate: optionalDate,
  siteId: z.string().optional().transform((v) => v || null),
});

function parseProject(formData: FormData) {
  return projectSchema.safeParse(Object.fromEntries(formData.entries()));
}

async function assertSite(companyId: string, siteId: string | null) {
  if (!siteId) return null;
  const site = await db.query.sites.findFirst({
    where: and(eq(schema.sites.id, siteId), eq(schema.sites.companyId, companyId)),
  });
  return site ? site.id : null;
}

export async function createProject(formData: FormData) {
  const user = await requireUser();
  const parsed = parseProject(formData);
  if (!parsed.success) redirect('/projects/new?error=invalid');
  const d = parsed.data;
  const siteId = await assertSite(user.companyId, d.siteId);

  const useTemplate = formData.get('useTemplate') === 'on';
  const [project] = await db.insert(projects).values({ ...d, siteId, companyId: user.companyId }).returning();
  if (useTemplate) {
    await db.insert(phases).values(DEFAULT_PHASES.map((name, i) => ({ projectId: project.id, name, position: i })));
  }
  revalidatePath('/dashboard');
  redirect(`/projects/${project.id}`);
}

async function ownProject(companyId: string, projectId: string) {
  const p = await db.query.projects.findFirst({
    where: and(eq(projects.id, projectId), eq(projects.companyId, companyId)),
  });
  if (!p) redirect('/dashboard');
  return p;
}

export async function updateProject(projectId: string, formData: FormData) {
  const user = await requireUser();
  await ownProject(user.companyId, projectId);
  const parsed = parseProject(formData);
  if (!parsed.success) redirect(`/projects/${projectId}?error=invalid`);
  const siteId = await assertSite(user.companyId, parsed.data.siteId);
  await db.update(projects).set({ ...parsed.data, siteId, updatedAt: new Date() }).where(eq(projects.id, projectId));
  revalidatePath('/dashboard');
  redirect(`/projects/${projectId}?saved=1`);
}

export async function deleteProject(projectId: string) {
  const user = await requireUser();
  await ownProject(user.companyId, projectId);
  await db.delete(projects).where(eq(projects.id, projectId));
  revalidatePath('/dashboard');
  redirect('/dashboard');
}

/* ---------- sites ---------- */

export async function createSite(formData: FormData) {
  const user = await requireUser();
  const name = String(formData.get('name') ?? '').trim();
  const address = String(formData.get('address') ?? '').trim();
  if (!name || name.length > 120) redirect('/settings?error=site');
  await db.insert(schema.sites).values({ companyId: user.companyId, name, address: address || null });
  revalidatePath('/settings');
  redirect('/settings?saved=1');
}

export async function deleteSite(siteId: string) {
  const user = await requireUser();
  await db.delete(schema.sites).where(and(eq(schema.sites.id, siteId), eq(schema.sites.companyId, user.companyId)));
  revalidatePath('/settings');
  redirect('/settings');
}

/* ---------- phases (master timeline) ---------- */

async function ownPhase(companyId: string, phaseId: string) {
  const phase = await db.query.phases.findFirst({ where: eq(phases.id, phaseId), with: { project: true } });
  if (!phase || phase.project.companyId !== companyId) redirect('/dashboard');
  return phase;
}

/** Rewrite positions 0..n-1 so ordering stays gap-free. */
async function normalize(projectId: string) {
  const rows = await db.select({ id: phases.id }).from(phases)
    .where(eq(phases.projectId, projectId)).orderBy(asc(phases.position), asc(phases.createdAt));
  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i++) {
      await tx.update(phases).set({ position: i }).where(eq(phases.id, rows[i].id));
    }
  });
}

const phaseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  weight: z.coerce.number().int().min(1).max(100).default(1),
  startDate: optionalDate,
  endDate: optionalDate,
  notes: optionalText,
});

export async function addPhase(projectId: string, formData: FormData) {
  const user = await requireUser();
  await ownProject(user.companyId, projectId);
  const parsed = phaseSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/projects/${projectId}?error=phase`);
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${phases.position}), -1)` })
    .from(phases).where(eq(phases.projectId, projectId));
  await db.insert(phases).values({ ...parsed.data, projectId, position: Number(max) + 1 });
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}`);
}

export async function updatePhase(phaseId: string, formData: FormData) {
  const user = await requireUser();
  const phase = await ownPhase(user.companyId, phaseId);
  const parsed = phaseSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect(`/projects/${phase.projectId}?error=phase`);
  await db.update(phases).set(parsed.data).where(eq(phases.id, phaseId));
  revalidatePath(`/projects/${phase.projectId}`);
  redirect(`/projects/${phase.projectId}`);
}

export async function setPhaseStatus(phaseId: string, status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED') {
  const user = await requireUser();
  const phase = await ownPhase(user.companyId, phaseId);
  await db.update(phases).set({ status }).where(eq(phases.id, phaseId));
  revalidatePath(`/projects/${phase.projectId}`);
  revalidatePath('/dashboard');
}

export async function movePhase(phaseId: string, direction: 'up' | 'down') {
  const user = await requireUser();
  const phase = await ownPhase(user.companyId, phaseId);
  await normalize(phase.projectId);
  const rows = await db.select().from(phases)
    .where(eq(phases.projectId, phase.projectId)).orderBy(asc(phases.position));
  const i = rows.findIndex((r) => r.id === phaseId);
  const j = direction === 'up' ? i - 1 : i + 1;
  if (i >= 0 && j >= 0 && j < rows.length) {
    await db.transaction(async (tx) => {
      await tx.update(phases).set({ position: j }).where(eq(phases.id, rows[i].id));
      await tx.update(phases).set({ position: i }).where(eq(phases.id, rows[j].id));
    });
  }
  revalidatePath(`/projects/${phase.projectId}`);
}

export async function deletePhase(phaseId: string) {
  const user = await requireUser();
  const phase = await ownPhase(user.companyId, phaseId);
  await db.delete(phases).where(eq(phases.id, phaseId));
  await normalize(phase.projectId);
  revalidatePath(`/projects/${phase.projectId}`);
  revalidatePath('/dashboard');
}
