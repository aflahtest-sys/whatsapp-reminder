import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { addPhase, deletePhase, deleteProject, movePhase, setPhaseStatus, updatePhase, updateProject } from '@/lib/actions';
import { completionPercent } from '@/lib/progress';
import { PHASE_STATUS_LABEL } from '@/lib/labels';
import { PhaseBadge, ProgressBar, ProjectBadge, fmtDate, inputDate } from '@/components/ui';
import { ProjectForm } from '@/components/ProjectForm';
import { AddPhaseForm } from '@/components/AddPhaseForm';
import { CopyLink } from '@/components/CopyLink';
import { UpdateCard } from '@/components/UpdateCard';
import { getFeed } from '@/lib/feed';
import { decryptToken } from '@/lib/crypto';
import { createClientLink, deleteUpdate, revokeClientLink } from '@/lib/team-actions';
import { ConfirmButton } from '@/components/ConfirmButton';

const STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const;

export default async function ProjectPage({
  params, searchParams,
}: { params: { id: string }; searchParams: { saved?: string; error?: string; link?: string } }) {
  const user = await requireUser();
  const project = await db.query.projects.findFirst({
    where: and(eq(schema.projects.id, params.id), eq(schema.projects.companyId, user.companyId)),
    with: { site: true, phases: { orderBy: (ph, { asc }) => asc(ph.position) } },
  });
  if (!project) notFound();
  const sites = await db.select().from(schema.sites).where(eq(schema.sites.companyId, user.companyId)).orderBy(asc(schema.sites.name));
  const pct = completionPercent(project.phases);
  const links = await db.select().from(schema.clientLinks).where(eq(schema.clientLinks.projectId, project.id)).orderBy(desc(schema.clientLinks.createdAt));
  const feed = await getFeed(project.id, 30);
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000';
  const now = Date.now();

  return (
    <div className="space-y-8">
      <div>
        <Link href="/dashboard" className="text-sm text-slate-500 hover:underline">← Dashboard</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{project.name}</h1>
            <ProjectBadge status={project.status} />
          </div>
          <p className="text-sm text-slate-500">
            {project.clientName}{project.site ? ` · ${project.site.name}` : ''} · {fmtDate(project.startDate)} → {fmtDate(project.endDate)}
          </p>
        </div>
      </div>

      {searchParams.saved && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      {searchParams.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Please check the values and try again.</p>}

      <section className="card p-6">
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-lg font-semibold">Master timeline</h2>
          <span className="text-2xl font-semibold">{pct}%</span>
        </div>
        <ProgressBar value={pct} />
        <p className="mb-5 mt-2 text-xs text-slate-500">Completion counts finished phases fully and in-progress phases as half, weighted by each phase&apos;s size.</p>

        {project.phases.length === 0 && <p className="mb-4 text-sm text-slate-400">No phases yet. Add the first milestone below.</p>}
        <ol className="space-y-3">
          {project.phases.map((ph, i) => (
            <li key={ph.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{ph.name}</p>
                  <p className="text-xs text-slate-500">{fmtDate(ph.startDate)} → {fmtDate(ph.endDate)} · weight {ph.weight}</p>
                </div>
                <PhaseBadge status={ph.status} />
                <div className="flex gap-1">
                  {STATUSES.map((s) => (
                    <form key={s} action={setPhaseStatus.bind(null, ph.id, s)}>
                      <button disabled={ph.status === s} className="btn-ghost px-2 py-1 text-xs" title={`Mark ${PHASE_STATUS_LABEL[s].toLowerCase()}`}>{PHASE_STATUS_LABEL[s]}</button>
                    </form>
                  ))}
                </div>
                <div className="flex gap-1">
                  <form action={movePhase.bind(null, ph.id, 'up')}><button disabled={i === 0} className="btn-ghost px-2 py-1 text-xs" aria-label="Move up">↑</button></form>
                  <form action={movePhase.bind(null, ph.id, 'down')}><button disabled={i === project.phases.length - 1} className="btn-ghost px-2 py-1 text-xs" aria-label="Move down">↓</button></form>
                </div>
              </div>
              {ph.notes && <p className="mt-2 pl-10 text-sm text-slate-600">{ph.notes}</p>}
              <details className="mt-3 pl-10">
                <summary className="cursor-pointer text-xs font-medium text-slate-500">Edit phase</summary>
                <form action={updatePhase.bind(null, ph.id)} className="mt-3 grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3"><label className="label">Name</label><input name="name" defaultValue={ph.name} required maxLength={120} className="input" /></div>
                  <div><label className="label">Weight (1–100)</label><input name="weight" type="number" min={1} max={100} defaultValue={ph.weight} className="input" /></div>
                  <div><label className="label">Start</label><input name="startDate" type="date" defaultValue={inputDate(ph.startDate)} className="input" /></div>
                  <div><label className="label">End</label><input name="endDate" type="date" defaultValue={inputDate(ph.endDate)} className="input" /></div>
                  <div className="sm:col-span-4"><label className="label">Notes</label><input name="notes" defaultValue={ph.notes ?? ''} maxLength={500} className="input" /></div>
                  <div className="flex gap-2 sm:col-span-4">
                    <button className="btn-primary">Save phase</button>
                  </div>
                </form>
                <form action={deletePhase.bind(null, ph.id)} className="mt-2">
                  <ConfirmButton message={`Delete phase "${ph.name}"?`} className="btn-danger">Delete phase</ConfirmButton>
                </form>
              </details>
            </li>
          ))}
        </ol>

        <AddPhaseForm action={addPhase.bind(null, project.id)} />
      </section>

      <section id="client-access" className="card p-6">
        <h2 className="mb-1 text-lg font-semibold">Client access</h2>
        <p className="mb-4 text-sm text-slate-500">Create a private link for {project.clientName}. They open it on their phone — no account or password. You can revoke it anytime.</p>
        {searchParams.link && (
          <div className="mb-5 rounded-lg border border-accent p-4">
            <p className="mb-2 text-sm font-medium">New link — copy it now, it is only shown once:</p>
            <CopyLink url={`${appUrl}/c/${searchParams.link}`} message={`Hello ${project.clientName}, follow the progress of ${project.name} here:`} />
          </div>
        )}
        <form action={createClientLink.bind(null, project.id)} className="mb-5 grid gap-3 sm:grid-cols-[1fr_130px_auto]">
          <input name="label" placeholder="Label, e.g. Mr Khalid (phone)" maxLength={60} className="input" />
          <select name="days" defaultValue="90" className="input"><option value="30">30 days</option><option value="90">90 days</option><option value="180">180 days</option><option value="365">1 year</option></select>
          <button className="btn-accent">Create link</button>
        </form>
        <ul className="divide-y divide-slate-100">
          {links.length === 0 && <li className="py-2 text-sm text-slate-400">No links yet.</li>}
          {links.map((l) => {
            const state = l.revokedAt ? 'Revoked' : l.expiresAt.getTime() < now ? 'Expired' : 'Active';
            return (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div><span className="font-medium">{l.label}</span>
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${state === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{state}</span>
                  <p className="text-xs text-slate-500">Expires {fmtDate(l.expiresAt)} · {l.lastUsedAt ? `last opened ${fmtDate(l.lastUsedAt)}` : 'never opened'}</p></div>
                {state === 'Active' && <form action={revokeClientLink.bind(null, l.id)}><ConfirmButton message="Revoke this link? The client loses access immediately." className="btn-danger">Revoke</ConfirmButton></form>}
                {state === 'Active' && (() => {
                  const t = decryptToken(l.tokenEnc);
                  return (
                    <div className="w-full">
                      {t ? (
                        <details className="rounded-lg bg-slate-50 p-3">
                          <summary className="cursor-pointer text-xs font-medium text-slate-600">Show link to copy or resend</summary>
                          <div className="mt-3"><CopyLink url={`${appUrl}/c/${t}`} message={`Hello ${project.clientName}, follow the progress of ${project.name} here:`} /></div>
                        </details>
                      ) : (
                        <p className="text-xs text-slate-400">This older link can&apos;t be shown again. Create a new one if the client lost it.</p>
                      )}
                    </div>
                  );
                })()}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Site feed <span className="text-sm font-normal text-slate-500">(what your client sees)</span></h2>
        {feed.length === 0 && <p className="text-sm text-slate-400">No updates yet. Site engineers post from the mobile capture screen.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {feed.map((u) => (
            <UpdateCard key={u.id} item={u} actions={
              <form action={deleteUpdate.bind(null, u.id)}><ConfirmButton message="Delete this update and its media?" className="text-red-600 hover:underline">Delete</ConfirmButton></form>} />
          ))}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="mb-4 text-lg font-semibold">Project details</h2>
        <ProjectForm action={updateProject.bind(null, project.id)} project={project} sites={sites} submitLabel="Save changes" />
      </section>

      <section className="card border-red-200 p-6">
        <h2 className="mb-1 text-lg font-semibold text-red-700">Danger zone</h2>
        <p className="mb-3 text-sm text-slate-500">Deleting a project removes its timeline permanently.</p>
        <form action={deleteProject.bind(null, project.id)}>
          <ConfirmButton message={`Delete project "${project.name}" and all its phases?`} className="btn-danger">Delete project</ConfirmButton>
        </form>
      </section>
    </div>
  );
}
