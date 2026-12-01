import type { Project, Site } from '@/db/schema';
import { inputDate } from './ui';

export function ProjectForm({
  action, project, sites, submitLabel, showTemplate,
}: {
  action: (formData: FormData) => void | Promise<void>;
  project?: Project;
  sites: Site[];
  submitLabel: string;
  showTemplate?: boolean;
}) {
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label" htmlFor="name">Project name</label>
        <input id="name" name="name" required maxLength={120} defaultValue={project?.name} className="input" /></div>
      <div><label className="label" htmlFor="clientName">Client name</label>
        <input id="clientName" name="clientName" required maxLength={120} defaultValue={project?.clientName} className="input" /></div>
      <div><label className="label" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={project?.status ?? 'PLANNING'} className="input">
          <option value="PLANNING">Planning</option><option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On hold</option><option value="COMPLETED">Completed</option>
        </select></div>
      <div><label className="label" htmlFor="clientEmail">Client email</label>
        <input id="clientEmail" name="clientEmail" type="email" defaultValue={project?.clientEmail ?? ''} className="input" /></div>
      <div><label className="label" htmlFor="clientPhone">Client phone / WhatsApp</label>
        <input id="clientPhone" name="clientPhone" defaultValue={project?.clientPhone ?? ''} className="input" /></div>
      <div><label className="label" htmlFor="siteId">Site</label>
        <select id="siteId" name="siteId" defaultValue={project?.siteId ?? ''} className="input">
          <option value="">— No site yet —</option>
          {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="startDate">Start</label>
          <input id="startDate" name="startDate" type="date" defaultValue={inputDate(project?.startDate)} className="input" /></div>
        <div><label className="label" htmlFor="endDate">Target end</label>
          <input id="endDate" name="endDate" type="date" defaultValue={inputDate(project?.endDate)} className="input" /></div>
      </div>
      <div className="sm:col-span-2"><label className="label" htmlFor="description">Description</label>
        <textarea id="description" name="description" rows={3} maxLength={500} defaultValue={project?.description ?? ''} className="input" /></div>
      {showTemplate && (
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" name="useTemplate" defaultChecked /> Start with the standard timeline (Site Prep → Foundation → Framing → MEP → Finishes → Handover)
        </label>
      )}
      <div className="sm:col-span-2"><button className="btn-primary">{submitLabel}</button></div>
    </form>
  );
}
