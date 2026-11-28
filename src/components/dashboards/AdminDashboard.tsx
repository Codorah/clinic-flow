import React, { useEffect, useState } from 'react';
import {
  Users, TrendingUp, TrendingDown, Wallet, Clock, Package, Shield, Trash2, KeyRound, Settings, RefreshCcw, AlertTriangle,
  Copy, Download, History, Building2, Plus, Check, X, Lock,
} from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../lib/toast';
import { Field, SelectField, Btn, EmptyState, Skeleton } from '../ui/field';
import { Modal } from '../ui/modal';
import { Panel } from './shared';
import { ColumnChart } from './ColumnChart';
import { STATUS_LABELS, TREATMENT_LABELS, dateTime, money } from '../../lib/format';

type Tab = 'analytics' | 'inventory' | 'users' | 'settings' | 'audit' | 'platform';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrateur', reception: 'Réception', nurse: 'Infirmerie', doctor: 'Médecin', lab: 'Laboratoire', radiology: 'Radiologie',
  surgery: 'Bloc opératoire', pharmacy: 'Pharmacie', accounting: 'Comptabilité', cashier: 'Caisse', hospitalization: 'Hospitalisation',
};

export const AdminDashboard: React.FC = () => {
  const { platformAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('analytics');
  const tabs: { id: Tab; label: string }[] = [
    { id: 'analytics', label: 'Analyses' }, { id: 'inventory', label: 'Stocks & prix' }, { id: 'users', label: 'Personnel' },
    { id: 'settings', label: 'Paramètres' }, { id: 'audit', label: 'Journal' },
    ...(platformAdmin ? [{ id: 'platform' as Tab, label: 'Plateforme' }] : []),
  ];
  return (
    <div className="space-y-6 pb-12">
      <div className="overflow-x-auto [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:[mask-image:none]">
        <div role="tablist" aria-label="Administration" className="inline-flex min-w-max rounded-2xl bg-slate-200/60 p-1">
          {tabs.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${tab === t.id ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-700 hover:text-slate-900'}`}>{t.label}</button>
          ))}
        </div>
      </div>
      {tab === 'analytics' && <Analytics />}
      {tab === 'inventory' && <Inventory />}
      {tab === 'users' && <Staff />}
      {tab === 'settings' && <ClinicSettings />}
      {tab === 'audit' && <AuditLog />}
      {tab === 'platform' && <Platform />}
    </div>
  );
};

// ---------------------------------------------------------------------------

function Trend({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold ${up ? 'text-emerald-800' : 'text-red-700'}`}>
      {up ? <TrendingUp size={15} aria-hidden /> : <TrendingDown size={15} aria-hidden />}{up ? '+' : ''}{value} % <span className="font-normal text-slate-600">vs 7 j précédents</span>
    </span>
  );
}

function Analytics() {
  const { api, clinic } = useAuth();
  const currency = clinic?.currency ?? 'FCFA';
  const [s, setS] = useState<any>(null);
  const [err, setErr] = useState('');
  const load = () => { setErr(''); api('/api/stats').then(setS).catch(e => setErr(e.message)); };
  useEffect(load, []);

  if (err) return <EmptyState icon={<AlertTriangle size={36} />} title="Statistiques indisponibles" text={err} />;
  if (!s) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28" />)}<Skeleton className="h-72 md:col-span-2" /><Skeleton className="h-72 md:col-span-2" /></div>;

  const services = Object.entries(s.byTreatment30 as Record<string, number>).sort((a, b) => b[1] - a[1]);
  const svcMax = Math.max(1, ...services.map(x => x[1]));
  const queues = Object.entries(s.byStatus as Record<string, number>).filter(([k]) => !['DISCHARGED', 'ARCHIVED', 'NONE'].includes(k));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Vue d'ensemble</h2>
        <Btn variant="ghost" onClick={load} aria-label="Actualiser les statistiques"><RefreshCcw size={16} aria-hidden /> Actualiser</Btn>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicateurs clés">
        <Kpi label="Recettes (7 jours)" value={money(s.revenue7, currency)} extra={<Trend value={s.revenueTrend} />} icon={<Wallet size={20} />} />
        <Kpi label="Nouveaux patients (7 jours)" value={s.patients7} extra={<Trend value={s.patientsTrend} />} icon={<Users size={20} />} />
        <Kpi label="Patients en cours de parcours" value={s.activePatients} extra={<span className="text-sm text-slate-600">{s.totalPatients} dossiers au total</span>} icon={<Clock size={20} />} />
        <Kpi label="Encours à encaisser" value={money(s.pendingAmount, currency)} extra={<span className="text-sm text-slate-600">{s.pendingInvoices} facture(s) en attente</span>} icon={<AlertTriangle size={20} />} warn={s.pendingInvoices > 0} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <h3 className="font-bold">Recettes encaissées par jour</h3>
          <p className="mb-6 text-sm text-slate-600">7 derniers jours, en {currency}</p>
          <ColumnChart data={s.dailyStats.map((d: any) => ({ day: d.day, key: d.key, value: d.revenue }))} color="#047857" format={n => money(n, currency)} title="Recettes par jour" unitLabel={`Recettes (${currency})`} />
        </Panel>
        <Panel>
          <h3 className="font-bold">Nouveaux patients par jour</h3>
          <p className="mb-6 text-sm text-slate-600">7 derniers jours</p>
          <ColumnChart data={s.dailyStats.map((d: any) => ({ day: d.day, key: d.key, value: d.patients }))} color="#0284c7" format={n => `${n} patient${n > 1 ? 's' : ''}`} title="Patients par jour" unitLabel="Patients" />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <h3 className="font-bold">Activité par service</h3>
          <p className="mb-6 text-sm text-slate-600">Actes enregistrés sur 30 jours</p>
          {services.length === 0 ? <p className="text-sm text-slate-600">Aucune activité enregistrée sur la période.</p> : (
            <ul className="space-y-3">
              {services.map(([k, v]) => (
                <li key={k} className="grid grid-cols-[minmax(120px,180px)_1fr_auto] items-center gap-3 text-sm">
                  <span className="truncate text-slate-800">{TREATMENT_LABELS[k] ?? k}</span>
                  <span className="h-5" aria-hidden><span className="block h-full rounded-r-[4px] bg-emerald-700" style={{ width: `${(v / svcMax) * 100}%`, minWidth: 3 }} /></span>
                  <span className="font-semibold tabular-nums text-slate-900">{v}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <h3 className="font-bold">Files d'attente en ce moment</h3>
          <p className="mb-6 text-sm text-slate-600">Nombre de patients par poste</p>
          {queues.length === 0 ? <p className="text-sm text-slate-600">Aucun patient en cours de parcours.</p> : (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {queues.map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200"><dt className="text-xs text-slate-600">{STATUS_LABELS[k] ?? k}</dt><dd className="text-xl font-bold tabular-nums">{v}</dd></div>)}
            </dl>
          )}
          {s.lowStock > 0 && <p className="mt-5 flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900 ring-1 ring-red-200"><AlertTriangle size={16} aria-hidden /> {s.lowStock} article(s) sous le seuil de stock</p>}
        </Panel>
      </div>
    </div>
  );
}

function Kpi({ label, value, extra, icon, warn }: { label: string; value: React.ReactNode; extra: React.ReactNode; icon: React.ReactNode; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${warn ? 'border-amber-200 bg-amber-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="mb-3 flex items-center justify-between"><p className="text-sm font-medium text-slate-600">{label}</p><span className="text-slate-400" aria-hidden>{icon}</span></div>
      <p className="text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      <div className="mt-1">{extra}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const CATEGORIES = ['consultation', 'laboratoire', 'radiologie', 'pharmacie', 'soins', 'chirurgie', 'hospitalisation'];

function Inventory() {
  const { api, clinic } = useAuth();
  const { notify } = useToast();
  const currency = clinic?.currency ?? 'FCFA';
  const [items, setItems] = useState<any[] | null>(null);
  const [edit, setEdit] = useState<{ id: string; price: string; stock: string; minStock: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', category: 'pharmacie', price: '', stock: '0', minStock: '10' });
  const [filter, setFilter] = useState('');
  const load = () => api('/api/catalog').then(setItems).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!edit) return;
    try { await api(`/api/catalog/${edit.id}`, { method: 'PUT', json: edit }); setEdit(null); notify('Article mis à jour', 'success'); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api('/api/catalog', { json: newItem }); setAdding(false); setNewItem({ name: '', category: 'pharmacie', price: '', stock: '0', minStock: '10' }); notify('Article ajouté', 'success'); load(); }
    catch (err: any) { notify(err.message, 'error'); }
  };
  const remove = async (it: any) => {
    if (!window.confirm(`Supprimer « ${it.name} » du catalogue ?`)) return;
    try { await api(`/api/catalog/${it.id}`, { method: 'DELETE' }); load(); } catch (e: any) { notify(e.message, 'error'); }
  };

  if (!items) return <Skeleton className="h-96" />;
  const low = items.filter(i => i.stock <= i.minStock && i.minStock > 0);
  const shown = items.filter(i => !filter || i.category === filter);
  const cell = 'h-9 w-24 rounded-lg border border-slate-300 px-2 text-sm focus:border-emerald-600 focus:outline-none';

  return (
    <Panel>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold"><Package size={22} className="text-emerald-700" aria-hidden /> Catalogue, tarifs et stocks</h2>
          <p className="text-sm text-slate-600">{items.length} articles{low.length ? ` · ${low.length} sous le seuil` : ''}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <SelectField label="Catégorie" value={filter} onChange={e => setFilter(e.target.value)} className="w-44"><option value="">Toutes</option>{CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</SelectField>
          <Btn onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> Ajouter</Btn>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">Catalogue des articles et services</caption>
          <thead><tr className="border-b border-slate-200 text-slate-600"><th scope="col" className="py-3 font-semibold">Article</th><th scope="col" className="py-3 font-semibold">Catégorie</th><th scope="col" className="py-3 font-semibold">Prix ({currency})</th><th scope="col" className="py-3 font-semibold">Stock</th><th scope="col" className="py-3 font-semibold">Seuil</th><th scope="col" className="py-3 text-right font-semibold">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map(it => {
              const e = edit?.id === it.id;
              const isLow = it.stock <= it.minStock && it.minStock > 0;
              return (
                <tr key={it.id} className={isLow ? 'bg-red-50/40' : ''}>
                  <td className="py-3 font-semibold text-slate-900">{it.name}{isLow && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-800">Stock bas</span>}</td>
                  <td className="py-3 text-slate-700">{it.category}</td>
                  <td className="py-3">{e ? <input aria-label="Prix" className={cell} type="number" min={0} value={edit.price} onChange={x => setEdit({ ...edit!, price: x.target.value })} /> : money(it.price, '')}</td>
                  <td className="py-3">{e ? <input aria-label="Stock" className={cell} type="number" min={0} value={edit.stock} onChange={x => setEdit({ ...edit!, stock: x.target.value })} /> : it.stock}</td>
                  <td className="py-3">{e ? <input aria-label="Seuil minimum" className={cell} type="number" min={0} value={edit.minStock} onChange={x => setEdit({ ...edit!, minStock: x.target.value })} /> : it.minStock}</td>
                  <td className="py-3 text-right">
                    {e ? (
                      <span className="inline-flex gap-1"><Btn size="sm" onClick={save} aria-label="Enregistrer"><Check size={16} aria-hidden /></Btn><Btn size="sm" variant="secondary" onClick={() => setEdit(null)} aria-label="Annuler"><X size={16} aria-hidden /></Btn></span>
                    ) : (
                      <span className="inline-flex gap-1">
                        <Btn size="sm" variant="secondary" onClick={() => setEdit({ id: it.id, price: String(it.price), stock: String(it.stock), minStock: String(it.minStock) })}>Modifier</Btn>
                        <Btn size="sm" variant="ghost" onClick={() => remove(it)} aria-label={`Supprimer ${it.name}`}><Trash2 size={15} aria-hidden /></Btn>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Nouvel article">
        <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label="Nom" required value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} />
          <SelectField label="Catégorie" value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</SelectField>
          <Field label={`Prix (${currency})`} type="number" min={0} required value={newItem.price} onChange={e => setNewItem({ ...newItem, price: e.target.value })} />
          <Field label="Stock initial" type="number" min={0} value={newItem.stock} onChange={e => setNewItem({ ...newItem, stock: e.target.value })} />
          <Field label="Seuil d'alerte" type="number" min={0} value={newItem.minStock} onChange={e => setNewItem({ ...newItem, minStock: e.target.value })} hint="0 = pas de suivi de stock (prestation)" />
          <Btn type="submit" size="lg" className="sm:col-span-2">Ajouter au catalogue</Btn>
        </form>
      </Modal>
    </Panel>
  );
}

// ---------------------------------------------------------------------------

function Staff() {
  const { api, user } = useAuth();
  const { notify } = useToast();
  const [list, setList] = useState<any[] | null>(null);
  const [f, setF] = useState({ role: 'doctor', displayName: '', username: '', pin: '', email: '', password: '' });
  const [revealed, setRevealed] = useState<{ name: string; pin: string } | null>(null);
  const load = () => api('/api/users').then(setList).catch(e => notify(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const u = await api<any>('/api/users', { json: f });
      if (u.pin) setRevealed({ name: u.displayName, pin: u.pin });
      else notify('Administrateur ajouté', 'success');
      setF({ role: f.role, displayName: '', username: '', pin: '', email: '', password: '' });
      load();
    } catch (err: any) { notify(err.message, 'error'); }
  };
  const resetPin = async (u: any) => {
    if (!window.confirm(`Générer un nouveau PIN pour « ${u.displayName} » ? L'ancien cessera de fonctionner.`)) return;
    try { const r = await api<any>(`/api/users/${u.id}/reset-pin`, { method: 'POST', json: {} }); setRevealed({ name: u.displayName, pin: r.pin }); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };
  const del = async (u: any) => {
    if (!window.confirm(`Supprimer le compte « ${u.displayName || u.email} » ?`)) return;
    try { await api(`/api/users/${u.id}`, { method: 'DELETE' }); notify('Compte supprimé', 'success'); load(); }
    catch (e: any) { notify(e.message, 'error'); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <Panel>
        <h2 className="mb-6 flex items-center gap-2 text-lg font-bold"><Shield size={20} className="text-emerald-700" aria-hidden /> Ajouter un compte</h2>
        <form onSubmit={add} className="space-y-4">
          <SelectField label="Rôle" value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>
            {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
          <Field label="Nom affiché" value={f.displayName} onChange={e => setF({ ...f, displayName: e.target.value })} placeholder={f.role === 'admin' ? 'Directeur adjoint' : 'Dr Mensah'} />
          {f.role === 'admin' ? (
            <>
              <Field label="E-mail" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
              <Field label="Mot de passe" type="password" required value={f.password} onChange={e => setF({ ...f, password: e.target.value })} hint="8 caractères minimum" autoComplete="new-password" />
            </>
          ) : (
            <>
              <Field label="Identifiant du poste" required value={f.username} onChange={e => setF({ ...f, username: e.target.value })} placeholder="doctor2" hint="Lettres, chiffres, point ou tiret. Le poste se connecte avec cet identifiant." />
              <Field label="Code PIN (4 chiffres)" inputMode="numeric" maxLength={4} pattern="\d{4}" value={f.pin} onChange={e => setF({ ...f, pin: e.target.value.replace(/\D/g, '') })} hint="Laissez vide pour un PIN aléatoire" />
            </>
          )}
          <Btn type="submit" size="lg" className="w-full">Créer le compte</Btn>
        </form>
        <p className="mt-4 text-sm text-slate-600">Les postes standards (reception, doctor, nurse…) apparaissent comme tuiles à la connexion. Les identifiants supplémentaires partagent l'écran du rôle choisi.</p>
      </Panel>
      <Panel>
        <h2 className="mb-6 text-lg font-bold">Comptes de la clinique {list && <span className="font-normal text-slate-600">({list.length})</span>}</h2>
        {!list ? <Skeleton className="h-64" /> : (
          <ul className="space-y-2">
            {list.map(u => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{u.displayName || u.username || u.email}{u.id === user?.id && <span className="ml-2 text-xs font-normal text-slate-600">(vous)</span>}</p>
                  <p className="text-sm text-slate-600">{ROLE_LABELS[u.role] ?? u.role} · {u.email || u.username}{u.lastLoginAt ? ` · dernière connexion ${dateTime(u.lastLoginAt)}` : ' · jamais connecté'}</p>
                  {u.locked && <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-red-800"><Lock size={12} aria-hidden /> Verrouillé après plusieurs PIN erronés</p>}
                </div>
                <div className="flex gap-1">
                  {u.role !== 'admin' && <Btn size="sm" variant="secondary" onClick={() => resetPin(u)}><KeyRound size={15} aria-hidden /> Nouveau PIN</Btn>}
                  {u.id !== user?.id && <Btn size="sm" variant="ghost" onClick={() => del(u)} aria-label={`Supprimer ${u.displayName || u.email}`}><Trash2 size={15} aria-hidden /></Btn>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Modal open={!!revealed} onClose={() => setRevealed(null)} title="Nouveau code PIN" size="sm">
        <p className="text-slate-700">PIN du poste <strong>{revealed?.name}</strong> :</p>
        <p className="my-6 text-center font-mono text-5xl font-bold tracking-[0.4em] text-slate-900">{revealed?.pin}</p>
        <p className="text-sm text-slate-600">Notez-le maintenant : il ne sera plus affiché.</p>
        <Btn className="mt-6 w-full" onClick={() => setRevealed(null)}>J'ai noté le code</Btn>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ClinicSettings() {
  const { clinic, updateClinic, apiFetch } = useAuth();
  const { notify } = useToast();
  const [f, setF] = useState({ name: clinic?.name ?? '', city: clinic?.city ?? '', country: clinic?.country ?? '', phone: clinic?.phone ?? '', email: clinic?.email ?? '', currency: clinic?.currency ?? 'FCFA', bedCount: String(clinic?.bedCount ?? 20) });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(s => ({ ...s, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await updateClinic({ ...f, bedCount: Number(f.bedCount) } as any); notify('Paramètres enregistrés', 'success'); }
    catch (err: any) { notify(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const exportData = async () => {
    try {
      const r = await apiFetch('/api/export');
      if (!r.ok) throw new Error('Export impossible');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await r.blob()), download: `clinicflow-${clinic?.slug}-${new Date().toISOString().slice(0, 10)}.json` });
      a.click(); URL.revokeObjectURL(a.href);
    } catch (e: any) { notify(e.message, 'error'); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Panel>
        <h2 className="mb-6 flex items-center gap-2 text-lg font-bold"><Settings size={20} className="text-emerald-700" aria-hidden /> Profil de l'établissement</h2>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label="Nom de l'établissement" required value={f.name} onChange={set('name')} />
          <Field label="Ville" value={f.city} onChange={set('city')} />
          <Field label="Pays" value={f.country} onChange={set('country')} />
          <Field label="Téléphone" type="tel" value={f.phone} onChange={set('phone')} hint="Affiché sur les reçus" />
          <Field label="E-mail de contact" type="email" value={f.email} onChange={set('email')} />
          <Field label="Devise" value={f.currency} onChange={set('currency')} hint="FCFA, GNF, CDF, EUR…" />
          <Field label="Nombre de lits" type="number" min={0} max={500} value={f.bedCount} onChange={set('bedCount')} />
          <Btn type="submit" size="lg" className="sm:col-span-2" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Btn>
        </form>
      </Panel>
      <div className="space-y-6">
        <Panel>
          <h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><Building2 size={20} className="text-emerald-700" aria-hidden /> Code de la clinique</h2>
          <p className="text-sm text-slate-600">À saisir une fois sur chaque appareil (poste de travail).</p>
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <span className="font-mono text-2xl font-bold tracking-widest text-emerald-950">{clinic?.code}</span>
            <Btn size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(clinic?.code ?? ''); notify('Code copié', 'success'); }}><Copy size={15} aria-hidden /> Copier</Btn>
          </div>
        </Panel>
        <Panel>
          <h2 className="mb-2 flex items-center gap-2 text-lg font-bold"><Download size={20} className="text-emerald-700" aria-hidden /> Vos données</h2>
          <p className="text-sm text-slate-600">Téléchargez l'intégralité des données de la clinique (patients, historiques, factures, stocks) au format JSON. Conservez ce fichier en lieu sûr : il contient des données médicales.</p>
          <Btn variant="secondary" className="mt-4 w-full" onClick={exportData}><Download size={16} aria-hidden /> Exporter toutes les données</Btn>
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const ACTION_LABELS: Record<string, string> = {
  LOGIN: 'Connexion', CLINIC_CREATED: 'Clinique créée', CLINIC_UPDATED: 'Paramètres modifiés', USER_CREATED: 'Compte créé', USER_DELETED: 'Compte supprimé',
  PIN_RESET: 'PIN réinitialisé', PATIENT_CREATED: 'Patient enregistré', APPOINTMENT_CREATED: 'Rendez-vous créé', PATIENT_ANONYMIZED: 'Dossier anonymisé', PATIENT_MOVED: 'Patient orienté', TREATMENT_CREATED: 'Acte enregistré',
  INVOICE_CREATED: 'Facture émise', INVOICE_PAID: 'Facture encaissée', INVOICE_CANCELLED: 'Facture annulée', PHARMACY_DISPENSE: 'Délivrance pharmacie',
  CATALOG_CREATED: 'Article ajouté', CATALOG_UPDATED: 'Article modifié', SHARE_CREATED: 'Code de transfert créé', SHARE_REVOKED: 'Code révoqué',
  SHARE_IMPORTED: 'Dossier importé', SHARE_USED: 'Dossier transféré', DATA_EXPORTED: 'Export des données',
};

function AuditLog() {
  const { api } = useAuth();
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api('/api/audit').then(setRows).catch(() => setRows([])); }, []);
  if (!rows) return <Skeleton className="h-96" />;
  return (
    <Panel>
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><History size={20} className="text-emerald-700" aria-hidden /> Journal d'audit</h2>
      <p className="mb-6 text-sm text-slate-600">Les 200 dernières actions enregistrées dans la clinique.</p>
      {rows.length === 0 ? <EmptyState icon={<History size={32} />} title="Aucune action enregistrée" /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-slate-600"><th scope="col" className="py-2 font-semibold">Date</th><th scope="col" className="py-2 font-semibold">Utilisateur</th><th scope="col" className="py-2 font-semibold">Action</th><th scope="col" className="py-2 font-semibold">Détail</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(r => (
                <tr key={r.id}><td className="whitespace-nowrap py-2 text-slate-700">{dateTime(r.createdAt)}</td><td className="py-2">{r.userName ?? '-'}</td><td className="py-2 font-semibold">{ACTION_LABELS[r.action] ?? r.action}</td><td className="max-w-sm truncate py-2 text-slate-700" title={r.details}>{r.details}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------

function Platform() {
  const { api } = useAuth();
  const [rows, setRows] = useState<any[] | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  useEffect(() => { api('/api/platform/clinics').then(setRows).catch(() => setRows([])); }, []);
  if (!rows) return <Skeleton className="h-96" />;
  const real = rows.filter(r => !r.isDemo);
  const shown = showDemo ? rows : real;
  return (
    <Panel>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Cliniques inscrites sur la plateforme</h2>
          <p className="text-sm text-slate-600">{real.length} clinique(s) réelle(s) · {rows.length - real.length} démo(s) active(s)</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={showDemo} onChange={e => setShowDemo(e.target.checked)} className="size-4 accent-emerald-700" /> Afficher les démos</label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead><tr className="border-b border-slate-200 text-slate-600"><th scope="col" className="py-2 font-semibold">Clinique</th><th scope="col" className="py-2 font-semibold">Ville</th><th scope="col" className="py-2 font-semibold">Contact</th><th scope="col" className="py-2 text-right font-semibold">Patients</th><th scope="col" className="py-2 text-right font-semibold">Comptes</th><th scope="col" className="py-2 pl-4 font-semibold">Inscrite le</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map(c => (
              <tr key={c.id}><td className="py-2 font-semibold">{c.name}{c.isDemo && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">démo</span>}</td><td className="py-2">{[c.city, c.country].filter(Boolean).join(', ')}</td><td className="py-2">{c.email || c.phone || '-'}</td><td className="py-2 text-right tabular-nums">{c.counts.patients}</td><td className="py-2 text-right tabular-nums">{c.counts.users}</td><td className="py-2 pl-4">{dateTime(c.createdAt)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
