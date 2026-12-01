import Link from 'next/link';
export default function NotFound() {
  return <div className="card p-10 text-center"><p className="mb-4">Project not found.</p><Link href="/dashboard" className="btn-primary">Back to dashboard</Link></div>;
}
