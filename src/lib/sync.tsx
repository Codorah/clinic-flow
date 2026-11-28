// Synchronisation des actions faites hors connexion + indicateur d'état.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CloudOff, CloudUpload, RefreshCw, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useToast } from './toast';
import { Modal } from '../components/ui/modal';
import { Btn } from '../components/ui/field';
import { outboxItems, onOutboxChange, outboxRemove, outboxUpdate, type OutboxItem } from './outbox';
import { dateTime } from './format';

interface SyncCtx { pending: number; failed: number; syncing: boolean; online: boolean; flush: () => Promise<void>; open: () => void }
const Ctx = createContext<SyncCtx | null>(null);

const useItems = () => useSyncExternalStore(onOutboxChange, outboxItems, outboxItems);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user, clinic, apiFetch } = useAuth();
  const { notify } = useToast();
  const items = useItems();
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [show, setShow] = useState(false);
  const busy = useRef(false);

  // Seules les actions de CETTE clinique sont envoyées avec la session en cours
  const mine = items.filter(i => i.clinicId === clinic?.id);
  const pendingItems = mine.filter(i => i.status === 'pending');
  const failedItems = mine.filter(i => i.status === 'failed');

  const flush = useCallback(async () => {
    if (busy.current || !user || !clinic) return;
    const queue = outboxItems().filter(i => i.status === 'pending' && i.clinicId === clinic.id);
    if (!queue.length) return;
    busy.current = true; setSyncing(true);
    let sent = 0, failed = 0;
    try {
      for (const it of queue) {
        let res: Response;
        try {
          res = await apiFetch(it.url, { method: it.method, body: it.body !== undefined ? JSON.stringify(it.body) : undefined, headers: { 'Idempotency-Key': it.idemKey, 'X-Client-Time': it.createdAt } });
        } catch { break; }                                   // toujours pas de réseau : on réessaiera plus tard
        if (res.ok) { await outboxRemove(it.id); sent++; continue; }
        if (res.status === 401) break;                       // session expirée : reprise après reconnexion
        const err = (await res.json().catch(() => null))?.error || `Erreur ${res.status}`;
        // Déjà encaissée / annulée par un autre poste : rien à refaire
        if (res.status === 409 && /\/(pay|cancel)$/.test(it.url)) { await outboxRemove(it.id); continue; }
        if (res.status >= 500 || res.status === 429) {       // problème temporaire côté serveur
          const attempts = it.attempts + 1;
          if (attempts >= 6) { await outboxUpdate(it.id, { attempts, status: 'failed', error: err }); failed++; } else { await outboxUpdate(it.id, { attempts }); break; }
        } else { await outboxUpdate(it.id, { status: 'failed', error: err }); failed++; } // refus définitif (ex. patient supprimé)
      }
    } finally { busy.current = false; setSyncing(false); }
    if (sent) notify(`${sent} action${sent > 1 ? 's' : ''} synchronisée${sent > 1 ? 's' : ''} avec le serveur`, 'success');
    if (failed) notify(`${failed} action${failed > 1 ? 's' : ''} n'ont pas pu être envoyée${failed > 1 ? 's' : ''}. Ouvrez l'état de synchronisation.`, 'error');
  }, [user, clinic, apiFetch, notify]);

  useEffect(() => {
    const on = () => { setOnline(true); flush(); };
    const off = () => setOnline(false);
    const queued = () => { notify("Enregistré sur cet appareil. Sera envoyé dès le retour d'Internet.", 'info'); setTimeout(flush, 4000); };
    const vis = () => { if (document.visibilityState === 'visible') flush(); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    window.addEventListener('cf-queued', queued); document.addEventListener('visibilitychange', vis);
    const t = setInterval(flush, 15000);
    flush();
    return () => { clearInterval(t); window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('cf-queued', queued); document.removeEventListener('visibilitychange', vis); };
  }, [flush, notify]);

  const value: SyncCtx = { pending: pendingItems.length, failed: failedItems.length, syncing, online, flush, open: () => setShow(true) };

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={show} onClose={() => setShow(false)} title="Synchronisation" size="md">
        <p className="flex items-center gap-2 text-sm text-slate-700">
          {online ? <CheckCircle2 size={16} className="text-emerald-700" aria-hidden /> : <CloudOff size={16} className="text-red-700" aria-hidden />}
          {online ? 'Connecté à Internet' : "Pas d'Internet : vos actions sont gardées sur cet appareil"}
        </p>
        {mine.length === 0 ? <p className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-900 ring-1 ring-emerald-200">Tout est synchronisé.</p> : (
          <ul className="mt-5 space-y-2">
            {mine.map((i: OutboxItem) => (
              <li key={i.id} className={`rounded-2xl p-3 text-sm ring-1 ${i.status === 'failed' ? 'bg-red-50 ring-red-200' : 'bg-slate-50 ring-slate-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{i.label}</p>
                    <p className="text-xs text-slate-600">{dateTime(i.createdAt)}{i.status === 'pending' ? ' · en attente' : ''}</p>
                    {i.status === 'failed' && <p className="mt-1 flex items-start gap-1 text-red-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden /> Refusée par le serveur : {i.error}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {i.status === 'failed' && <Btn size="sm" variant="secondary" onClick={() => { outboxUpdate(i.id, { status: 'pending', attempts: 0, error: undefined }).then(flush); }}>Réessayer</Btn>}
                    <Btn size="sm" variant="ghost" onClick={() => { if (window.confirm('Abandonner cette action ? Elle ne sera jamais envoyée.')) outboxRemove(i.id); }} aria-label={`Abandonner : ${i.label}`}><Trash2 size={15} aria-hidden /></Btn>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Btn className="mt-6 w-full" size="lg" onClick={flush} disabled={syncing || !pendingItems.length}><RefreshCw size={16} className={syncing ? 'animate-spin' : ''} aria-hidden /> {syncing ? 'Envoi en cours…' : 'Envoyer maintenant'}</Btn>
      </Modal>
    </Ctx.Provider>
  );
}

export function useSync() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSync must be used within SyncProvider');
  return c;
}

/** Pastille d'état dans l'en-tête : visible dès qu'il y a une action en attente, un échec ou une coupure. */
export function SyncStatus() {
  const s = useSync();
  if (s.online && !s.pending && !s.failed) return null;
  const bad = s.failed > 0;
  return (
    <button onClick={s.open} className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${bad ? 'border-red-300 bg-red-50 text-red-900' : s.online ? 'border-sky-200 bg-sky-50 text-sky-900' : 'border-amber-300 bg-amber-50 text-amber-950'}`} aria-label="État de la synchronisation">
      {s.online ? <CloudUpload size={16} aria-hidden /> : <CloudOff size={16} aria-hidden />}
      <span className="hidden sm:inline">{bad ? `${s.failed} refusée${s.failed > 1 ? 's' : ''}` : s.online ? 'Envoi…' : 'Hors ligne'}</span>
      {(s.pending > 0 || bad) && <span className="rounded-full bg-white/70 px-2 text-xs tabular-nums">{s.pending + s.failed}</span>}
    </button>
  );
}
