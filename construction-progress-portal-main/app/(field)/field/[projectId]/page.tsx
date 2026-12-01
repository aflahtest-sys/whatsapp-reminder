import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { assignedSiteIds, requireEngineer } from '@/lib/session';
import { getFeed } from '@/lib/feed';
import { CaptureForm } from '@/components/CaptureForm';
import { UpdateCard } from '@/components/UpdateCard';

export default async function FieldProject({ params }: { params: { projectId: string } }) {
  const user = await requireEngineer();
  const project = await db.query.projects.findFirst({
    where: and(eq(schema.projects.id, params.projectId), eq(schema.projects.companyId, user.companyId)),
  });
  const siteIds = await assignedSiteIds(user.id);
  if (!project || !project.siteId || !siteIds.includes(project.siteId)) notFound();
  const phases = await db.select({ id: schema.phases.id, name: schema.phases.name })
    .from(schema.phases).where(eq(schema.phases.projectId, project.id)).orderBy(asc(schema.phases.position));
  const feed = await getFeed(project.id, 15);
  return (
    <>
      <div>
        <Link href="/field" className="text-sm text-slate-500">← Projects</Link>
        <h1 className="text-xl font-semibold">{project.name}</h1>
      </div>
      <CaptureForm projectId={project.id} phases={phases} />
      <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent updates</h2>
      {feed.length === 0 && <p className="text-sm text-slate-400">Nothing posted yet.</p>}
      {feed.map((u) => <UpdateCard key={u.id} item={u} />)}
    </>
  );
}
