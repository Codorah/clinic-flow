import React from 'react';
import { CheckCircle2, AlertTriangle, FileText, Clock } from 'lucide-react';
import { TREATMENT_LABELS, dateTime, fullName, time } from '@/src/lib/format';
import { EmptyState } from '../ui/field';

export interface Patient {
  id: string; firstName: string; lastName: string; fileNumber?: string; age?: number; gender?: string; phone?: string;
  status: string; vitals?: any; allergies?: string; bloodGroup?: string; emergencyContact?: string; importedFrom?: string;
  assignedDoctorId?: string; assignedNurseId?: string; bedNumber?: number | null; hospitalizedAt?: string;
  createdAt: string; updatedAt: string; treatments?: any[]; invoices?: any[];
}

export function StatCard({ label, value, icon, tone = 'emerald', hint }: { label: string; value: React.ReactNode; icon: React.ReactNode; tone?: 'emerald' | 'amber' | 'red' | 'sky' | 'violet' | 'slate'; hint?: string }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700',
    sky: 'bg-sky-50 text-sky-700', violet: 'bg-violet-50 text-violet-700', slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${tones[tone]}`} aria-hidden>{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <p className="truncate text-2xl font-bold tabular-nums text-slate-900">{value}</p>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}

/** File d'attente sélectionnable, navigable au clavier (boutons natifs). */
export function QueueList({ title, icon, patients, selectedId, onSelect, empty, renderMeta, action }: {
  title: string; icon: React.ReactNode; patients: Patient[]; selectedId?: string | null; onSelect?: (p: Patient) => void;
  empty: string; renderMeta?: (p: Patient) => React.ReactNode; action?: (p: Patient) => React.ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><span className="text-emerald-700" aria-hidden>{icon}</span>{title}</h2>
        <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-sm font-semibold text-emerald-900">{patients.length}</span>
      </div>
      {patients.length === 0 ? <EmptyState icon={<CheckCircle2 size={36} />} title={empty} /> : (
        <ul className="space-y-3">
          {patients.map(p => {
            const on = selectedId === p.id;
            const body = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{fullName(p)}</p>
                    <p className="text-sm text-slate-600">{p.fileNumber ?? `#${p.id.slice(0, 6)}`}{p.age != null ? ` · ${p.age} ans` : ''}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-slate-500"><Clock size={12} aria-hidden /> {time(p.updatedAt)}</span>
                </div>
                {renderMeta?.(p)}
              </>
            );
            return (
              <li key={p.id}>
                {onSelect ? (
                  <button onClick={() => onSelect(p)} aria-pressed={on} className={`w-full rounded-2xl border p-4 text-left transition-all ${on ? 'border-emerald-600 bg-emerald-50/60 shadow-sm' : 'border-slate-200 bg-white hover:border-emerald-300'}`}>{body}</button>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">{body}{action && <div className="mt-3">{action(p)}</div>}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 ${className}`}>{children}</div>;
}

export function PatientHeader({ patient, subtitle, icon, tone = 'bg-emerald-100 text-emerald-800' }: { patient: Patient; subtitle: string; icon: React.ReactNode; tone?: string }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${tone}`} aria-hidden>{icon}</span>
      <div className="min-w-0">
        <h2 className="truncate text-2xl font-bold text-slate-900">{fullName(patient)}</h2>
        <p className="text-sm text-slate-600">{subtitle} · {patient.fileNumber ?? patient.id.slice(0, 8)}{patient.age != null ? ` · ${patient.age} ans` : ''}{patient.gender ? ` · ${patient.gender}` : ''}</p>
      </div>
    </div>
  );
}

export function AllergyBanner({ patient }: { patient: Patient }) {
  if (!patient.allergies) return null;
  return (
    <p role="note" className="mb-5 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900 ring-1 ring-red-200">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden /> Allergies : {patient.allergies}
    </p>
  );
}

export function VitalsGrid({ vitals }: { vitals?: any }) {
  if (!vitals) return <p className="text-sm text-slate-600">Aucune constante enregistrée.</p>;
  const temp = parseFloat(vitals.temp);
  const hr = parseInt(vitals.hr);
  const spo2 = parseInt(vitals.spo2);
  const items = [
    { k: 'Température', v: vitals.temp ? `${vitals.temp} °C` : '--', alert: temp >= 38 || temp < 35.5 },
    { k: 'Tension', v: vitals.bp || '--', alert: (() => { const [s, d] = String(vitals.bp || '').split('/').map(Number); return s >= 140 || d >= 90 || (s > 0 && s < 90); })() },
    { k: 'Pouls', v: vitals.hr ? `${vitals.hr} bpm` : '--', alert: hr > 100 || (hr > 0 && hr < 50) },
    { k: 'SpO₂', v: vitals.spo2 ? `${vitals.spo2} %` : '--', alert: spo2 > 0 && spo2 < 94 },
    { k: 'Poids', v: vitals.weight ? `${vitals.weight} kg` : '--', alert: false },
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map(i => (
          <div key={i.k} className={`rounded-xl p-3 ring-1 ${i.alert ? 'bg-red-50 ring-red-200' : 'bg-slate-50 ring-slate-200'}`}>
            <dt className="text-xs font-medium text-slate-600">{i.k}</dt>
            <dd className={`text-base font-bold ${i.alert ? 'text-red-800' : 'text-slate-900'}`}>{i.v}{i.alert && <span className="sr-only"> (valeur anormale)</span>}</dd>
          </div>
        ))}
      </dl>
      {vitals.concerns && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-950">« {vitals.concerns} »</p>}
      {vitals.nurseName && <p className="mt-2 text-xs text-slate-500">Relevé par {vitals.nurseName}{vitals.timestamp ? ` le ${dateTime(vitals.timestamp)}` : ''}</p>}
    </div>
  );
}

/** Historique clinique chronologique (consultations, résultats, comptes rendus). */
export function HistoryTimeline({ treatments, limit }: { treatments?: any[]; limit?: number }) {
  const list = (treatments ?? []).slice(0, limit ?? 100);
  if (!list.length) return <EmptyState icon={<FileText size={32} />} title="Aucun antécédent enregistré" />;
  return (
    <ol className="space-y-3">
      {list.map(t => (
        <li key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold text-slate-900">{TREATMENT_LABELS[t.type] ?? t.type}</p>
            <p className="text-xs text-slate-500">{dateTime(t.createdAt)}{t.authorName ? ` · ${t.authorName}` : ''}</p>
          </div>
          {t.diagnosis && <p className="mt-2 text-sm text-slate-800"><span className="font-semibold">Diagnostic / état : </span>{t.diagnosis}</p>}
          {t.prescriptions && <p className="mt-1 text-sm text-slate-800"><span className="font-semibold">Prescriptions : </span>{t.prescriptions}</p>}
          {t.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{t.description}</p>}
        </li>
      ))}
    </ol>
  );
}

export function useClinicCurrency() {
  try { return JSON.parse(localStorage.getItem('cf_clinic') || '{}').currency || 'FCFA'; } catch { return 'FCFA'; }
}
