import { asc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { createSite, deleteSite, saveBranding } from '@/lib/actions';
import { ConfirmButton } from '@/components/ConfirmButton';

export default async function SettingsPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const { company } = await requireUser();
  const sites = await db.select().from(schema.sites).where(eq(schema.sites.companyId, company.id)).orderBy(asc(schema.sites.name));
  const err = searchParams.error;
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {searchParams.saved && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      {err && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {err === 'logo' ? 'Logo must be a PNG, JPG, WebP or SVG under 512 KB.' : err === 'site' ? 'Site name is required.' : 'Please check the values and try again.'}
        </p>
      )}

      <section className="card p-6">
        <h2 className="mb-1 text-lg font-semibold">Company branding</h2>
        <p className="mb-5 text-sm text-slate-500">Your name, logo and colors appear across the PM dashboard and the client portal.</p>
        <form action={saveBranding} className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="name">Company name</label>
            <input id="name" name="name" defaultValue={company.name} required maxLength={80} className="input" /></div>
          <div><label className="label" htmlFor="primaryColor">Primary color</label>
            <input id="primaryColor" name="primaryColor" type="color" defaultValue={company.primaryColor} className="h-10 w-full cursor-pointer rounded-lg border border-slate-300" /></div>
          <div><label className="label" htmlFor="accentColor">Accent color</label>
            <input id="accentColor" name="accentColor" type="color" defaultValue={company.accentColor} className="h-10 w-full cursor-pointer rounded-lg border border-slate-300" /></div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="logo">Logo (PNG, JPG, WebP, SVG — max 512 KB)</label>
            <div className="flex items-center gap-4">
              {company.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={company.logoUrl} alt="Current logo" className="h-12 w-auto rounded border border-slate-200 bg-white object-contain p-1" />
              )}
              <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="text-sm" />
            </div>
            {company.logoUrl && (
              <label className="mt-2 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="removeLogo" /> Remove current logo</label>
            )}
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">Save branding</button></div>
        </form>
      </section>

      <section className="card p-6">
        <h2 className="mb-1 text-lg font-semibold">Sites</h2>
        <p className="mb-5 text-sm text-slate-500">Register physical sites, then attach projects to them.</p>
        <ul className="mb-5 divide-y divide-slate-100">
          {sites.length === 0 && <li className="py-2 text-sm text-slate-400">No sites yet.</li>}
          {sites.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2">
              <div><p className="text-sm font-medium">{s.name}</p>{s.address && <p className="text-xs text-slate-500">{s.address}</p>}</div>
              <form action={deleteSite.bind(null, s.id)}>
                <ConfirmButton message={`Delete site "${s.name}"? Projects on it are kept.`} className="btn-danger">Delete</ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
        <form action={createSite} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input name="name" placeholder="Site name" required maxLength={120} className="input" />
          <input name="address" placeholder="Address (optional)" className="input" />
          <button className="btn-accent">Add site</button>
        </form>
      </section>
    </div>
  );
}
