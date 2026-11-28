import React, { useEffect, useMemo, useState } from 'react';
import { History, Search, Share2, Printer, Download, X, Link2Off, RefreshCw, FileText, EyeOff } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useToast } from '../lib/toast';
import { SelectField, Btn, EmptyState, Skeleton } from './ui/field';
import { Panel, VitalsGrid, HistoryTimeline, AllergyBanner, type Patient } from './dashboards/shared';
import { STATUS_LABELS, date, dateTime, fullName, money, latestConsultation } from '../lib/format';
import { Modal } from './ui/modal';
import { ShareModal, ImportShareModal } from './SharingModals';
import { printArea } from '../lib/print';
import { useEscape } from '../lib/hooks';

export const PatientHistory: React.FC = () => {
  const { api, searchQuery, clinic, role } = useAuth();
  const { notify } = useToast();
  const [all, setAll] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchQuery);
  const [status, setStatus] = useState('ALL');
  const [age, setAge] = useState('ALL');
  const [selected, setSelected] = useState<Patient | null>(null);
  const [shareFor, setShareFor] = useState<Patient | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [shares, setShares] = useState<any[]>([]);
  const [rx, setRx] = useState(false);
  const currency = clinic?.currency ?? 'FCFA';
  const canShare = role === 'admin' || role === 'doctor' || role === 'reception';
  useEscape(() => setSelected(null), !!selected);

  const load = async () => {
    setLoading(true);
    try {
      setAll(await api<Patient[]>('/api/patients?limit=1000'));
      if (canShare) setShares(await api<any[]>('/api/shares'));
    } catch (e: any) { notify(e.message, 'error'); }
    finally { setLoading(false); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, []);
  useEffect(() => { setSearch(searchQuery); }, [searchQuery]);

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    return all.filter(p => {
      if (t && !(`${p.firstName} ${p.lastName}`.toLowerCase().includes(t) || p.phone?.toLowerCase().includes(t) || p.fileNumber?.toLowerCase().includes(t)
        || p.treatments?.some(x => x.diagnosis?.toLowerCase().includes(t)))) return false;
      if (status !== 'ALL' && p.status !== status) return false;
      if (age !== 'ALL') {
        if (p.age == null) return false;
        if (age === 'CHILD' && p.age >= 18) return false;
        if (age === 'ADULT' && (p.age < 18 || p.age > 60)) return false;
        if (age === 'SENIOR' && p.age <= 60) return false;
      }
      return true;
    });
  }, [all, search, status, age]);

  const revoke = async (id: string) => {
    try { await api(`/api/shares/${id}`, { method: 'DELETE' }); notify('Code de transfert révoqué', 'success'); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  const anonymize = async (p: Patient) => {
    if (!window.confirm(`Anonymiser définitivement le dossier de ${fullName(p)} ?

L'identité, les coordonnées et les textes cliniques seront effacés. Les montants facturés sont conservés. Cette action est irréversible.`)) return;
    try { await api(`/api/patients/${p.id}/anonymize`, { method: 'POST' }); notify('Dossier anonymisé', 'success'); setSelected(null); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  const activeShares = shares.filter(s => !s.revokedAt && !s.usedAt && new Date(s.expiresAt) > new Date());

  return (
    <div className="space-y-6">
      <Panel>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl font-bold"><History size={22} className="text-emerald-700" aria-hidden /> Archives de l'établissement</h2>
          <div className="flex flex-wrap gap-2">
            {canShare && <Btn variant="secondary" onClick={() => setImportOpen(true)}><Download size={16} aria-hidden /> Importer un dossier</Btn>}
            <Btn variant="ghost" onClick={load} aria-label="Actualiser la liste"><RefreshCw size={16} aria-hidden /></Btn>
          </div>
        </div>
        <div className="mb-6 grid gap-4 md:grid-cols-4">
          <div className="flex flex-col gap-2 md:col-span-2">
            <label htmlFor="arch-search" className="text-sm font-semibold text-slate-800">Rechercher</label>
            <div className="relative">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden />
              <input id="arch-search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nom, téléphone, n° dossier, diagnostic…" className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15" />
            </div>
          </div>
          <SelectField label="Statut" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="ALL">Tous les statuts</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
          <SelectField label="Âge" value={age} onChange={e => setAge(e.target.value)}>
            <option value="ALL">Tous les âges</option><option value="CHILD">Enfants (moins de 18 ans)</option><option value="ADULT">Adultes (18 à 60 ans)</option><option value="SENIOR">Plus de 60 ans</option>
          </SelectField>
        </div>
        <p className="mb-3 text-sm text-slate-600" aria-live="polite">{loading ? 'Chargement…' : `${filtered.length} dossier(s)`}</p>
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-20" />)}</div>
        ) : filtered.length === 0 ? <EmptyState icon={<Search size={32} />} title="Aucun dossier ne correspond" text="Modifiez la recherche ou les filtres." /> : (
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(p => (
              <li key={p.id}>
                <button onClick={() => setSelected(p)} className="flex w-full items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-400">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900">{fullName(p)}</span>
                    <span className="text-sm text-slate-600">{p.fileNumber}{p.age != null ? ` · ${p.age} ans` : ''}</span>
                    {p.importedFrom && <span className="mt-1 block text-xs text-sky-800">Importé de {p.importedFrom}</span>}
                  </span>
                  <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${p.status === 'DISCHARGED' ? 'bg-emerald-100 text-emerald-900' : p.status === 'HOSPITALIZED' ? 'bg-indigo-100 text-indigo-900' : p.status === 'ARCHIVED' ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-900'}`}>{STATUS_LABELS[p.status] ?? p.status}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {canShare && activeShares.length > 0 && (
        <Panel>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Share2 size={18} className="text-emerald-700" aria-hidden /> Codes de transfert actifs</h2>
          <ul className="divide-y divide-slate-100">
            {activeShares.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="font-semibold">{fullName(s.patient)} <span className="ml-2 font-mono text-sm text-slate-700">{s.code}</span></p><p className="text-xs text-slate-600">Expire le {dateTime(s.expiresAt)} · créé par {s.createdByName}</p></div>
                <Btn size="sm" variant="secondary" onClick={() => revoke(s.id)}><Link2Off size={15} aria-hidden /> Révoquer</Btn>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {selected && (
        <section aria-label={`Dossier de ${fullName(selected)}`} className="print-area rounded-3xl border border-slate-200 bg-white p-5 shadow-xl sm:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-slate-600">{clinic?.name} · Dossier {selected.fileNumber}</p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">{fullName(selected)}</h2>
              <p className="text-slate-700">{[selected.age != null && `${selected.age} ans`, selected.gender, selected.phone, selected.bloodGroup && `Groupe ${selected.bloodGroup}`].filter(Boolean).join(' · ')}</p>
              <p className="text-sm text-slate-600">Créé le {date(selected.createdAt)}{selected.importedFrom ? ` · importé de ${selected.importedFrom}` : ''}</p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              {latestConsultation(selected.treatments)?.prescriptions && <Btn variant="secondary" onClick={() => setRx(true)}><FileText size={16} aria-hidden /> Ordonnance</Btn>}
              {role === 'admin' && selected.lastName !== 'anonymisé' ? <Btn variant="ghost" onClick={() => anonymize(selected)} aria-label="Anonymiser ce dossier"><EyeOff size={16} aria-hidden /></Btn> : null}
              {canShare && <Btn variant="secondary" onClick={() => setShareFor(selected)}><Share2 size={16} aria-hidden /> Transférer</Btn>}
              <Btn variant="secondary" onClick={printArea}><Printer size={16} aria-hidden /> Imprimer</Btn>
              <Btn variant="ghost" onClick={() => setSelected(null)} aria-label="Fermer le dossier"><X size={18} aria-hidden /></Btn>
            </div>
          </div>
          <AllergyBanner patient={selected} />
          <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr]">
            <div className="space-y-6">
              <div><h3 className="mb-3 font-semibold text-slate-800">Dernières constantes</h3><VitalsGrid vitals={selected.vitals} /></div>
              {selected.emergencyContact && <p className="text-sm text-slate-700"><span className="font-semibold">Contact d'urgence : </span>{selected.emergencyContact}</p>}
              {!!selected.invoices?.length && (
                <div>
                  <h3 className="mb-3 font-semibold text-slate-800">Facturation</h3>
                  <ul className="space-y-2 text-sm">
                    {selected.invoices.map((i: any) => (
                      <li key={i.id} className="flex justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                        <span className="truncate text-slate-700" title={i.service}>{date(i.createdAt)} · {i.service}</span>
                        <span className={`shrink-0 font-semibold ${i.status === 'paid' ? 'text-emerald-800' : i.status === 'pending' ? 'text-amber-800' : 'text-slate-500 line-through'}`}>{money(i.amount, currency)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div><h3 className="mb-3 font-semibold text-slate-800">Historique clinique</h3><HistoryTimeline treatments={selected.treatments} /></div>
          </div>
        </section>
      )}

      <Modal open={rx && !!selected} onClose={() => setRx(false)} title="Ordonnance" size="md">
        {selected && (() => {
          const c = latestConsultation(selected.treatments);
          return (
            <div>
              <div className="print-area p-2 text-sm">
                <div className="text-center"><p className="text-lg font-bold">{clinic?.name}</p>{(clinic?.city || clinic?.phone) && <p className="text-slate-600">{[clinic?.city, clinic?.phone].filter(Boolean).join(' · ')}</p>}</div>
                <div className="my-4 border-t border-slate-300" />
                <p><span className="font-semibold">Patient :</span> {fullName(selected)}{selected.age != null ? `, ${selected.age} ans` : ''}</p>
                <p><span className="font-semibold">Date :</span> {c ? dateTime(c.createdAt) : date(new Date())}</p>
                {selected.allergies && <p className="mt-1 font-semibold text-red-800">Allergies : {selected.allergies}</p>}
                <p className="mt-5 font-semibold">Prescription</p>
                <p className="mt-1 whitespace-pre-line text-base">{c?.prescriptions}</p>
                {c?.description && <p className="mt-3 whitespace-pre-line">{c.description}</p>}
                <p className="mt-10 text-right text-slate-600">Signature et cachet du médecin</p>
              </div>
              <Btn className="mt-6 w-full" size="lg" variant="dark" onClick={printArea}><Printer size={18} aria-hidden /> Imprimer l'ordonnance</Btn>
            </div>
          );
        })()}
      </Modal>
      <ShareModal patient={shareFor} open={!!shareFor} onClose={() => { setShareFor(null); load(); }} />
      <ImportShareModal open={importOpen} onClose={() => setImportOpen(false)} onImported={load} />
    </div>
  );
};
