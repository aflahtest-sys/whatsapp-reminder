export const metadata = { robots: { index: false } };

export default function LinkExpired({ searchParams }: { searchParams: { why?: string } }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card max-w-sm p-8 text-center">
        <h1 className="mb-2 text-lg font-semibold">{searchParams.why === 'rate' ? 'Too many attempts' : 'This link is no longer valid'}</h1>
        <p className="text-sm text-slate-600">
          {searchParams.why === 'rate'
            ? 'Please wait a few minutes and open your link again.'
            : 'It may have expired or been replaced. Please ask your project manager to send you a new link.'}
        </p>
      </div>
    </main>
  );
}
