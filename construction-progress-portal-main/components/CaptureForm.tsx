'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { compressImage } from '@/lib/compress';
import { MAX_IMAGES, MAX_VIDEO_BYTES } from '@/lib/media-rules';
import { OutboxItem, outboxAdd, outboxAll, outboxRemove, sendItem } from '@/lib/outbox';

interface Picked { id: string; name: string; type: string; blob: Blob; preview: string }
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export function CaptureForm({ projectId, phases }: { projectId: string; phases: { id: string; name: string }[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [note, setNote] = useState('');
  const [phaseId, setPhaseId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [queue, setQueue] = useState<OutboxItem[]>([]);
  const flushing = useRef(false);

  const refreshQueue = useCallback(async () => {
    try { setQueue((await outboxAll()).filter((i) => i.projectId === projectId)); } catch { /* no IndexedDB */ }
  }, [projectId]);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      let sentAny = false;
      for (const item of (await outboxAll()).filter((i) => !i.error)) {
        const r = await sendItem(item);
        if (r === 'sent') { await outboxRemove(item.id); sentAny = true; }
        else if (r === 'auth') { setMsg({ tone: 'err', text: 'Your session expired. Sign in again — queued updates are kept.' }); break; }
        else if (r === 'retry') break; // still offline; try later
        else { await outboxAdd({ ...item, error: r.rejected }); }
      }
      await refreshQueue();
      if (sentAny) router.refresh();
    } finally { flushing.current = false; }
  }, [refreshQueue, router]);

  useEffect(() => {
    refreshQueue().then(flush);
    const on = () => flush();
    window.addEventListener('online', on);
    const t = setInterval(flush, 30_000);
    return () => { window.removeEventListener('online', on); clearInterval(t); };
  }, [flush, refreshQueue]);

  async function onPick(files: FileList | null) {
    if (!files?.length) return;
    setMsg(null);
    const next: Picked[] = [];
    for (const f of Array.from(files)) {
      if (picked.length + next.length >= MAX_IMAGES) { setMsg({ tone: 'warn', text: `Up to ${MAX_IMAGES} files per update.` }); break; }
      if (f.type.startsWith('video/')) {
        if (f.size > MAX_VIDEO_BYTES) { setMsg({ tone: 'err', text: `${f.name} is over ${MAX_VIDEO_BYTES / 1048576} MB. Record a shorter clip.` }); continue; }
        next.push({ id: uid(), name: f.name, type: f.type, blob: f, preview: URL.createObjectURL(f) });
      } else {
        const blob = await compressImage(f);
        next.push({ id: uid(), name: f.name.replace(/\.\w+$/, '') + '.jpg', type: blob.type || f.type, blob, preview: URL.createObjectURL(blob) });
      }
    }
    setPicked((p) => [...p, ...next]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim() && picked.length === 0) { setMsg({ tone: 'warn', text: 'Add a note or at least one photo.' }); return; }
    setBusy(true);
    const item: OutboxItem = {
      id: uid(), projectId, note: note.trim(), phaseId,
      files: picked.map((p) => ({ name: p.name, type: p.type, blob: p.blob })), createdAt: Date.now(),
    };
    try { await outboxAdd(item); } catch { /* fall through: try to send directly */ }
    const r = await sendItem(item);
    if (r === 'sent') { await outboxRemove(item.id).catch(() => {}); setMsg({ tone: 'ok', text: 'Posted to the project feed.' }); router.refresh(); }
    else if (r === 'retry') setMsg({ tone: 'warn', text: 'No signal — saved on this phone. It will send automatically when you are back online.' });
    else if (r === 'auth') setMsg({ tone: 'err', text: 'Your session expired. Sign in again — your update is saved.' });
    else { await outboxAdd({ ...item, error: r.rejected }).catch(() => {}); setMsg({ tone: 'err', text: r.rejected }); }
    picked.forEach((p) => URL.revokeObjectURL(p.preview));
    setPicked([]); setNote(''); setBusy(false);
    refreshQueue();
  }

  const tone = { ok: 'bg-emerald-50 text-emerald-800', warn: 'bg-amber-50 text-amber-800', err: 'bg-red-50 text-red-700' };
  const waiting = queue.filter((i) => !i.error);
  const failed = queue.filter((i) => i.error);

  return (
    <form onSubmit={submit} className="card space-y-4 p-4" aria-label="New site update">
      {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${tone[msg.tone]}`}>{msg.text}</p>}
      {waiting.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {waiting.length} update{waiting.length > 1 ? 's' : ''} waiting to send.{' '}
          <button type="button" className="underline" onClick={flush}>Retry now</button>
        </p>
      )}
      {failed.map((i) => (
        <p key={i.id} className="flex items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>Could not send: {i.error}</span>
          <button type="button" className="underline" onClick={async () => { await outboxRemove(i.id); refreshQueue(); }}>Discard</button>
        </p>
      ))}

      <div className="grid grid-cols-2 gap-3">
        <label className="btn-accent cursor-pointer py-4 text-base">
          Take photo
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { onPick(e.target.files); e.target.value = ''; }} />
        </label>
        <label className="btn-ghost cursor-pointer py-4 text-base">
          Gallery / video
          <input type="file" accept="image/*,video/*" multiple className="sr-only" data-testid="gallery" onChange={(e) => { onPick(e.target.files); e.target.value = ''; }} />
        </label>
      </div>

      {picked.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {picked.map((p) => (
            <li key={p.id} className="relative overflow-hidden rounded-lg bg-slate-100">
              {p.type.startsWith('video/')
                ? <video src={p.preview} className="aspect-square w-full object-cover" muted />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={p.preview} alt="" className="aspect-square w-full object-cover" />}
              <button type="button" aria-label="Remove" onClick={() => { URL.revokeObjectURL(p.preview); setPicked((x) => x.filter((y) => y.id !== p.id)); }}
                className="absolute right-1 top-1 h-7 w-7 rounded-full bg-black/60 text-white">×</button>
              <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white">{(p.blob.size / 1024).toFixed(0)} KB</span>
            </li>
          ))}
        </ul>
      )}

      <div><label className="label" htmlFor="note">Field note</label>
        <textarea id="note" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className="input text-base" placeholder="What happened on site today?" /></div>
      <div><label className="label" htmlFor="phase">Phase (optional)</label>
        <select id="phase" value={phaseId} onChange={(e) => setPhaseId(e.target.value)} className="input text-base">
          <option value="">— Not tied to a phase —</option>
          {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></div>
      <button disabled={busy} className="btn-primary w-full py-3.5 text-base">{busy ? 'Posting…' : 'Post update'}</button>
    </form>
  );
}
