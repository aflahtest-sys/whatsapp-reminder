import type { Metadata } from 'next';
import './globals.css';
import { getClientAccess, getUser } from '@/lib/session';
import { db } from '@/lib/db';
import { hexToRgbTriplet, readableTextTriplet } from '@/lib/progress';

export const metadata: Metadata = { title: 'Project Portal', description: 'Construction client progress portal' };
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Theme comes from the logged-in company, or the first company on the login screen.
  const user = await getUser();
  const company = user?.company ?? (await getClientAccess())?.project.company ?? (await db.query.companies.findFirst());
  const primary = company?.primaryColor ?? '#1e293b';
  const accent = company?.accentColor ?? '#f59e0b';
  const vars = {
    '--brand': hexToRgbTriplet(primary),
    '--brand-fg': readableTextTriplet(primary),
    '--accent': hexToRgbTriplet(accent),
    '--accent-fg': readableTextTriplet(accent),
  } as React.CSSProperties;
  return (
    <html lang="en">
      <body style={vars} className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
