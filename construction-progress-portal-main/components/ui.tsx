import type { ProjectStatus, PhaseStatus } from '@/lib/labels';
import { PHASE_STATUS_LABEL, PROJECT_STATUS_LABEL } from '@/lib/labels';

const projectTone: Record<ProjectStatus, string> = {
  PLANNING: 'bg-slate-100 text-slate-700',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  ON_HOLD: 'bg-amber-100 text-amber-800',
  COMPLETED: 'bg-sky-100 text-sky-800',
};
const phaseTone: Record<PhaseStatus, string> = {
  NOT_STARTED: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-amber-100 text-amber-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
};

export function ProjectBadge({ status }: { status: ProjectStatus }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${projectTone[status]}`}>{PROJECT_STATUS_LABEL[status]}</span>;
}
export function PhaseBadge({ status }: { status: PhaseStatus }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${phaseTone[status]}`}>{PHASE_STATUS_LABEL[status]}</span>;
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

/** Segmented milestone bar: one segment per phase. */
export function PhaseSegments({ phases }: { phases: { id: string; name: string; status: PhaseStatus }[] }) {
  if (phases.length === 0) return <p className="text-xs text-slate-400">No phases defined yet</p>;
  return (
    <div className="flex gap-1">
      {phases.map((p) => (
        <div
          key={p.id}
          title={`${p.name} — ${PHASE_STATUS_LABEL[p.status]}`}
          className={`h-2 flex-1 rounded-full ${p.status === 'COMPLETED' ? 'bg-accent' : p.status === 'IN_PROGRESS' ? 'bg-accent/40' : 'bg-slate-200'}`}
        />
      ))}
    </div>
  );
}

export function fmtDate(d: Date | null | undefined) {
  return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
}
export function inputDate(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : '';
}
