import Link from 'next/link';
export default function NotFound() {
  return <div className="card p-8 text-center"><p className="mb-4 text-sm">Project not found or not assigned to you.</p><Link href="/field" className="btn-primary">Back</Link></div>;
}
