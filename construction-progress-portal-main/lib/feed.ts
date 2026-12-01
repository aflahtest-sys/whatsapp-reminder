import { desc, eq } from 'drizzle-orm';
import { db, schema } from './db';

/** Newest-first updates for a project, with media, author and phase names. */
export async function getFeed(projectId: string, limit = 50) {
  const rows = await db.query.updates.findMany({
    where: eq(schema.updates.projectId, projectId),
    orderBy: desc(schema.updates.createdAt),
    limit,
    with: { media: true, author: { columns: { name: true } }, phase: { columns: { name: true } } },
  });
  return rows.map((u) => ({
    id: u.id,
    note: u.note,
    createdAt: u.createdAt,
    author: u.author?.name ?? null,
    phase: u.phase?.name ?? null,
    media: u.media.map((m) => ({ id: m.id, kind: m.kind })).sort((a, b) => a.id.localeCompare(b.id)),
  }));
}
export type FeedItem = Awaited<ReturnType<typeof getFeed>>[number];
