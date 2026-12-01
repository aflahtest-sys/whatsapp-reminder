import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { completionPercent } from '@/lib/progress';
import { PhaseSegments, ProgressBar, ProjectBadge, fmtDate } from '@/components/ui';

export default async function DashboardPage() {
  const user = await requireUser();
  const projects = await db.query.projects.findMany({
    where: (p, { eq }) => eq(p.companyId, user.companyId),
    orderBy: (p) => desc(p.updatedAt),
    with: { site: true, phases: { orderBy: (ph, { asc }) => asc(ph.position) } },
  });
  const active = projects.filter((p) => p.status === 'ACTIVE').length;
  const done = projects.filter((p) => p.status === 'COMPLETED').length;
  const onHold = projects.filter((p) => p.status === 'ON_HOLD').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Welcome back, {user.name.split(' ')[0]}</h1>
          <p className="text-sm text-slate-500">Overview of all projects</p>
        </div>
        <Link href="/projects/new" className="btn-accent">+ New project</Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Total projects', projects.length],
          ['Active', active],
          ['On hold', onHold],
          ['Completed', done],
        ].map(([label, n]) => (
          <div key={label as string} className="card p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-semibold">{n}</p>
          </div>
        ))}
      </div>

      {projects.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="mb-4 text-slate-600">No projects yet. Create your first one to define its timeline.</p>
          <Link href="/projects/new" className="btn-primary">Create project</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const pct = completionPercent(p.phases);
            const current = p.phases.find((ph) => ph.status === 'IN_PROGRESS') ?? p.phases.find((ph) => ph.status === 'NOT_STARTED');
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="card block p-5 transition hover:shadow-md">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{p.name}</h2>
                    <p className="text-sm text-slate-500">{p.clientName}{p.site ? ` · ${p.site.name}` : ''}</p>
                  </div>
                  <ProjectBadge status={p.status} />
                </div>
                <div className="mb-1 flex justify-between text-sm"><span className="text-slate-600">{current ? `Current: ${current.name}` : p.phases.length ? 'All phases complete' : 'No timeline yet'}</span><span className="font-medium">{pct}%</span></div>
                <ProgressBar value={pct} />
                <div className="mt-3"><PhaseSegments phases={p.phases} /></div>
                <p className="mt-3 text-xs text-slate-400">Target end: {fmtDate(p.endDate)}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
