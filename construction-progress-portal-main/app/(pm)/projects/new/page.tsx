import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { db, schema } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { createProject } from '@/lib/actions';
import { ProjectForm } from '@/components/ProjectForm';

export default async function NewProjectPage({ searchParams }: { searchParams: { error?: string } }) {
  const user = await requireUser();
  const sites = await db.select().from(schema.sites).where(eq(schema.sites.companyId, user.companyId)).orderBy(asc(schema.sites.name));
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:underline">← Dashboard</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">New project</h1>
      {searchParams.error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Please check the highlighted values and try again.</p>}
      <div className="card p-6"><ProjectForm action={createProject} sites={sites} submitLabel="Create project" showTemplate /></div>
    </div>
  );
}
