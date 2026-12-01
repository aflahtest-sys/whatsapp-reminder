import { asc, eq, gt, and, isNull } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { inviteEngineer, removeEngineer, revokeInvite, setEngineerSites } from '@/lib/team-actions';
import { ConfirmButton } from '@/components/ConfirmButton';
import { CopyLink } from '@/components/CopyLink';
import { fmtDate } from '@/components/ui';

export default async function TeamPage({ searchParams }: { searchParams: { invite?: string; error?: string; saved?: string } }) {
  const admin = await requireUser();
  const sites = await db.select().from(schema.sites).where(eq(schema.sites.companyId, admin.companyId)).orderBy(asc(schema.sites.name));
  const engineers = await db.select().from(schema.users)
    .where(and(eq(schema.users.companyId, admin.companyId), eq(schema.users.role, 'SITE_ENGINEER'))).orderBy(asc(schema.users.name));
  const assignments = await db.select().from(schema.siteAssignments);
  const pending = await db.select().from(schema.invites).where(
    and(eq(schema.invites.companyId, admin.companyId), isNull(schema.invites.usedAt), gt(schema.invites.expiresAt, new Date())));
  const base = process.env.APP_URL ?? 'http://localhost:3000';
  const err = searchParams.error;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Site team</h1>
      {searchParams.saved && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err === 'exists' ? 'That email already has an account.' : 'Please enter a name and a valid email.'}</p>}

      {searchParams.invite && (
        <div className="card border-accent p-5">
          <p className="mb-2 text-sm font-medium">Invitation created — send this link to the engineer (valid 7 days, works once):</p>
          <CopyLink url={`${base}/invite/${searchParams.invite}`} />
        </div>
      )}

      <section className="card p-6">
        <h2 className="mb-1 text-lg font-semibold">Invite a site engineer</h2>
        <p className="mb-4 text-sm text-slate-500">They open the link, choose a password, and land on the mobile capture screen for their assigned sites.</p>
        {sites.length === 0 && <p className="mb-3 text-sm text-amber-700">Add a site in Settings first so you can assign them to it.</p>}
        <form action={inviteEngineer} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" required className="input" /></div>
          <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" /></div>
          <fieldset className="sm:col-span-2"><legend className="label">Sites</legend>
            <div className="flex flex-wrap gap-3">
              {sites.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="siteIds" value={s.id} /> {s.name}</label>)}
            </div></fieldset>
          <div className="sm:col-span-2"><button className="btn-accent">Create invite link</button></div>
        </form>
      </section>

      {pending.length > 0 && (
        <section className="card p-6">
          <h2 className="mb-3 text-lg font-semibold">Pending invites</h2>
          <ul className="divide-y divide-slate-100">
            {pending.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                <span>{i.name} · {i.email} <span className="text-slate-400">· expires {fmtDate(i.expiresAt)}</span></span>
                <form action={revokeInvite.bind(null, i.id)}><button className="btn-danger">Revoke</button></form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-6">
        <h2 className="mb-3 text-lg font-semibold">Engineers</h2>
        {engineers.length === 0 && <p className="text-sm text-slate-400">No engineers yet.</p>}
        <ul className="space-y-4">
          {engineers.map((e) => {
            const mine = new Set(assignments.filter((a) => a.userId === e.id).map((a) => a.siteId));
            return (
              <li key={e.id} className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div><p className="font-medium">{e.name}</p><p className="text-xs text-slate-500">{e.email}</p></div>
                  <form action={removeEngineer.bind(null, e.id)}>
                    <ConfirmButton message={`Remove ${e.name}? They will lose access immediately.`} className="btn-danger">Remove</ConfirmButton>
                  </form>
                </div>
                <form action={setEngineerSites.bind(null, e.id)} className="flex flex-wrap items-center gap-3">
                  {sites.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="siteIds" value={s.id} defaultChecked={mine.has(s.id)} /> {s.name}
                    </label>
                  ))}
                  {sites.length > 0 && <button className="btn-ghost ml-auto">Save sites</button>}
                </form>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
