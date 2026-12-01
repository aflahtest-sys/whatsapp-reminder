'use client';

import { useRef } from 'react';

/** Wraps the add-phase server action so the inputs clear after each add. */
export function AddPhaseForm({ action }: { action: (formData: FormData) => void | Promise<void> }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={async (fd) => { await action(fd); ref.current?.reset(); }}
      className="mt-6 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-[1fr_90px_140px_140px_auto]"
    >
      <input name="name" placeholder="New phase name" required maxLength={120} className="input" />
      <input name="weight" type="number" min={1} max={100} defaultValue={1} title="Weight" className="input" />
      <input name="startDate" type="date" className="input" aria-label="Start date" />
      <input name="endDate" type="date" className="input" aria-label="End date" />
      <button className="btn-accent">Add phase</button>
    </form>
  );
}
