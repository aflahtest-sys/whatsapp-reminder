import Link from 'next/link';
import type { Viewport } from 'next';
import { requireEngineer } from '@/lib/session';
import { PwaRegister } from '@/components/PwaRegister';
import { SignOutButton } from '@/components/SignOutButton';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1e293b' };

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEngineer();
  return (
    <div className="min-h-screen pb-10">
      <PwaRegister />
      <header className="sticky top-0 z-10 bg-brand text-brand-fg">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <Link href="/field" className="flex items-center gap-2">
            {user.company.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.company.logoUrl} alt="" className="h-8 w-auto rounded bg-white/90 object-contain p-0.5" />
            )}
            <span className="font-semibold">{user.company.name}</span>
          </Link>
          <SignOutButton className="rounded-lg px-3 py-1.5 text-sm hover:bg-white/10" />
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-4 px-4 py-5">{children}</main>
    </div>
  );
}
