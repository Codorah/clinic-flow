import React, { useEffect, useState } from 'react';
import { useAuth, type UserRole } from '../store/AuthContext';
import {
  LogOut, Search, Plus, Activity, Stethoscope, FlaskConical, Pill, Wallet, Scan, LayoutDashboard, BedDouble,
  Calculator, History, Scissors, Menu, X, Sparkles,
} from 'lucide-react';
import { Logo } from './Logo';
import { Link } from '../lib/router';
import { useInstall } from '../lib/install';
import { SyncStatus, useSync } from '../lib/sync';
import { Download } from 'lucide-react';
import { WifiOff } from 'lucide-react';

export const WORKSTATION_LABELS: Record<string, string> = {
  admin: 'Administration', records: 'Archives patients', reception: 'Réception', nurse: 'Infirmerie', doctor: 'Consultation',
  lab: 'Laboratoire', radiology: 'Radiologie', surgery: 'Bloc opératoire', pharmacy: 'Pharmacie', accounting: 'Comptabilité',
  cashier: 'Caisse', hospitalization: 'Hospitalisation',
};

const MENU: { id: UserRole; icon: React.ElementType }[] = [
  { id: 'admin', icon: LayoutDashboard },
  { id: 'records', icon: History },
  { id: 'reception', icon: Plus },
  { id: 'nurse', icon: Activity },
  { id: 'doctor', icon: Stethoscope },
  { id: 'lab', icon: FlaskConical },
  { id: 'radiology', icon: Scan },
  { id: 'surgery', icon: Scissors },
  { id: 'pharmacy', icon: Pill },
  { id: 'hospitalization', icon: BedDouble },
  { id: 'cashier', icon: Wallet },
  { id: 'accounting', icon: Calculator },
];

/** Postes ayant accès aux archives patients (en plus de leur propre poste). */
const RECORDS_ROLES: UserRole[] = ['admin', 'doctor', 'reception'];

export const ClinicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, activeWorkstation, user, clinic, logout, setWorkstation, openRecordsWithQuery } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const install = useInstall();
  const sync = useSync();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const visible = MENU.filter(m => role === 'admin' || m.id === role || (m.id === 'records' && RECORDS_ROLES.includes(role!)));
  const canSearch = RECORDS_ROLES.includes(role!);

  useEffect(() => { setDrawer(false); }, [activeWorkstation]);
  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  const nav = (
    <nav aria-label="Postes de travail" className="flex-1 overflow-y-auto px-3 py-4">
      <ul className="space-y-1">
        {visible.map(({ id, icon: Icon }) => {
          const on = activeWorkstation === id;
          return (
            <li key={id}>
              <button
                onClick={() => setWorkstation(id)}
                aria-current={on ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${on ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'}`}
              >
                <Icon size={19} className={on ? 'text-white' : 'text-slate-500'} aria-hidden />
                {WORKSTATION_LABELS[id]}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const account = (
    <div className="border-t border-slate-200 p-4">
      <div className="mb-3 flex items-center gap-3 px-1">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800" aria-hidden>
          {(user?.displayName || user?.email || '?')[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{user?.displayName || 'Utilisateur'}</p>
          <p className="truncate text-xs text-slate-600">{WORKSTATION_LABELS[role || ''] ?? role}</p>
        </div>
      </div>
      <button onClick={() => { if (sync.pending > 0 && !window.confirm(`${sync.pending} action(s) n'ont pas encore été envoyées au serveur.

Elles resteront sur cet appareil et partiront à votre prochaine connexion à cette clinique.

Se déconnecter quand même ?`)) return; logout(); }} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700">
        <LogOut size={18} aria-hidden /> Déconnexion
      </button>
    </div>
  );

  const brand = (
    <div className="px-5 pb-2 pt-5">
      <Logo size={34} withText />
      <p className="mt-3 truncate text-sm font-semibold text-slate-800" title={clinic?.name}>{clinic?.name}</p>
      <p className="font-mono text-xs text-slate-500">{clinic?.code}</p>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-slate-50 font-sans text-slate-900">
      <a href="#poste" className="skip-link">Aller au contenu du poste</a>

      {/* Barre latérale (écrans larges) */}
      <aside className="sticky top-0 hidden h-[100dvh] w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        {brand}{nav}{account}
      </aside>

      {/* Tiroir (mobile / tablette) */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu des postes">
          <div className="absolute inset-0 bg-slate-950/40" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-white shadow-2xl">
            <button onClick={() => setDrawer(false)} className="absolute right-3 top-4 rounded-xl p-2 text-slate-600 hover:bg-slate-100" aria-label="Fermer le menu"><X size={20} aria-hidden /></button>
            {brand}{nav}{account}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!online && (
          <div role="alert" className="flex items-center justify-center gap-2 bg-red-700 px-4 py-2 text-center text-sm font-semibold text-white">
            <WifiOff size={16} aria-hidden /> Pas d'Internet. Continuez à travailler : vos actions sont gardées sur cet appareil et envoyées dès le retour de la connexion.
          </div>
        )}
        {clinic?.isDemo && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
            <span className="inline-flex items-center gap-1.5 font-semibold"><Sparkles size={15} aria-hidden /> Clinique de démonstration</span>
            <span>Données fictives, supprimées sous 7 jours.</span>
            <Link to="/inscription" onClick={() => logout()} className="font-semibold underline underline-offset-4">Créer ma vraie clinique</Link>
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button onClick={() => setDrawer(true)} className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 lg:hidden" aria-label="Ouvrir le menu des postes" aria-expanded={drawer}>
            <Menu size={22} aria-hidden />
          </button>
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">{WORKSTATION_LABELS[activeWorkstation || ''] ?? 'Session active'}</h1>
          <span className="ml-auto"><SyncStatus /></span>
          {!install.installed && (
            <button onClick={install.openInstall} className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100" aria-label="Installer l'application">
              <Download size={16} aria-hidden /> <span className="hidden sm:inline">Installer</span>
            </button>
          )}
          {canSearch && (
            <form
              role="search"
              className="relative hidden w-64 sm:block"
              onSubmit={e => { e.preventDefault(); if (q.trim()) { openRecordsWithQuery(q.trim()); setQ(''); } }}
            >
              <label htmlFor="global-search" className="sr-only">Rechercher un patient</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} aria-hidden />
              <input id="global-search" value={q} onChange={e => setQ(e.target.value)} type="search" placeholder="Patient, téléphone, n° dossier…" className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-500 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-600/15" />
            </form>
          )}
        </header>
        <main id="poste" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
};
