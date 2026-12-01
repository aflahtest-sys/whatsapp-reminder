import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { acceptInvite } from '@/lib/team-actions';
import { hashToken } from '@/lib/tokens';

export default async function InvitePage({ params, searchParams }: { params: { token: string }; searchParams: { error?: string } }) {
  const invite = await db.query.invites.findFirst({
    where: and(eq(schema.invites.tokenHash, hashToken(params.token)), isNull(schema.invites.usedAt), gt(schema.invites.expiresAt, new Date())),
  });
  const company = invite ? await db.query.companies.findFirst({ where: eq(schema.companies.id, invite.companyId) }) : null;
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand px-4">
      <div className="card w-full max-w-sm p-8">
        {!invite ? (
          <p className="text-center text-sm text-slate-600">This invitation link is invalid, expired or already used. Ask your project manager for a new one.</p>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Welcome, {invite.name}</h1>
            <p className="mb-5 text-sm text-slate-500">Set a password to join {company?.name} as a site engineer.</p>
            {searchParams.error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Password must be at least 8 characters.</p>}
            <form action={acceptInvite.bind(null, params.token)} className="space-y-4">
              <div><label className="label">Email</label><input value={invite.email} disabled className="input bg-slate-50" /></div>
              <div><label className="label" htmlFor="password">Choose a password</label>
                <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" className="input" /></div>
              <button className="btn-accent w-full">Create account</button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
