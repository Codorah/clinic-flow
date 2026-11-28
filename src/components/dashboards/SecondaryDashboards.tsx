import React, { useMemo, useState } from 'react';
import {
  FlaskConical, Pill, Wallet, BedDouble, Clock, CheckCircle2, Receipt, TrendingUp, Scan, Scissors, AlertTriangle,
  Printer, UserCheck, Plus, Minus, Download, Ban,
} from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../lib/toast';
import { usePolling } from '../../lib/hooks';
import { FlowGuide } from '../FlowGuide';
import { Field, SelectField, TextAreaField, Btn, EmptyState } from '../ui/field';
import { Modal } from '../ui/modal';
import { QueueList, Panel, PatientHeader, StatCard, AllergyBanner, VitalsGrid, HistoryTimeline, type Patient } from './shared';
import { STATUS_LABELS, dateTime, fullName, isToday, latestConsultation, money, startOfToday } from '../../lib/format';
import { printArea } from '../../lib/print';

interface CatalogItem { id: string; name: string; price: number; category?: string; stock: number; minStock: number }
const PAYMENT_METHODS = ['Espèces', 'Orange Money', 'Wave', 'MTN MoMo', 'Moov Money', 'Carte bancaire', 'Assurance', 'Autre'];
interface Invoice { paymentMethod?: string; id: string; patientId: string; amount: number; status: string; service?: string; createdAt: string; paidAt?: string; updatedAt: string; patient?: { firstName: string; lastName: string; fileNumber?: string; status?: string } }

/** Charge une file de patients (avec dossier complet) + le nombre de comptes rendus du jour. */
function useStationQueue(status: string, treatmentType: string) {
  const { api } = useAuth();
  const [queue, setQueue] = useState<Patient[]>([]);
  const [doneToday, setDoneToday] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const load = async () => {
    try {
      const [q, done] = await Promise.all([
        api<Patient[]>(`/api/patients?status=${status}`),
        api<any[]>(`/api/treatments?type=${treatmentType}&since=${encodeURIComponent(startOfToday())}`),
      ]);
      setQueue(q.reverse());
      setDoneToday(done.length);
    } catch { /* réessai */ } finally { setLoaded(true); }
  };
  usePolling(load, 5000);
  return { queue, doneToday, load, loaded };
}

/** Examens demandés par le médecin, filtrés sur une catégorie du catalogue. */
function requestedExams(p: Patient | null, catalog: CatalogItem[], category: string) {
  const presc = latestConsultation(p?.treatments)?.prescriptions?.toLowerCase() ?? '';
  return catalog.filter(c => c.category === category && presc.includes(c.name.toLowerCase()));
}

// ============================================================================
// Laboratoire & Radiologie (même structure de poste)
// ============================================================================

function ExamStation({ kind }: { kind: 'lab' | 'radiology' }) {
  const { api } = useAuth();
  const { notify } = useToast();
  const cfg = kind === 'lab'
    ? { status: 'LAB_WAITING', type: 'LAB_RESULT', category: 'laboratoire', title: 'File du laboratoire', icon: FlaskConical, tone: 'bg-amber-100 text-amber-800' }
    : { status: 'RADIOLOGY_WAITING', type: 'RADIOLOGY_REPORT', category: 'radiologie', title: "File d'imagerie", icon: Scan, tone: 'bg-violet-100 text-violet-800' };
  const { queue, doneToday, load } = useStationQueue(cfg.status, cfg.type);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [form, setForm] = useState({ exam: '', result: '', severity: 'Normal', notes: '', zone: '' });
  const [busy, setBusy] = useState(false);
  usePolling(() => { if (!catalog.length) api<CatalogItem[]>('/api/catalog').then(setCatalog).catch(() => {}); }, 60000);

  const selected = queue.find(p => p.id === selId) ?? queue[0] ?? null;
  const requested = requestedExams(selected, catalog, cfg.category);
  const examOptions = catalog.filter(c => c.category === cfg.category);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      const exam = form.exam || requested[0]?.name || examOptions[0]?.name || 'Examen';
      await api('/api/treatments', {
        json: {
          patientId: selected.id, type: cfg.type, status: 'completed', diagnosis: form.severity,
          description: kind === 'lab'
            ? `Examen : ${exam}\nRésultat : ${form.result}${form.notes ? `\nObservations : ${form.notes}` : ''}`
            : `Imagerie : ${exam}${form.zone ? ` (${form.zone})` : ''}\nConstatations : ${form.result}${form.notes ? `\nConclusion : ${form.notes}` : ''}`,
        },
      });
      await api(`/api/patients/${selected.id}`, { method: 'PUT', json: { status: 'DOCTOR_QUEUE' } });
      notify(`Résultats de ${fullName(selected)} transmis au médecin`, 'success');
      setForm({ exam: '', result: '', severity: 'Normal', notes: '', zone: '' });
      setSelId(null);
      load();
    } catch (err: any) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const Icon = cfg.icon;
  return (
    <div className="space-y-6">
      <FlowGuide currentStepId={kind === 'lab' ? 'secondary' : 'radiology'} />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="En attente" value={queue.length} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Terminés aujourd'hui" value={doneToday} icon={<CheckCircle2 size={20} />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <QueueList title={cfg.title} icon={<Icon size={20} />} patients={queue} selectedId={selected?.id} onSelect={p => setSelId(p.id)} empty="Aucune demande en attente" />
        {selected ? (
          <Panel>
            <PatientHeader patient={selected} subtitle={kind === 'lab' ? 'Saisie des résultats' : "Compte rendu d'imagerie"} icon={<Icon size={26} />} tone={cfg.tone} />
            <AllergyBanner patient={selected} />
            <div className="mb-6 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-slate-800">Demandé par le médecin</p>
              {requested.length ? (
                <ul className="mt-2 flex flex-wrap gap-2">{requested.map(r => <li key={r.id} className="rounded-lg bg-white px-2.5 py-1 text-sm font-semibold text-slate-800 ring-1 ring-slate-200">{r.name}</li>)}</ul>
              ) : <p className="mt-1 text-sm text-slate-600">{latestConsultation(selected.treatments)?.diagnosis ? `Diagnostic : ${latestConsultation(selected.treatments)!.diagnosis}` : "Aucun examen précisé dans l'ordonnance."}</p>}
            </div>
            <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
              <SelectField label="Examen réalisé" value={form.exam || requested[0]?.name || ''} onChange={set('exam')}>
                {examOptions.map(o => <option key={o.id} value={o.name}>{o.name}</option>)}
                <option value="Autre examen">Autre examen</option>
              </SelectField>
              {kind === 'lab' ? (
                <SelectField label="Interprétation" value={form.severity} onChange={set('severity')}>
                  <option value="Normal">Normal</option><option value="Anomalie mineure">Anomalie mineure</option><option value="Alerte critique">Alerte critique</option>
                </SelectField>
              ) : <Field label="Région anatomique" value={form.zone} onChange={set('zone')} placeholder="Thorax, abdomen, genou gauche…" required />}
              <TextAreaField className="sm:col-span-2" label={kind === 'lab' ? 'Résultats et valeurs' : 'Constatations'} required value={form.result} onChange={set('result')} placeholder={kind === 'lab' ? 'Ex. Glycémie : 1,10 g/L ; TDR : positif' : 'Description des images…'} />
              <TextAreaField className="sm:col-span-2" label={kind === 'lab' ? 'Observations du laborantin' : 'Conclusion'} value={form.notes} onChange={set('notes')} required={kind === 'radiology'} />
              {kind === 'radiology' && (
                <SelectField label="Interprétation" value={form.severity} onChange={set('severity')}>
                  <option value="Normal">Normal</option><option value="Anomalie mineure">Anomalie mineure</option><option value="Alerte critique">Alerte critique</option>
                </SelectField>
              )}
              <Btn type="submit" size="lg" disabled={busy} className="sm:col-span-2">Enregistrer et renvoyer au médecin</Btn>
            </form>
          </Panel>
        ) : <EmptyState icon={<Icon size={40} />} title="Aucun patient sélectionné" />}
      </div>
    </div>
  );
}

export const LabDashboard: React.FC = () => <ExamStation kind="lab" />;
export const RadiologyDashboard: React.FC = () => <ExamStation kind="radiology" />;

// ============================================================================
// Pharmacie : ordonnance rapprochée du stock, délivrance atomique côté serveur
// ============================================================================

export const PharmacyDashboard: React.FC = () => {
  const { api, clinic } = useAuth();
  const { notify } = useToast();
  const currency = clinic?.currency ?? 'FCFA';
  const { queue, doneToday, load } = useStationQueue('PHARMACY_WAITING', 'PHARMACY_DISPENSE');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const loadCatalog = () => api<CatalogItem[]>('/api/catalog').then(setCatalog).catch(() => {});
  usePolling(loadCatalog, 15000);

  const selected = queue.find(p => p.id === selId) ?? queue[0] ?? null;
  const consult = latestConsultation(selected?.treatments);
  const meds = catalog.filter(c => c.category === 'pharmacie');
  const prescribed = requestedExams(selected, catalog, 'pharmacie');
  const extras = meds.filter(m => extra.includes(m.id) && !prescribed.some(p => p.id === m.id));
  const low = meds.filter(m => m.stock <= m.minStock);
  const q = (id: string) => qty[id] ?? 1;

  const pick = (p: Patient) => { setSelId(p.id); setQty({}); setExtra([]); };

  const dispense = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const items = [
        ...prescribed.map(m => ({ catalogItemId: m.id, qty: q(m.id), bill: false })), // déjà facturé par le médecin
        ...extras.map(m => ({ catalogItemId: m.id, qty: q(m.id), bill: true })),
      ];
      await api(`/api/patients/${selected.id}/dispense`, { json: { items } });
      notify(`Ordonnance de ${fullName(selected)} délivrée, patient envoyé à la caisse`, 'success');
      setSelId(null); setQty({}); setExtra([]);
      load(); loadCatalog();
    } catch (e: any) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const Line = ({ m, billed }: { m: CatalogItem; billed: boolean }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">{m.name}</p>
        <p className="text-sm text-slate-600">{money(m.price, currency)} · {billed ? 'déjà facturé' : 'ajouté à la facture'} · <span className={m.stock <= m.minStock ? 'font-semibold text-red-700' : 'text-emerald-800'}>{m.stock} en stock</span></p>
      </div>
      <div className="flex items-center gap-2" role="group" aria-label={`Quantité de ${m.name}`}>
        <button onClick={() => setQty(s => ({ ...s, [m.id]: Math.max(0, q(m.id) - 1) }))} className="grid size-9 place-items-center rounded-lg ring-1 ring-slate-300 hover:bg-slate-50" aria-label="Diminuer"><Minus size={16} aria-hidden /></button>
        <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{q(m.id)}</span>
        <button onClick={() => setQty(s => ({ ...s, [m.id]: Math.min(m.stock, q(m.id) + 1) }))} className="grid size-9 place-items-center rounded-lg ring-1 ring-slate-300 hover:bg-slate-50" aria-label="Augmenter"><Plus size={16} aria-hidden /></button>
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="pharmacy" />
      {low.length > 0 && (
        <div role="status" className="rounded-2xl bg-red-50 p-4 ring-1 ring-red-200">
          <p className="flex items-center gap-2 font-semibold text-red-900"><AlertTriangle size={18} aria-hidden /> {low.length} médicament(s) sous le seuil d'alerte</p>
          <ul className="mt-2 flex flex-wrap gap-2">{low.map(m => <li key={m.id} className="rounded-lg bg-white px-2.5 py-1 text-sm font-semibold text-red-800 ring-1 ring-red-200">{m.name} : {m.stock}</li>)}</ul>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Ordonnances en attente" value={queue.length} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Délivrées aujourd'hui" value={doneToday} icon={<CheckCircle2 size={20} />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <QueueList title="Ordonnances" icon={<Pill size={20} />} patients={queue} selectedId={selected?.id} onSelect={pick} empty="Aucune ordonnance à délivrer" />
        {selected ? (
          <Panel>
            <PatientHeader patient={selected} subtitle="Délivrance" icon={<Pill size={26} />} tone="bg-fuchsia-100 text-fuchsia-800" />
            <AllergyBanner patient={selected} />
            <div className="mb-6 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-slate-800">Ordonnance du médecin</p>
              <p className="mt-1 text-slate-800">{consult?.prescriptions || 'Aucune prescription enregistrée.'}</p>
              {consult?.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{consult.description}</p>}
            </div>
            <h3 className="mb-3 text-sm font-semibold text-slate-800">Médicaments à délivrer</h3>
            {prescribed.length || extras.length ? (
              <ul className="space-y-2">
                {prescribed.map(m => <Line key={m.id} m={m} billed />)}
                {extras.map(m => <Line key={m.id} m={m} billed={false} />)}
              </ul>
            ) : <p className="text-sm text-slate-600">Aucun médicament du catalogue n'a été reconnu dans l'ordonnance.</p>}
            <div className="mt-4">
              <SelectField label="Ajouter un médicament (facturé en supplément)" value="" onChange={e => e.target.value && setExtra(x => [...x, e.target.value])}>
                <option value="">Choisir…</option>
                {meds.filter(m => !prescribed.some(p => p.id === m.id) && !extra.includes(m.id)).map(m => <option key={m.id} value={m.id} disabled={m.stock <= 0}>{m.name} ({m.stock} en stock)</option>)}
              </SelectField>
            </div>
            <Btn size="lg" className="mt-6 w-full" disabled={busy} onClick={dispense}>{busy ? 'Délivrance…' : 'Délivrer et envoyer à la caisse'}</Btn>
          </Panel>
        ) : <EmptyState icon={<Pill size={40} />} title="Aucune ordonnance sélectionnée" />}
      </div>
    </div>
  );
};

// ============================================================================
// Caisse : encaissement côté serveur, reçu imprimable
// ============================================================================

export const CashierDashboard: React.FC = () => {
  const { api, clinic } = useAuth();
  const { notify } = useToast();
  const currency = clinic?.currency ?? 'FCFA';
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Invoice | null>(null);
  const [method, setMethod] = useState('Espèces');
  const [busy, setBusy] = useState(false);

  const load = () => api<Invoice[]>('/api/invoices?status=pending,paid').then(setInvoices).catch(() => {});
  usePolling(load, 5000);

  const pending = invoices.filter(i => i.status === 'pending').reverse();
  const paidToday = invoices.filter(i => i.status === 'paid' && isToday(i.paidAt ?? i.updatedAt));
  const selected = pending.find(i => i.id === selId) ?? pending[0] ?? null;

  const pay = async (inv: Invoice) => {
    setBusy(true);
    try {
      const r = await api<{ discharged?: boolean; remaining?: number; queued?: boolean }>(`/api/invoices/${inv.id}/pay`, { json: { paymentMethod: method } });
      setReceipt({ ...inv, status: 'paid', paidAt: new Date().toISOString(), paymentMethod: method });
      notify(r.queued ? "Paiement enregistré sur cet appareil. Il sera envoyé dès le retour d'Internet." : r.discharged ? 'Paiement enregistré, sortie du patient validée' : r.remaining ? `Paiement enregistré. ${r.remaining} autre(s) facture(s) en attente pour ce patient.` : 'Paiement enregistré', 'success');
      setSelId(null);
      load();
    } catch (e: any) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const cancel = async (inv: Invoice) => {
    const reason = window.prompt("Motif de l'annulation de cette facture :");
    if (reason === null) return;
    try { await api(`/api/invoices/${inv.id}/cancel`, { json: { reason } }); notify('Facture annulée', 'success'); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="billing" />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Recette du jour" value={money(paidToday.reduce((s, i) => s + i.amount, 0), currency)} icon={<Wallet size={20} />} />
        <StatCard label="Encours" value={money(pending.reduce((s, i) => s + i.amount, 0), currency)} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Factures en attente" value={pending.length} icon={<Receipt size={20} />} tone="sky" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <section aria-label="Factures en attente" className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Receipt size={20} className="text-emerald-700" aria-hidden /> Factures en attente</h2>
          {pending.length === 0 ? <EmptyState icon={<CheckCircle2 size={36} />} title="Tout est réglé" /> : (
            <ul className="space-y-3">
              {pending.map(inv => (
                <li key={inv.id}>
                  <button onClick={() => setSelId(inv.id)} aria-pressed={selected?.id === inv.id} className={`w-full rounded-2xl border p-4 text-left ${selected?.id === inv.id ? 'border-emerald-600 bg-emerald-50/60' : 'border-slate-200 bg-white hover:border-emerald-300'}`}>
                    <p className="font-semibold text-slate-900">{fullName(inv.patient)}</p>
                    <p className="text-sm font-semibold text-emerald-800">{money(inv.amount, currency)}</p>
                    {inv.patient?.status && inv.patient.status !== 'CASHIER_WAITING' && <p className="text-xs text-slate-600">Patient actuellement : {STATUS_LABELS[inv.patient.status] ?? inv.patient.status}</p>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {selected ? (
          <Panel>
            <div className="mb-6 flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-800" aria-hidden><Receipt size={26} /></span>
              <div><h2 className="text-2xl font-bold">{fullName(selected.patient)}</h2><p className="text-sm text-slate-600">Facture du {dateTime(selected.createdAt)} · {selected.patient?.fileNumber}</p></div>
            </div>
            <dl className="space-y-3 rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200">
              <div className="flex justify-between gap-4 text-sm"><dt className="text-slate-600">Prestations</dt><dd className="text-right font-semibold text-slate-900">{selected.service || 'Prestations cliniques'}</dd></div>
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-3 text-xl font-bold"><dt>Total</dt><dd className="text-emerald-800">{money(selected.amount, currency)}</dd></div>
            </dl>
            {selected.patient?.status && selected.patient.status !== 'CASHIER_WAITING' && (
              <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950 ring-1 ring-amber-200">Le patient est encore au poste « {STATUS_LABELS[selected.patient.status] ?? selected.patient.status} ». Le paiement est possible, mais sa sortie ne sera validée qu'à la fin de son parcours.</p>
            )}
            <SelectField className="mt-5" label="Mode de paiement" value={method} onChange={e => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
            </SelectField>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Btn size="lg" className="flex-1" disabled={busy} onClick={() => pay(selected)}>{busy ? 'Enregistrement…' : 'Encaisser et éditer le reçu'}</Btn>
              <Btn size="lg" variant="secondary" onClick={() => cancel(selected)}><Ban size={16} aria-hidden /> Annuler la facture</Btn>
            </div>
          </Panel>
        ) : <EmptyState icon={<Receipt size={40} />} title="Sélectionnez une facture" />}
      </div>

      <Panel>
        <h2 className="mb-4 text-lg font-bold">Encaissements du jour</h2>
        {paidToday.length === 0 ? <p className="text-sm text-slate-600">Aucun encaissement aujourd'hui.</p> : (
          <ul className="divide-y divide-slate-100">
            {paidToday.map(inv => (
              <li key={inv.id} className="flex items-center justify-between gap-3 py-3">
                <div><p className="font-semibold">{fullName(inv.patient)}</p><p className="text-xs text-slate-600">{dateTime(inv.paidAt ?? inv.updatedAt)}</p></div>
                <div className="flex items-center gap-3"><p className="font-bold tabular-nums">{money(inv.amount, currency)}</p><Btn size="sm" variant="ghost" onClick={() => setReceipt(inv)} aria-label={`Réimprimer le reçu de ${fullName(inv.patient)}`}><Printer size={15} aria-hidden /></Btn></div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Modal open={!!receipt} onClose={() => setReceipt(null)} title="Reçu de caisse" size="sm">
        {receipt && (
          <div>
            <div className="print-area rounded-2xl p-2 text-sm">
              <div className="text-center">
                <p className="text-lg font-bold">{clinic?.name}</p>
                {(clinic?.city || clinic?.phone) && <p className="text-slate-600">{[clinic?.city, clinic?.phone].filter(Boolean).join(' · ')}</p>}
                <p className="mt-1 text-xs text-slate-500">Reçu n° {receipt.id.slice(-8).toUpperCase()}</p>
              </div>
              <div className="my-4 border-t border-dashed border-slate-300" />
              <dl className="space-y-2">
                <div className="flex justify-between gap-3"><dt className="text-slate-600">Patient</dt><dd className="font-semibold">{fullName(receipt.patient)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-600">Dossier</dt><dd>{receipt.patient?.fileNumber}</dd></div>
                {receipt.paymentMethod && <div className="flex justify-between gap-3"><dt className="text-slate-600">Paiement</dt><dd>{receipt.paymentMethod}</dd></div>}
                <div className="flex justify-between gap-3"><dt className="text-slate-600">Date</dt><dd>{dateTime(receipt.paidAt ?? new Date())}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-slate-600">Prestations</dt><dd className="text-right">{receipt.service || 'Prestations cliniques'}</dd></div>
              </dl>
              <div className="my-4 border-t border-dashed border-slate-300" />
              <div className="flex justify-between text-base font-bold"><span>Montant payé</span><span>{money(receipt.amount, currency)}</span></div>
              <p className="mt-4 text-center text-xs text-slate-500">Merci de votre confiance.</p>
            </div>
            <Btn className="mt-6 w-full" size="lg" variant="dark" onClick={printArea}><Printer size={18} aria-hidden /> Imprimer</Btn>
          </div>
        )}
      </Modal>
    </div>
  );
};

// ============================================================================
// Hospitalisation : plan des lits (nombre configurable), facturation des nuits
// ============================================================================

export const HospitalDashboard: React.FC = () => {
  const { api, clinic } = useAuth();
  const { notify } = useToast();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const load = () => api<Patient[]>('/api/patients?status=HOSPITALIZED').then(setPatients).catch(() => {});
  usePolling(load, 8000);

  const totalBeds = clinic?.bedCount ?? 20;
  const byBed = new Map(patients.filter(p => p.bedNumber).map(p => [p.bedNumber!, p]));
  const unassigned = patients.filter(p => !p.bedNumber || p.bedNumber > totalBeds);
  const occupancy = totalBeds ? Math.round((patients.length / totalBeds) * 100) : 0;
  const selected = patients.find(p => p.id === selId) ?? null;
  const nights = (p: Patient) => Math.max(1, Math.ceil((Date.now() - new Date(p.hospitalizedAt ?? p.updatedAt).getTime()) / 86400000));

  const discharge = async (p: Patient, status: string) => {
    try {
      await api(`/api/patients/${p.id}`, { method: 'PUT', json: { status } });
      notify(status === 'CASHIER_WAITING' ? `${fullName(p)} : lit libéré, ${nights(p)} nuit(s) facturée(s)` : `${fullName(p)} renvoyé(e) au médecin`, 'success');
      setSelId(null);
      load();
    } catch (e: any) { notify(e.message, 'error'); }
  };

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="secondary" />
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-xl font-bold">Taux d'occupation</h2><p className="text-sm text-slate-600">Capacité : {totalBeds} lits (modifiable dans Administration &gt; Paramètres)</p></div>
          <p className="rounded-xl bg-emerald-50 px-4 py-2 font-bold text-emerald-900">{patients.length} / {totalBeds} occupés ({occupancy} %)</p>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={occupancy} aria-valuemin={0} aria-valuemax={100} aria-label="Occupation des lits">
          <div className={`h-full rounded-full ${occupancy >= 90 ? 'bg-red-600' : occupancy >= 70 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${Math.min(100, occupancy)}%` }} />
        </div>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-label="Plan des lits">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><BedDouble size={20} className="text-emerald-700" aria-hidden /> Plan des lits</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: totalBeds }, (_, i) => i + 1).map(n => {
              const p = byBed.get(n);
              return (
                <li key={n}>
                  <button disabled={!p} onClick={() => p && setSelId(p.id)} aria-pressed={!!p && selId === p.id} className={`flex h-28 w-full flex-col justify-between rounded-2xl border p-3 text-left transition-all ${p ? (selId === p.id ? 'border-emerald-600 bg-emerald-50 shadow-sm' : 'border-indigo-200 bg-indigo-50/50 hover:border-indigo-400') : 'border-slate-200 bg-white text-slate-400'}`}>
                    <span className={`text-xs font-semibold ${p ? 'text-indigo-800' : 'text-slate-500'}`}>Lit {n}</span>
                    {p ? <span><span className="block truncate text-sm font-semibold text-slate-900">{fullName(p)}</span><span className="text-xs text-slate-600">{nights(p)} nuit(s)</span></span> : <span className="text-sm">Libre</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          {unassigned.length > 0 && (
            <div className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <p className="text-sm font-semibold text-amber-950">Patients sans lit attribué (capacité dépassée)</p>
              <ul className="mt-2 flex flex-wrap gap-2">{unassigned.map(p => <li key={p.id}><button onClick={() => setSelId(p.id)} className="rounded-lg bg-white px-2.5 py-1 text-sm font-semibold ring-1 ring-amber-200">{fullName(p)}</button></li>)}</ul>
            </div>
          )}
        </section>
        {selected ? (
          <Panel>
            <PatientHeader patient={selected} subtitle={`Lit ${selected.bedNumber ?? '?'} · admis le ${dateTime(selected.hospitalizedAt ?? selected.updatedAt)}`} icon={<UserCheck size={26} />} tone="bg-indigo-100 text-indigo-800" />
            <AllergyBanner patient={selected} />
            <h3 className="mb-2 text-sm font-semibold text-slate-700">Constantes d'admission</h3>
            <VitalsGrid vitals={selected.vitals} />
            <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-700">Derniers actes</h3>
            <HistoryTimeline treatments={selected.treatments} limit={3} />
            <div className="mt-6 grid gap-2">
              <Btn size="lg" onClick={() => discharge(selected, 'CASHIER_WAITING')}>Sortie : libérer le lit et facturer {nights(selected)} nuit(s)</Btn>
              <Btn variant="secondary" onClick={() => discharge(selected, 'DOCTOR_QUEUE')}>Renvoyer au médecin</Btn>
            </div>
          </Panel>
        ) : <EmptyState icon={<BedDouble size={36} />} title="Sélectionnez un lit occupé" text="Vous verrez les constantes, l'historique et les actions de sortie." />}
      </div>
    </div>
  );
};

// ============================================================================
// Comptabilité : journal des factures, filtres, export CSV
// ============================================================================

export const AccountingDashboard: React.FC = () => {
  const { api, clinic } = useAuth();
  const currency = clinic?.currency ?? 'FCFA';
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [period, setPeriod] = useState('30');
  const load = () => api<Invoice[]>('/api/invoices').then(setInvoices).catch(() => {}).finally(() => setLoading(false));
  usePolling(load, 15000);

  const filtered = useMemo(() => {
    const since = period === 'all' ? 0 : Date.now() - Number(period) * 86400000;
    return invoices.filter(i => (status === 'all' || i.status === status) && new Date(i.createdAt).getTime() >= since);
  }, [invoices, status, period]);
  const paid = filtered.filter(i => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
  const pending = filtered.filter(i => i.status === 'pending').reduce((s, i) => s + i.amount, 0);
  const statusLabel: Record<string, string> = { paid: 'Payée', pending: 'En attente', cancelled: 'Annulée' };

  const exportCsv = () => {
    const rows = [['Date', 'Patient', 'Dossier', 'Prestations', 'Montant', 'Statut', 'Payée le', 'Mode de paiement']].concat(
      filtered.map(i => [new Date(i.createdAt).toLocaleString('fr-FR'), fullName(i.patient), i.patient?.fileNumber ?? '', i.service ?? '', String(i.amount), statusLabel[i.status] ?? i.status, i.paidAt ? new Date(i.paidAt).toLocaleString('fr-FR') : '', i.paymentMethod ?? '']),
    );
    const csv = '﻿' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `factures-${clinic?.slug ?? 'clinique'}.csv` });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Encaissé (période)" value={money(paid, currency)} icon={<TrendingUp size={20} />} />
        <StatCard label="En attente (période)" value={money(pending, currency)} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Factures" value={filtered.length} icon={<Receipt size={20} />} tone="slate" />
      </div>
      <Panel>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-lg font-bold">Journal des factures</h2>
          <div className="flex flex-wrap items-end gap-3">
            <SelectField label="Statut" value={status} onChange={e => setStatus(e.target.value)} className="w-40">
              <option value="all">Tous</option><option value="paid">Payées</option><option value="pending">En attente</option><option value="cancelled">Annulées</option>
            </SelectField>
            <SelectField label="Période" value={period} onChange={e => setPeriod(e.target.value)} className="w-40">
              <option value="1">Aujourd'hui</option><option value="7">7 jours</option><option value="30">30 jours</option><option value="all">Tout</option>
            </SelectField>
            <Btn variant="secondary" onClick={exportCsv} disabled={!filtered.length}><Download size={16} aria-hidden /> Export CSV</Btn>
          </div>
        </div>
        {loading ? <p className="py-10 text-center text-slate-600">Chargement…</p> : filtered.length === 0 ? <EmptyState icon={<Receipt size={36} />} title="Aucune facture sur cette période" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-slate-600"><th scope="col" className="py-3 font-semibold">Date</th><th scope="col" className="py-3 font-semibold">Patient</th><th scope="col" className="py-3 font-semibold">Prestations</th><th scope="col" className="py-3 text-right font-semibold">Montant</th><th scope="col" className="py-3 pl-4 font-semibold">Statut</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(i => (
                  <tr key={i.id}>
                    <td className="whitespace-nowrap py-3 text-slate-700">{dateTime(i.createdAt)}</td>
                    <td className="py-3 font-semibold text-slate-900">{fullName(i.patient)}</td>
                    <td className="max-w-xs truncate py-3 text-slate-700" title={i.service}>{i.service}</td>
                    <td className="py-3 text-right font-bold tabular-nums">{money(i.amount, currency)}</td>
                    <td className="py-3 pl-4"><span className={`rounded-lg px-2 py-1 text-xs font-semibold ${i.status === 'paid' ? 'bg-emerald-100 text-emerald-900' : i.status === 'pending' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>{statusLabel[i.status] ?? i.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

// ============================================================================
// Bloc opératoire : protocole + facturation optionnelle de l'acte
// ============================================================================

export const SurgeryDashboard: React.FC = () => {
  const { api, clinic } = useAuth();
  const { notify } = useToast();
  const currency = clinic?.currency ?? 'FCFA';
  const { queue, doneToday, load } = useStationQueue('SURGERY_WAITING', 'SURGERY_REPORT');
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [form, setForm] = useState({ surgeryType: '', anesthesia: 'Générale', duration: '60', details: '', nextStatus: 'HOSPITALIZED', billItem: '' });
  const [busy, setBusy] = useState(false);
  usePolling(() => { if (!catalog.length) api<CatalogItem[]>('/api/catalog').then(setCatalog).catch(() => {}); }, 60000);

  const selected = queue.find(p => p.id === selId) ?? queue[0] ?? null;
  const acts = catalog.filter(c => c.category === 'chirurgie');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await api('/api/treatments', {
        json: { patientId: selected.id, type: 'SURGERY_REPORT', status: 'completed', diagnosis: form.surgeryType,
          description: `Intervention : ${form.surgeryType}\nAnesthésie : ${form.anesthesia}\nDurée : ${form.duration} min\nProtocole : ${form.details}` },
      });
      const act = acts.find(a => a.id === form.billItem);
      if (act) await api('/api/invoices', { json: { patientId: selected.id, amount: act.price, service: act.name } });
      await api(`/api/patients/${selected.id}`, { method: 'PUT', json: { status: form.nextStatus } });
      notify(`Intervention de ${fullName(selected)} enregistrée`, 'success');
      setForm({ surgeryType: '', anesthesia: 'Générale', duration: '60', details: '', nextStatus: 'HOSPITALIZED', billItem: '' });
      setSelId(null);
      load();
    } catch (err: any) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <FlowGuide currentStepId="secondary" />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard label="En attente d'intervention" value={queue.length} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Interventions aujourd'hui" value={doneToday} icon={<CheckCircle2 size={20} />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <QueueList title="Programme opératoire" icon={<Scissors size={20} />} patients={queue} selectedId={selected?.id} onSelect={p => setSelId(p.id)} empty="Aucun patient en attente" />
        {selected ? (
          <Panel>
            <PatientHeader patient={selected} subtitle="Protocole opératoire" icon={<Scissors size={26} />} tone="bg-red-100 text-red-800" />
            <AllergyBanner patient={selected} />
            <form onSubmit={submit} className="grid gap-5 sm:grid-cols-3">
              <Field className="sm:col-span-3" label="Intervention" required value={form.surgeryType} onChange={set('surgeryType')} placeholder="Ex. Appendicectomie" />
              <SelectField label="Anesthésie" value={form.anesthesia} onChange={set('anesthesia')}><option>Générale</option><option>Locale / régionale</option><option>Péridurale</option><option>Rachianesthésie</option></SelectField>
              <Field label="Durée (min)" type="number" min={1} required value={form.duration} onChange={set('duration')} />
              <SelectField label="Acte facturé" value={form.billItem} onChange={set('billItem')}>
                <option value="">Déjà facturé / aucun</option>
                {acts.map(a => <option key={a.id} value={a.id}>{a.name} ({money(a.price, currency)})</option>)}
              </SelectField>
              <TextAreaField className="sm:col-span-3" label="Protocole, incidents, constats" required value={form.details} onChange={set('details')} />
              <SelectField className="sm:col-span-3" label="Orientation post-opératoire" value={form.nextStatus} onChange={set('nextStatus')}>
                <option value="HOSPITALIZED">Hospitalisation (surveillance)</option><option value="CASHIER_WAITING">Sortie : passage en caisse</option><option value="DOCTOR_QUEUE">Retour au médecin</option>
              </SelectField>
              <Btn type="submit" size="lg" disabled={busy} className="sm:col-span-3">Valider l'intervention</Btn>
            </form>
          </Panel>
        ) : <EmptyState icon={<Scissors size={40} />} title="Aucun patient sélectionné" />}
      </div>
    </div>
  );
};
