import React, { useState } from 'react';
import { UserPlus, Users, ArrowRight, Search, Download, CalendarDays } from 'lucide-react';
import { Agenda } from '../Agenda';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../lib/toast';
import { usePolling } from '../../lib/hooks';
import { FlowGuide } from '../FlowGuide';
import { PatientHistory } from '../PatientHistory';
import { Field, SelectField, Btn } from '../ui/field';
import { QueueList, Panel, type Patient } from './shared';
import { ImportShareModal } from '../SharingModals';
import { fullName } from '../../lib/format';

const EMPTY = { firstName: '', lastName: '', age: '', gender: '', phone: '', emergencyContact: '', allergies: '' };

export const ReceptionDashboard: React.FC = () => {
  const { api } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState<'register' | 'agenda' | 'history'>('register');
  const [form, setForm] = useState(EMPTY);
  const [queue, setQueue] = useState<Patient[]>([]);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const load = () => api<Patient[]>('/api/patients?status=RECEPTION&lite=1').then(setQueue).catch(() => {});
  usePolling(load, 5000);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (form.phone.trim().length >= 6) {
        const same = await api<Patient[]>(`/api/patients?q=${encodeURIComponent(form.phone.trim())}&lite=1&limit=5`).catch(() => [] as Patient[]);
        const dup = same.find(p => p.lastName.toLowerCase() === form.lastName.trim().toLowerCase());
        if (dup && !window.confirm(`Un patient « ${fullName(dup)} » (${dup.fileNumber}) existe déjà avec ce numéro de téléphone.

Créer quand même un nouveau dossier ?`)) { setBusy(false); return; }
      }
      const p = await api<Patient>('/api/patients', { json: { ...form, age: form.age ? Number(form.age) : undefined, status: 'RECEPTION' } });
      notify((p as any).queued ? `${fullName(p)} enregistré(e) sur cet appareil. Le numéro de dossier sera attribué à la synchronisation.` : `${fullName(p)} enregistré(e), dossier ${p.fileNumber}`, 'success');
      setForm(EMPTY);
      load();
    } catch (err: any) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const sendToNurse = async (p: Patient) => {
    setQueue(q => q.filter(x => x.id !== p.id));
    try { await api(`/api/patients/${p.id}`, { method: 'PUT', json: { status: 'NURSE_QUEUE' } }); notify(`${fullName(p)} envoyé(e) à l'infirmerie`, 'success'); }
    catch (err: any) { notify(err.message, 'error'); }
    load();
  };

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="reception" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-slate-200/60 p-1" role="tablist" aria-label="Réception">
          {[{ id: 'register', label: 'Enregistrement', icon: UserPlus }, { id: 'agenda', label: 'Rendez-vous', icon: CalendarDays }, { id: 'history', label: 'Recherche & archives', icon: Search }].map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id as any)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === t.id ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-700 hover:text-slate-900'}`}>
              <t.icon size={16} aria-hidden /> {t.label}
            </button>
          ))}
        </div>
        <Btn variant="secondary" onClick={() => setImportOpen(true)}><Download size={16} aria-hidden /> Importer un dossier partagé</Btn>
      </div>

      {tab === 'register' ? (
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Panel>
            <h2 className="mb-6 flex items-center gap-2 text-xl font-bold text-slate-900"><UserPlus size={22} className="text-emerald-700" aria-hidden /> Nouveau patient</h2>
            <form onSubmit={register} className="grid gap-5 sm:grid-cols-2">
              <Field label="Prénom" required value={form.firstName} onChange={set('firstName')} autoComplete="off" />
              <Field label="Nom" required value={form.lastName} onChange={set('lastName')} autoComplete="off" />
              <Field label="Âge" type="number" inputMode="numeric" min={0} max={130} value={form.age} onChange={set('age')} placeholder="25" />
              <SelectField label="Sexe" value={form.gender} onChange={set('gender')}>
                <option value="">Non précisé</option><option value="F">Femme</option><option value="M">Homme</option>
              </SelectField>
              <Field label="Téléphone" type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} placeholder="+228 90 00 00 00" />
              <Field label="Contact d'urgence" value={form.emergencyContact} onChange={set('emergencyContact')} placeholder="Nom et téléphone" />
              <Field className="sm:col-span-2" label="Allergies connues" value={form.allergies} onChange={set('allergies')} placeholder="Ex. pénicilline (laisser vide si aucune)" hint="Affichées en rouge à tous les postes" />
              <Btn type="submit" size="lg" className="sm:col-span-2" disabled={busy}>{busy ? 'Enregistrement…' : "Enregistrer le patient"}</Btn>
            </form>
          </Panel>
          <Panel className="bg-slate-50/60">
            <QueueList
              title="File de l'accueil"
              icon={<Users size={20} />}
              patients={queue}
              empty="Aucun patient en attente"
              action={p => <Btn variant="secondary" className="w-full" onClick={() => sendToNurse(p)}>Envoyer à l'infirmerie <ArrowRight size={16} aria-hidden /></Btn>}
            />
          </Panel>
        </div>
      ) : tab === 'agenda' ? <Agenda onArrived={a => { setForm(f => ({ ...EMPTY, firstName: a.name.split(' ')[0] ?? '', lastName: a.name.split(' ').slice(1).join(' '), phone: a.phone ?? '' })); setTab('register'); notify(`${a.name} est arrivé(e) : complétez son enregistrement`, 'info'); }} /> : <PatientHistory />}

      <ImportShareModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
