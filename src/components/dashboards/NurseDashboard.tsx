import React, { useRef, useState } from 'react';
import { Users, Thermometer, AlertCircle, UserCheck, HeartPulse } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../lib/toast';
import { usePolling } from '../../lib/hooks';
import { FlowGuide } from '../FlowGuide';
import { Field, TextAreaField, Btn, EmptyState } from '../ui/field';
import { QueueList, Panel, PatientHeader, StatCard, AllergyBanner, type Patient } from './shared';
import { fullName, isToday } from '../../lib/format';

const EMPTY = { temp: '', bp: '', hr: '', spo2: '', weight: '', concerns: '' };

function tone(kind: 'temp' | 'bp' | 'hr' | 'spo2', v: string): '' | 'warn' | 'bad' {
  if (!v) return '';
  if (kind === 'temp') { const t = parseFloat(v.replace(',', '.')); return t >= 38 || t < 35.5 ? 'bad' : t >= 37.5 ? 'warn' : ''; }
  if (kind === 'hr') { const h = parseInt(v); return h > 100 || h < 50 ? 'bad' : ''; }
  if (kind === 'spo2') { const s = parseInt(v); return s < 92 ? 'bad' : s < 95 ? 'warn' : ''; }
  const m = v.match(/^(\d{2,3})\/(\d{2,3})$/); if (!m) return '';
  const [s, d] = [+m[1], +m[2]]; return s >= 140 || d >= 90 || s < 90 ? 'bad' : s >= 130 || d >= 85 ? 'warn' : '';
}
const ring = (t: string) => (t === 'bad' ? '[&_input]:border-red-500 [&_input]:bg-red-50' : t === 'warn' ? '[&_input]:border-amber-500 [&_input]:bg-amber-50' : '');
const msg = (t: string) => (t === 'bad' ? 'Valeur anormale : sera signalée au médecin' : t === 'warn' ? 'Valeur limite' : undefined);

export const NurseDashboard: React.FC = () => {
  const { user, api } = useAuth();
  const { notify } = useToast();
  const [queue, setQueue] = useState<Patient[]>([]);
  const [active, setActive] = useState<Patient | null>(null);
  const [vitals, setVitals] = useState(EMPTY);
  const [stats, setStats] = useState({ today: 0, avg: '--', fevers: 0 });
  const prevCount = useRef(-1); // -1 = pas encore chargé

  const load = async () => {
    try {
      const data = await api<Patient[]>('/api/patients?status=NURSE_QUEUE,NURSE_CHECKING,DOCTOR_QUEUE,DOCTOR_CONSULTING&lite=1');
      const q = data.filter(p => p.status === 'NURSE_QUEUE').reverse(); // premier arrivé, premier servi
      // Notifie seulement une arrivée (pas au premier chargement)
      if (prevCount.current >= 0 && q.length > prevCount.current) notify('Un nouveau patient attend à l\'infirmerie', 'info');
      prevCount.current = q.length;
      setQueue(q);
      setActive(data.find(p => p.status === 'NURSE_CHECKING' && p.assignedNurseId === user?.id) ?? null);
      const today = data.filter(p => isToday(p.vitals?.timestamp));
      const temps = today.map(p => parseFloat(String(p.vitals?.temp).replace(',', '.'))).filter(n => !isNaN(n));
      setStats({ today: today.length, avg: temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : '--', fevers: temps.filter(t => t >= 38).length });
    } catch { /* réseau : on réessaie au prochain cycle */ }
  };
  usePolling(load, 5000, [user?.id]);

  const take = async (p: Patient) => {
    try { await api(`/api/patients/${p.id}`, { method: 'PUT', json: { status: 'NURSE_CHECKING', assignedNurseId: user?.id } }); setVitals(EMPTY); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    try {
      await api(`/api/patients/${active.id}`, {
        method: 'PUT',
        json: { status: 'DOCTOR_QUEUE', vitals: { ...vitals, temp: vitals.temp.replace(',', '.'), nurseId: user?.id, nurseName: user?.displayName, timestamp: new Date().toISOString() } },
      });
      notify(`Constantes de ${fullName(active)} transmises au médecin`, 'success');
      setVitals(EMPTY);
      load();
    } catch (err: any) { notify(err.message, 'error'); }
  };

  const v = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setVitals(s => ({ ...s, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="nurse" />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Patients vus aujourd'hui" value={stats.today} icon={<Users size={20} />} />
        <StatCard label="Température moyenne" value={`${stats.avg} °C`} icon={<Thermometer size={20} />} tone="amber" />
        <StatCard label="Fièvres (≥ 38 °C)" value={stats.fevers} icon={<AlertCircle size={20} />} tone={stats.fevers ? 'red' : 'slate'} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <QueueList title="File d'attente" icon={<Users size={20} />} patients={queue} empty="Aucun patient en attente"
          action={p => <Btn variant="secondary" className="w-full" onClick={() => take(p)} disabled={!!active}>Prendre en charge</Btn>} />
        {active ? (
          <Panel>
            <PatientHeader patient={active} subtitle="Prise des constantes" icon={<UserCheck size={26} />} />
            <AllergyBanner patient={active} />
            <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
              <Field label="Température (°C)" inputMode="decimal" required value={vitals.temp} onChange={v('temp')} placeholder="36,8" hint={msg(tone('temp', vitals.temp)) ?? 'Norme : 36,0 à 37,5'} className={ring(tone('temp', vitals.temp))} />
              <Field label="Tension (mmHg)" required value={vitals.bp} onChange={v('bp')} placeholder="120/80" pattern="\d{2,3}/\d{2,3}" hint={msg(tone('bp', vitals.bp)) ?? 'Format systolique/diastolique'} className={ring(tone('bp', vitals.bp))} />
              <Field label="Pouls (bpm)" inputMode="numeric" required value={vitals.hr} onChange={v('hr')} placeholder="72" hint={msg(tone('hr', vitals.hr)) ?? 'Norme : 60 à 100'} className={ring(tone('hr', vitals.hr))} />
              <Field label="Saturation SpO₂ (%)" inputMode="numeric" value={vitals.spo2} onChange={v('spo2')} placeholder="98" hint={msg(tone('spo2', vitals.spo2)) ?? 'Facultatif'} className={ring(tone('spo2', vitals.spo2))} />
              <Field label="Poids (kg)" inputMode="decimal" value={vitals.weight} onChange={v('weight')} placeholder="70" hint="Facultatif, utile pour les posologies" />
              <TextAreaField className="sm:col-span-2" label="Motif et observations" required value={vitals.concerns} onChange={v('concerns')} placeholder="Motif de venue, symptômes, remarques…" />
              <Btn type="submit" size="lg" className="sm:col-span-2"><HeartPulse size={18} aria-hidden /> Transmettre au médecin</Btn>
            </form>
          </Panel>
        ) : <EmptyState icon={<UserCheck size={40} />} title="Aucun patient en cours" text="Prenez en charge le premier patient de la file pour saisir ses constantes." />}
      </div>
    </div>
  );
};
