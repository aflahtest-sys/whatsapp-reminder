import { redirect } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { getClientAccess } from '@/lib/session';
import { getFeed } from '@/lib/feed';
import { completionPercent } from '@/lib/progress';
import { PHASE_STATUS_LABEL } from '@/lib/labels';
import { ProgressBar, ProjectBadge, fmtDate } from '@/components/ui';
import { UpdateCard } from '@/components/UpdateCard';

export const metadata = { title: 'Project progress', robots: { index: false, follow: false } };

export default async function Portal({ searchParams }: { searchParams: { all?: string } }) {
  const access = await getClientAccess();
  if (!access) redirect('/link-expired');
  const { project } = access;
  const company = project.company;

  const phases = await db.select().from(schema.phases).where(eq(schema.phases.projectId, project.id)).orderBy(asc(schema.phases.position));
  const site = project.siteId ? await db.query.sites.findFirst({ where: eq(schema.sites.id, project.siteId) }) : null;
  const limit = searchParams.all ? 200 : 20;
  const feed = await getFeed(project.id, limit + 1);
  const more = feed.length > limit;
  const pct = completionPercent(phases);
  const current = phases.find((p) => p.status === 'IN_PROGRESS') ?? phases.find((p) => p.status === 'NOT_STARTED');

  return (
    <div className="min-h-screen">
      <header className="bg-brand text-brand-fg">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          {company.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logoUrl} alt="" className="h-10 w-auto rounded bg-white/90 object-contain p-0.5" />
          )}
          <span className="text-lg font-semibold">{company.name}</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <section className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-semibold">{project.name}</h1>
              <p className="text-sm text-slate-500">Prepared for {project.clientName}{site ? ` · ${site.name}` : ''}</p>
            </div>
            <ProjectBadge status={project.status} />
          </div>

          <div className="mt-5 flex items-end justify-between">
            <div><p className="text-xs uppercase tracking-wide text-slate-500">Overall completion</p>
              <p className="text-5xl font-semibold" data-testid="pct">{pct}%</p></div>
            <div className="text-right text-xs text-slate-500">
              <p>Started {fmtDate(project.startDate)}</p><p>Target {fmtDate(project.endDate)}</p>
            </div>
          </div>
          <div className="mt-3"><ProgressBar value={pct} /></div>
          {current && <p className="mt-3 text-sm text-slate-600">Now: <span className="font-medium">{current.name}</span></p>}
        </section>

        {phases.length > 0 && (
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Milestones</h2>
            <ol className="space-y-0">
              {phases.map((p, i) => (
                <li key={p.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      p.status === 'COMPLETED' ? 'bg-accent text-accent-fg' : p.status === 'IN_PROGRESS' ? 'border-2 border-accent bg-white text-slate-900' : 'bg-slate-200 text-slate-500'}`}>
                      {p.status === 'COMPLETED' ? '✓' : i + 1}
                    </span>
                    {i < phases.length - 1 && <span className={`w-0.5 flex-1 ${p.status === 'COMPLETED' ? 'bg-accent' : 'bg-slate-200'}`} />}
                  </div>
                  <div className="pb-5">
                    <p className={`text-sm font-medium ${p.status === 'NOT_STARTED' ? 'text-slate-500' : ''}`}>{p.name}</p>
                    <p className="text-xs text-slate-500">{PHASE_STATUS_LABEL[p.status]}{p.endDate ? ` · target ${fmtDate(p.endDate)}` : ''}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">What&apos;s new</h2>
          {feed.length === 0 && <div className="card p-6 text-center text-sm text-slate-500">Updates from the site will appear here.</div>}
          {feed.slice(0, limit).map((u) => <UpdateCard key={u.id} item={u} showAuthor={false} />)}
          {more && <a href="/portal?all=1" className="btn-ghost w-full">Show older updates</a>}
        </section>

        <footer className="pt-4 text-center text-xs text-slate-400">Read-only view · {company.name}</footer>
      </main>
    </div>
  );
}
