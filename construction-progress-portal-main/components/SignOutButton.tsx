'use client';

import { logout } from '@/lib/actions';

/** Signs out and asks the service worker to forget cached pages (shared phones). */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={logout} onSubmit={() => navigator.serviceWorker?.controller?.postMessage('clear')}>
      <button className={className}>Sign out</button>
    </form>
  );
}
