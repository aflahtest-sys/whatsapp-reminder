import Link from 'next/link';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { assignedSiteIds, requireEngineer } from '@/lib/session';
import { completionPercent } from '@/lib/progress';
import { ProgressBar } from '@/components/ui';

export default async function FieldHome() {
  const user = await requireEngineer();
  const siteIds = await assignedSiteIds(user.id);
  const projects = siteIds.length === 0 ? [] : await db.query.projects.findMany({
    where: and(eq(schema.projects.companyId, user.companyId), inArray(schema.projects.siteId, siteIds), ne(schema.projects.status, 'COMPLETED')),
    with: { site: true, phases: true },
  });
  return (
    <>
      <div><h1 className="text-xl font-semibold">Hi {user.name.split(' ')[0]}</h1>
        <p className="text-sm text-slate-500">Choose a project to post an update.</p></div>
      {projects.length === 0 && (
        <div className="card p-6 text-center text-sm text-slate-600">
          {siteIds.length === 0 ? 'You are not assigned to any site yet. Ask your project manager.' : 'No active projects on your sites right now.'}
        </div>
      )}
      {projects.map((p) => {
        const pct = completionPercent(p.phases);
        return (
          <Link key={p.id} href={`/field/${p.id}`} className="card block p-4 active:bg-slate-50">
            <p className="font-semibold">{p.name}</p>
            <p className="mb-3 text-sm text-slate-500">{p.site?.name}</p>
            <div className="mb-1 text-right text-xs font-medium">{pct}%</div>
            <ProgressBar value={pct} />
          </Link>
        );
      })}
    </>
  );
}
