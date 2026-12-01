import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { assignedSiteIds, getClientAccess, getUser } from '@/lib/session';
import { getObject } from '@/lib/storage';
import { Readable } from 'node:stream';

export const runtime = 'nodejs';

/** Serves media only to: staff of the owning company (engineers: their sites), or a client with a valid link for that project. */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const m = await db.query.media.findFirst({
    where: eq(schema.media.id, params.id),
    with: { update: { with: { project: true } } },
  });
  if (!m) return new NextResponse('Not found', { status: 404 });
  const project = m.update.project;

  let allowed = false;
  const user = await getUser();
  if (user && user.companyId === project.companyId) {
    allowed = user.role === 'ADMIN' || (!!project.siteId && (await assignedSiteIds(user.id)).includes(project.siteId));
  }
  if (!allowed) {
    const link = await getClientAccess();
    allowed = !!link && link.projectId === project.id;
  }
  if (!allowed) return new NextResponse('Forbidden', { status: 403 });

  const rangeHeader = req.headers.get('range');
  let range: { start: number; end: number } | undefined;
  const match = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(m.size - Number(match[2]), 0);
    const end = match[1] && match[2] ? Number(match[2]) : m.size - 1;
    if (start > end || start >= m.size) return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${m.size}` } });
    range = { start, end: Math.min(end, m.size - 1) };
  }

  let obj;
  try { obj = await getObject(m.storageKey, range); } catch { return new NextResponse('Not found', { status: 404 }); }
  const headers: Record<string, string> = {
    'Content-Type': m.mime,
    'Content-Length': String(obj.size),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
  };
  if (range) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${obj.total}`;
  return new NextResponse(Readable.toWeb(obj.body) as unknown as ReadableStream, { status: range ? 206 : 200, headers });
}
