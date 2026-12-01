import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { assignedSiteIds, getUser } from '@/lib/session';
import { createId } from '@/lib/id';
import { deleteObject, putObject } from '@/lib/storage';
import { rateLimit } from '@/lib/ratelimit';
import {
  IMAGE_TYPES, MAX_IMAGES, MAX_IMAGE_BYTES, MAX_NOTE, MAX_VIDEO_BYTES, VIDEO_TYPES, kindOf, sniffMime,
} from '@/lib/media-rules';

export const runtime = 'nodejs';
export const maxDuration = 60;

const EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
};

/** Site engineers post a field update: note + photos/video. Idempotent on clientRequestId. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user || user.role !== 'SITE_ENGINEER') return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  if (!rateLimit(`upload:${user.id}`, 60, 60_000)) return NextResponse.json({ error: 'Slow down' }, { status: 429 });

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: 'Invalid form' }, { status: 400 }); }

  const projectId = String(form.get('projectId') ?? '');
  const note = String(form.get('note') ?? '').trim().slice(0, MAX_NOTE);
  const phaseId = String(form.get('phaseId') ?? '') || null;
  const clientRequestId = String(form.get('clientRequestId') ?? '').slice(0, 64) || null;
  const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);

  if (!note && files.length === 0) return NextResponse.json({ error: 'Add a note or a photo' }, { status: 400 });
  if (files.length > MAX_IMAGES) return NextResponse.json({ error: `Max ${MAX_IMAGES} files` }, { status: 400 });

  // Engineer must be assigned to the project's site.
  const project = await db.query.projects.findFirst({
    where: and(eq(schema.projects.id, projectId), eq(schema.projects.companyId, user.companyId)),
  });
  const siteIds = await assignedSiteIds(user.id);
  if (!project || !project.siteId || !siteIds.includes(project.siteId)) {
    return NextResponse.json({ error: 'Not assigned to this project' }, { status: 403 });
  }
  if (phaseId) {
    const ph = await db.query.phases.findFirst({ where: and(eq(schema.phases.id, phaseId), eq(schema.phases.projectId, projectId)) });
    if (!ph) return NextResponse.json({ error: 'Unknown phase' }, { status: 400 });
  }

  // Idempotency: a retried offline submission returns the original update.
  if (clientRequestId) {
    const dup = await db.query.updates.findFirst({
      where: and(eq(schema.updates.authorId, user.id), eq(schema.updates.clientRequestId, clientRequestId)),
    });
    if (dup) return NextResponse.json({ id: dup.id, duplicate: true });
  }

  // Validate every file before storing anything.
  const prepared: { buf: Buffer; mime: string }[] = [];
  for (const f of files) {
    const buf = Buffer.from(await f.arrayBuffer());
    const mime = sniffMime(buf);
    const isVideo = mime ? VIDEO_TYPES.includes(mime) : false;
    if (!mime || !(IMAGE_TYPES.includes(mime) || isVideo)) {
      return NextResponse.json({ error: `${f.name}: unsupported file type` }, { status: 400 });
    }
    if (buf.length > (isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
      return NextResponse.json({ error: `${f.name}: file too large` }, { status: 413 });
    }
    prepared.push({ buf, mime });
  }

  const updateId = createId();
  const stored: { id: string; key: string; mime: string; size: number }[] = [];
  try {
    for (const p of prepared) {
      const id = createId();
      const key = `${user.companyId}/${projectId}/${id}.${EXT[p.mime]}`;
      await putObject(key, p.buf, p.mime);
      stored.push({ id, key, mime: p.mime, size: p.buf.length });
    }
    await db.transaction(async (tx) => {
      await tx.insert(schema.updates).values({ id: updateId, projectId, authorId: user.id, phaseId, note: note || null, clientRequestId });
      if (stored.length) {
        await tx.insert(schema.media).values(stored.map((s) => ({
          id: s.id, updateId, kind: kindOf(s.mime), mime: s.mime, size: s.size, storageKey: s.key,
        })));
      }
    });
  } catch (e) {
    await Promise.all(stored.map((s) => deleteObject(s.key)));
    console.error('update failed', e);
    return NextResponse.json({ error: 'Could not save update' }, { status: 500 });
  }
  return NextResponse.json({ id: updateId });
}
