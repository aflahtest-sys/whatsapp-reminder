import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getUser, homeFor } from '@/lib/session';
import { login } from '@/lib/actions';

export default async function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  const current = await getUser();
  if (current) redirect(homeFor(current.role));
  const company = await db.query.companies.findFirst();
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand px-4">
      <div className="card w-full max-w-sm p-8">
        <div className="mb-6 text-center">
          {company?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logoUrl} alt="" className="mx-auto mb-3 h-14 w-auto object-contain" />
          )}
          <h1 className="text-xl font-semibold">{company?.name ?? 'Project Portal'}</h1>
          <p className="text-sm text-slate-500">Staff sign in</p>
        </div>
        {searchParams.error && (
          <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{searchParams.error === 'rate' ? 'Too many attempts. Please wait a few minutes.' : 'Please enter a username.'}</p>
        )}
        <form action={login} className="space-y-4">
          <div><label className="label" htmlFor="username">Username</label>
            <input id="username" name="username" type="text" required autoFocus autoComplete="username" className="input" /></div>
          <button className="btn-accent w-full">Sign in</button>
        </form>
      </div>
    </main>
  );
}
