import React, { useState } from 'react';
import { CalendarPlus, CalendarDays, Check, X, UserCheck } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useToast } from '../lib/toast';
import { usePolling } from '../lib/hooks';
import { Field, Btn, EmptyState } from './ui/field';
import { Panel } from './dashboards/shared';

interface Appt { id: string; name: string; phone?: string; reason?: string; startsAt: string; status: string }

const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const STATUS: Record<string, { label: string; cls: string }> = {
  scheduled: { label: 'Prévu', cls: 'bg-sky-100 text-sky-900' },
  arrived: { label: 'Arrivé', cls: 'bg-emerald-100 text-emerald-900' },
  cancelled: { label: 'Annulé', cls: 'bg-slate-100 text-slate-700' },
  missed: { label: 'Absent', cls: 'bg-red-100 text-red-900' },
};

/** Agenda de la réception : prise de rendez-vous, pointage à l'arrivée du patient. */
export function Agenda({ onArrived }: { onArrived?: (a: Appt) => void }) {
  const { api } = useAuth();
  const { notify } = useToast();
  const [list, setList] = useState<Appt[]>([]);
  const [form, setForm] = useState({ name: '', phone: '', reason: '', startsAt: localInput(new Date(Date.now() + 3600000)) });
  const [busy, setBusy] = useState(false);

  const load = () => api<Appt[]>(`/api/appointments?from=${encodeURIComponent(new Date(new Date().setHours(0, 0, 0, 0)).toISOString())}`).then(setList).catch(() => {});
  usePolling(load, 20000);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/appointments', { json: { ...form, startsAt: new Date(form.startsAt).toISOString() } });
      notify('Rendez-vous enregistré', 'success');
      setForm(f => ({ ...f, name: '', phone: '', reason: '' }));
      load();
    } catch (err: any) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const setStatus = async (a: Appt, status: string) => {
    try { await api(`/api/appointments/${a.id}`, { method: 'PUT', json: { status } }); if (status === 'arrived') onArrived?.(a); load(); }
    catch (err: any) { notify(err.message, 'error'); }
  };

  const byDay = list.reduce<Record<string, Appt[]>>((acc, a) => { (acc[new Date(a.startsAt).toDateString()] ??= []).push(a); return acc; }, {});

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <Panel>
        <h2 className="mb-6 flex items-center gap-2 text-xl font-bold"><CalendarPlus size={22} className="text-emerald-700" aria-hidden /> Nouveau rendez-vous</h2>
        <form onSubmit={create} className="space-y-5">
          <Field label="Nom du patient" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoComplete="off" />
          <Field label="Téléphone" type="tel" inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
          <Field label="Date et heure" type="datetime-local" required value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} />
          <Field label="Motif" value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Contrôle, vaccination…" />
          <Btn type="submit" size="lg" className="w-full" disabled={busy}>Enregistrer le rendez-vous</Btn>
        </form>
      </Panel>
      <Panel>
        <h2 className="mb-6 flex items-center gap-2 text-xl font-bold"><CalendarDays size={22} className="text-emerald-700" aria-hidden /> Agenda à venir</h2>
        {list.length === 0 ? <EmptyState icon={<CalendarDays size={36} />} title="Aucun rendez-vous prévu" text="Les prochains rendez-vous apparaîtront ici." /> : (
          <div className="space-y-6">
            {Object.entries(byDay).map(([day, items]) => (
              <section key={day} aria-label={day}>
                <h3 className="mb-2 text-sm font-semibold capitalize text-slate-700">{new Date(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                <ul className="space-y-2">
                  {items.map(a => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900"><span className="tabular-nums">{new Date(a.startsAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span> · {a.name}</p>
                        <p className="text-sm text-slate-600">{[a.reason, a.phone].filter(Boolean).join(' · ') || 'Sans motif'}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${STATUS[a.status]?.cls}`}>{STATUS[a.status]?.label ?? a.status}</span>
                        {a.status === 'scheduled' && (<>
                          <Btn size="sm" variant="secondary" onClick={() => setStatus(a, 'arrived')} aria-label={`Marquer ${a.name} arrivé`}><UserCheck size={15} aria-hidden /> Arrivé</Btn>
                          <Btn size="sm" variant="ghost" onClick={() => setStatus(a, 'missed')} aria-label={`Marquer ${a.name} absent`}><X size={15} aria-hidden /></Btn>
                          <Btn size="sm" variant="ghost" onClick={() => setStatus(a, 'cancelled')} aria-label={`Annuler le rendez-vous de ${a.name}`}><Check size={15} className="rotate-45" aria-hidden /></Btn>
                        </>)}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
