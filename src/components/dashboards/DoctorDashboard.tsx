import React, { useMemo, useState } from 'react';
import { Stethoscope, ClipboardList, FlaskConical, Scan, Pill, Scissors, BedDouble, CheckCircle2, Search, Undo2 } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../lib/toast';
import { usePolling } from '../../lib/hooks';
import { FlowGuide } from '../FlowGuide';
import { TextAreaField, Btn, EmptyState } from '../ui/field';
import { QueueList, Panel, PatientHeader, VitalsGrid, HistoryTimeline, AllergyBanner, type Patient } from './shared';
import { fullName, money } from '../../lib/format';

interface CatalogItem { id: string; name: string; price: number; category?: string; stock: number; minStock: number }

const CATEGORY_LABELS: Record<string, string> = {
  consultation: 'Consultations', laboratoire: 'Laboratoire', radiologie: 'Imagerie', pharmacie: 'Médicaments',
  soins: 'Soins', chirurgie: 'Chirurgie', hospitalisation: 'Hospitalisation',
};

const ORIENTATIONS = [
  { status: 'LAB_WAITING', label: 'Laboratoire', icon: FlaskConical },
  { status: 'RADIOLOGY_WAITING', label: 'Radiologie', icon: Scan },
  { status: 'PHARMACY_WAITING', label: 'Pharmacie', icon: Pill },
  { status: 'SURGERY_WAITING', label: 'Bloc', icon: Scissors },
  { status: 'HOSPITALIZED', label: 'Hospitaliser', icon: BedDouble },
];

export const DoctorDashboard: React.FC = () => {
  const { user, api, clinic } = useAuth();
  const { notify } = useToast();
  const [queue, setQueue] = useState<Patient[]>([]);
  const [active, setActive] = useState<Patient | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selected, setSelected] = useState<CatalogItem[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [instructions, setInstructions] = useState('');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const currency = clinic?.currency ?? 'FCFA';

  const load = async () => {
    try {
      const [data, cat] = await Promise.all([
        api<Patient[]>('/api/patients?status=DOCTOR_QUEUE,DOCTOR_CONSULTING&lite=1'),
        catalog.length ? Promise.resolve(catalog) : api<CatalogItem[]>('/api/catalog'),
      ]);
      setCatalog(cat);
      setQueue(data.filter(p => p.status === 'DOCTOR_QUEUE').reverse());
      const mine = data.find(p => p.status === 'DOCTOR_CONSULTING' && p.assignedDoctorId === user?.id);
      if (!mine) setActive(null);
      else if (mine.id !== active?.id) setActive(await api<Patient>(`/api/patients/${mine.id}`)); // dossier complet avec historique
    } catch { /* réessai au prochain cycle */ }
  };
  usePolling(load, 5000, [user?.id, active?.id]);

  const total = selected.reduce((s, t) => s + t.price, 0);
  const grouped = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const g: Record<string, CatalogItem[]> = {};
    for (const c of catalog) if (!f || c.name.toLowerCase().includes(f)) (g[c.category || 'autre'] ??= []).push(c);
    return g;
  }, [catalog, filter]);

  const take = async (p: Patient) => {
    setQueue(q => q.filter(x => x.id !== p.id));
    try {
      await api(`/api/patients/${p.id}`, { method: 'PUT', json: { status: 'DOCTOR_CONSULTING', assignedDoctorId: user?.id } });
      setSelected([]); setDiagnosis(''); setInstructions('');
      setActive(await api<Patient>(`/api/patients/${p.id}`));
    } catch (e: any) { notify(e.message, 'error'); load(); }
  };

  const toggle = (t: CatalogItem) => setSelected(s => (s.some(x => x.id === t.id) ? s.filter(x => x.id !== t.id) : [...s, t]));

  const complete = async (nextStatus: string, label: string) => {
    if (!active) return;
    if (!diagnosis.trim() && nextStatus === 'CASHIER_WAITING') { notify('Saisissez un diagnostic avant de terminer la consultation.', 'error'); return; }
    setBusy(true);
    try {
      const names = selected.map(t => t.name).join(', ');
      await api('/api/treatments', {
        json: {
          patientId: active.id, type: 'CONSULTATION', status: 'completed', diagnosis: diagnosis.trim() || undefined,
          prescriptions: names || undefined, description: instructions.trim() ? `Consignes / posologie : ${instructions.trim()}` : undefined,
        },
      });
      if (total > 0) await api('/api/invoices', { json: { patientId: active.id, amount: total, service: names } });
      await api(`/api/patients/${active.id}`, { method: 'PUT', json: { status: nextStatus } });
      notify(`${fullName(active)} orienté(e) vers : ${label}`, 'success');
      setSelected([]); setDiagnosis(''); setInstructions(''); setActive(null);
      load();
    } catch (e: any) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const release = async () => {
    if (!active) return;
    try { await api(`/api/patients/${active.id}`, { method: 'PUT', json: { status: 'DOCTOR_QUEUE', assignedDoctorId: null } }); setActive(null); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="doctor" />
      <div className="grid gap-6 xl:grid-cols-[minmax(260px,1fr)_3fr]">
        <QueueList title="Patients prêts" icon={<ClipboardList size={20} />} patients={queue} empty="Tous les dossiers sont traités"
          renderMeta={p => (p.treatments?.length || p.vitals?.temp ? <p className="mt-1 text-xs text-slate-600">{p.vitals?.temp ? `T° ${p.vitals.temp} °C` : ''}</p> : null)}
          action={p => <Btn variant="secondary" className="w-full" onClick={() => take(p)} disabled={!!active}>Commencer la consultation</Btn>} />

        {active ? (
          <div className="grid gap-6 2xl:grid-cols-[1fr_1.4fr]">
            <div className="space-y-6">
              <Panel>
                <PatientHeader patient={active} subtitle="En consultation" icon={<Stethoscope size={26} />} />
                <AllergyBanner patient={active} />
                <h3 className="mb-3 text-sm font-semibold text-slate-700">Constantes infirmières</h3>
                <VitalsGrid vitals={active.vitals} />
              </Panel>
              <Panel>
                <h3 className="mb-4 font-bold text-slate-900">Historique et résultats</h3>
                <HistoryTimeline treatments={active.treatments} limit={8} />
              </Panel>
            </div>

            <Panel className="flex flex-col">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl font-bold"><Stethoscope size={22} className="text-emerald-700" aria-hidden /> Évaluation clinique</h3>
                <p className="rounded-xl bg-emerald-700 px-4 py-2 text-lg font-bold text-white" aria-live="polite">{money(total, currency)}</p>
              </div>
              <div className="space-y-6">
                <TextAreaField label="Diagnostic" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="Conclusions cliniques…" required />
                <div>
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                    <h4 className="text-sm font-semibold text-slate-800">Actes, examens et médicaments <span className="font-normal text-slate-600">({selected.length} sélectionné{selected.length > 1 ? 's' : ''})</span></h4>
                    <div className="relative">
                      <label htmlFor="cat-filter" className="sr-only">Filtrer le catalogue</label>
                      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden />
                      <input id="cat-filter" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filtrer…" className="h-9 w-44 rounded-lg border border-slate-300 pl-8 pr-2 text-sm focus:border-emerald-600 focus:outline-none" />
                    </div>
                  </div>
                  <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
                    {Object.entries(grouped).map(([cat, items]) => (
                      <fieldset key={cat}>
                        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{CATEGORY_LABELS[cat] ?? cat}</legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {items.map(t => {
                            const on = selected.some(x => x.id === t.id);
                            const out = t.category === 'pharmacie' && t.stock <= 0;
                            return (
                              <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t)} className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${on ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-400'}`}>
                                <span className="block font-semibold">{t.name}</span>
                                <span className={`text-xs ${on ? 'text-emerald-50' : 'text-slate-600'}`}>{money(t.price, currency)}{out ? ' · rupture de stock' : ''}</span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </div>
                <TextAreaField label="Posologie et consignes" value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Ex. Paracétamol 500 mg : 1 comprimé 3 fois par jour pendant 5 jours" hint="Transmis à la pharmacie et conservé dans le dossier" />
              </div>
              <div className="mt-8">
                <p className="mb-3 text-sm font-semibold text-slate-800">Orienter le patient</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {ORIENTATIONS.map(o => (
                    <Btn key={o.status} variant="secondary" disabled={busy} onClick={() => complete(o.status, o.label)} className="h-12"><o.icon size={16} aria-hidden /> {o.label}</Btn>
                  ))}
                  <Btn disabled={busy} onClick={() => complete('CASHIER_WAITING', 'la caisse')} className="h-12"><CheckCircle2 size={16} aria-hidden /> Terminer</Btn>
                </div>
                <button onClick={release} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"><Undo2 size={15} aria-hidden /> Remettre le patient dans la file</button>
              </div>
            </Panel>
          </div>
        ) : <EmptyState icon={<Stethoscope size={40} />} title="Aucune consultation en cours" text="Commencez la consultation du premier patient de la file." />}
      </div>
    </div>
  );
};
