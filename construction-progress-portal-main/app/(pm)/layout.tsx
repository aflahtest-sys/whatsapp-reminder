import Link from 'next/link';
import { logout } from '@/lib/actions';
import { requireUser } from '@/lib/session';

export default async function PmLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { company } = user;
  return (
    <div className="min-h-screen">
      <header className="bg-brand text-brand-fg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-3">
            {company.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={company.logoUrl} alt="" className="h-9 w-auto rounded bg-white/90 object-contain p-0.5" />
            )}
            <span className="text-lg font-semibold">{company.name}</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/dashboard" className="rounded-lg px-3 py-1.5 hover:bg-white/10">Dashboard</Link>
            <Link href="/team" className="rounded-lg px-3 py-1.5 hover:bg-white/10">Team</Link>
            <Link href="/settings" className="rounded-lg px-3 py-1.5 hover:bg-white/10">Settings</Link>
            <form action={logout}><button className="rounded-lg px-3 py-1.5 hover:bg-white/10">Sign out</button></form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
