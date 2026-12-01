// Offline outbox in IndexedDB: submissions are saved locally first, then sent.
// A submission survives page reloads, tab closes and dead-signal sites.
export interface OutboxItem {
  id: string;            // also sent as clientRequestId so retries never create duplicates
  projectId: string;
  note: string;
  phaseId: string;
  files: { name: string; type: string; blob: Blob }[];
  createdAt: number;
  error?: string;        // set when the server rejected it permanently
}

const DB = 'buildtrack-outbox';
const STORE = 'items';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const outboxAdd = (item: OutboxItem) => tx('readwrite', (s) => s.put(item));
export const outboxRemove = (id: string) => tx('readwrite', (s) => s.delete(id));
export const outboxAll = () => tx<OutboxItem[]>('readonly', (s) => s.getAll());

export type SendResult = 'sent' | 'retry' | { rejected: string } | 'auth';

export async function sendItem(item: OutboxItem): Promise<SendResult> {
  const fd = new FormData();
  fd.set('projectId', item.projectId);
  fd.set('note', item.note);
  fd.set('phaseId', item.phaseId);
  fd.set('clientRequestId', item.id);
  item.files.forEach((f) => fd.append('files', new File([f.blob], f.name, { type: f.type })));
  try {
    const res = await fetch('/api/updates', { method: 'POST', body: fd });
    if (res.ok) return 'sent';
    if (res.status === 401) return 'auth';
    if (res.status === 429 || res.status >= 500) return 'retry';
    const j = await res.json().catch(() => ({}));
    return { rejected: (j as { error?: string }).error ?? `Rejected (${res.status})` };
  } catch {
    return 'retry'; // offline / no signal
  }
}
