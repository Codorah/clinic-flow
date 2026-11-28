// File d'attente locale (« outbox ») : les actions faites sans Internet sont gardées sur l'appareil (IndexedDB),
// affichées tout de suite à l'écran (superposition), puis envoyées dans l'ordre au retour de la connexion.
// Chaque action porte une clé d'idempotence : si l'envoi est rejoué après une coupure, le serveur ne l'applique qu'une fois.

export interface OutboxItem {
  id: string;
  idemKey: string;
  clinicId: string;
  userId: string;
  method: string;
  url: string;
  body?: any;
  label: string;
  createdAt: string;
  attempts: number;
  status: 'pending' | 'failed';
  error?: string;
}

const DB_NAME = 'clinicflow-offline';
const STORE = 'outbox';
const EVT = 'cf-outbox-change';

let memory: OutboxItem[] = [];           // copie en mémoire (lecture synchrone pour la superposition)
let dbPromise: Promise<IDBDatabase | null> | null = null;

const openDb = (): Promise<IDBDatabase | null> => {
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch { resolve(null); } // navigation privée de certains navigateurs : on reste en mémoire
    });
  }
  return dbPromise;
};

const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise(resolve => {
    try {
      const r = fn(db.transaction(STORE, mode).objectStore(STORE));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
};

const emit = () => window.dispatchEvent(new Event(EVT));

/** Charge la file depuis le disque au démarrage. */
export const outboxReady: Promise<void> = (async () => {
  const all = await tx<OutboxItem[]>('readonly', s => s.getAll() as IDBRequest<OutboxItem[]>);
  if (all) memory = all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  emit();
})();

export const outboxItems = () => memory;
export const onOutboxChange = (fn: () => void) => { window.addEventListener(EVT, fn); return () => window.removeEventListener(EVT, fn); };

export async function outboxAdd(item: OutboxItem) {
  memory = [...memory, item];
  emit();
  await tx('readwrite', s => s.put(item));
}
export async function outboxUpdate(id: string, patch: Partial<OutboxItem>) {
  memory = memory.map(i => (i.id === id ? { ...i, ...patch } : i));
  emit();
  const cur = memory.find(i => i.id === id);
  if (cur) await tx('readwrite', s => s.put(cur));
}
export async function outboxRemove(id: string) {
  memory = memory.filter(i => i.id !== id);
  emit();
  await tx('readwrite', s => s.delete(id));
}

export const newId = () => {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
};

/** Quelles actions peut-on mettre en attente ? Jamais la connexion, l'inscription, l'export ou l'espace éditeur. */
export const isQueueable = (method: string, url: string) =>
  method !== 'GET' && url.startsWith('/api/') && !/^\/api\/(auth|export|platform)/.test(url);

/** Libellé lisible pour l'écran de synchronisation. */
export function describe(method: string, url: string, body: any): string {
  const name = body ? [body.firstName, body.lastName].filter(Boolean).join(' ') : '';
  if (method === 'POST' && url === '/api/patients') return `Nouveau patient${name ? ` : ${name}` : ''}`;
  if (method === 'PUT' && /^\/api\/patients\//.test(url)) return body?.status ? `Orientation du patient (${body.status})` : 'Mise à jour du patient';
  if (url === '/api/treatments') return 'Compte rendu / consultation';
  if (url === '/api/invoices') return 'Nouvelle facture';
  if (/\/pay$/.test(url)) return `Encaissement${body?.paymentMethod ? ` (${body.paymentMethod})` : ''}`;
  if (/\/cancel$/.test(url)) return 'Annulation de facture';
  if (/\/dispense$/.test(url)) return 'Délivrance pharmacie';
  if (url === '/api/appointments') return `Rendez-vous${body?.name ? ` : ${body.name}` : ''}`;
  if (/^\/api\/appointments\//.test(url)) return 'Mise à jour du rendez-vous';
  if (/^\/api\/catalog/.test(url)) return 'Catalogue / stock';
  return `${method} ${url}`;
}

// ---------------------------------------------------------------------------
// Superposition : montre à l'écran les actions en attente comme si elles étaient déjà enregistrées
// ---------------------------------------------------------------------------

const idOf = (url: string, re: RegExp) => url.match(re)?.[1];

function mergePatient(p: any, it: OutboxItem) {
  const url = it.url, b = it.body || {};
  if (it.method === 'PUT' && idOf(url, /^\/api\/patients\/([^/?]+)$/) === p.id) Object.assign(p, b, { updatedAt: it.createdAt });
  else if (it.method === 'POST' && url === '/api/treatments' && b.patientId === p.id && Array.isArray(p.treatments))
    p.treatments.unshift({ id: `tmp-${it.id}`, type: 'CONSULTATION', status: 'completed', ...b, createdAt: it.createdAt, authorName: 'Cet appareil (en attente)' });
  else if (it.method === 'POST' && url === '/api/invoices' && b.patientId === p.id && Array.isArray(p.invoices))
    p.invoices.unshift({ id: `tmp-${it.id}`, status: 'pending', ...b, createdAt: it.createdAt });
  else if (it.method === 'POST' && idOf(url, /^\/api\/patients\/([^/?]+)\/dispense$/) === p.id) p.status = 'CASHIER_WAITING';
}

function syntheticPatient(it: OutboxItem) {
  return { treatments: [], invoices: [], fileNumber: null, ...it.body, id: it.body.id, createdAt: it.createdAt, updatedAt: it.createdAt, queued: true };
}

const statusFilter = (list: any[], url: string) => {
  const st = new URL(url, location.origin).searchParams.get('status');
  return st ? list.filter(x => st.split(',').includes(x.status)) : list;
};

export function applyOverlay(url: string, data: any, items: OutboxItem[] = memory): any {
  const pend = items.filter(i => i.status === 'pending');
  if (!pend.length || data == null) return data;
  const path = new URL(url, location.origin).pathname;
  const d = JSON.parse(JSON.stringify(data));

  if (path === '/api/patients' && Array.isArray(d)) {
    let list = d;
    for (const it of pend) if (it.method === 'POST' && it.url === '/api/patients' && it.body?.id && !list.some(p => p.id === it.body.id)) list.unshift(syntheticPatient(it));
    for (const it of pend) for (const p of list) mergePatient(p, it);
    return statusFilter(list, url);
  }
  if (/^\/api\/patients\/[^/?]+$/.test(path) && !Array.isArray(d)) {
    for (const it of pend) mergePatient(d, it);
    return d;
  }
  if (path === '/api/invoices' && Array.isArray(d)) {
    for (const it of pend) {
      const id = idOf(it.url, /^\/api\/invoices\/([^/?]+)\/(pay|cancel)$/);
      const inv = id && d.find((x: any) => x.id === id);
      if (inv) { inv.status = /\/pay$/.test(it.url) ? 'paid' : 'cancelled'; if (/\/pay$/.test(it.url)) { inv.paidAt = it.createdAt; inv.paymentMethod = it.body?.paymentMethod; } }
    }
    return statusFilter(d, url);
  }
  if (path === '/api/catalog' && Array.isArray(d)) {
    for (const it of pend) {
      if (/\/dispense$/.test(it.url)) for (const l of it.body?.items ?? []) { const c = d.find((x: any) => x.id === l.catalogItemId); if (c) c.stock = Math.max(0, c.stock - (Number(l.qty) || 0)); }
      const id = idOf(it.url, /^\/api\/catalog\/([^/?]+)$/);
      if (it.method === 'PUT' && id) { const c = d.find((x: any) => x.id === id); if (c) for (const k of ['price', 'stock', 'minStock']) if (it.body?.[k] !== undefined && it.body[k] !== '') c[k] = Number(it.body[k]); }
    }
    return d;
  }
  if (path === '/api/appointments' && Array.isArray(d)) {
    for (const it of pend) {
      if (it.method === 'POST' && it.url === '/api/appointments') d.push({ id: `tmp-${it.id}`, status: 'scheduled', ...it.body, queued: true });
      const id = idOf(it.url, /^\/api\/appointments\/([^/?]+)$/);
      if (it.method === 'PUT' && id) { const a = d.find((x: any) => x.id === id); if (a) a.status = it.body?.status; }
    }
    return d.sort((a: any, b: any) => a.startsAt.localeCompare(b.startsAt));
  }
  return d;
}

/** Dernier recours hors connexion : retrouver un patient dans les listes déjà consultées. */
export async function findPatientInCache(id: string): Promise<any | null> {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open('cf-api-cache');
    for (const req of await cache.keys()) {
      if (!new URL(req.url).pathname.endsWith('/api/patients')) continue;
      const res = await cache.match(req);
      const list = await res?.json();
      const p = Array.isArray(list) && list.find((x: any) => x.id === id);
      if (p) return { treatments: [], invoices: [], ...p };
    }
  } catch { /* cache indisponible */ }
  return null;
}
