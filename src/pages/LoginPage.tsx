import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users, Stethoscope, HeartPulse, FlaskConical, Scan, Scissors, Pill, Calculator, Wallet, BedDouble,
  ChevronLeft, ArrowRight, LayoutDashboard, Delete, Building2, RefreshCw,
} from 'lucide-react';
import { useAuth, type UserRole } from '../store/AuthContext';
import { Link, useDocumentTitle } from '../lib/router';
import { Logo } from '../components/Logo';
import { Field, PasswordField, Btn } from '../components/ui/field';

const WORKSTATIONS: { id: UserRole; label: string; icon: React.ElementType; color: string }[] = [
  { id: 'reception', label: 'Réception', icon: Users, color: 'bg-sky-600' },
  { id: 'nurse', label: 'Infirmerie', icon: HeartPulse, color: 'bg-rose-600' },
  { id: 'doctor', label: 'Consultation', icon: Stethoscope, color: 'bg-emerald-700' },
  { id: 'lab', label: 'Laboratoire', icon: FlaskConical, color: 'bg-amber-600' },
  { id: 'radiology', label: 'Radiologie', icon: Scan, color: 'bg-violet-600' },
  { id: 'surgery', label: 'Bloc opératoire', icon: Scissors, color: 'bg-red-600' },
  { id: 'pharmacy', label: 'Pharmacie', icon: Pill, color: 'bg-fuchsia-700' },
  { id: 'hospitalization', label: 'Hospitalisation', icon: BedDouble, color: 'bg-indigo-600' },
  { id: 'cashier', label: 'Caisse', icon: Wallet, color: 'bg-cyan-700' },
  { id: 'accounting', label: 'Comptabilité', icon: Calculator, color: 'bg-slate-700' },
];

type Step = 'code' | 'tiles' | 'pin' | 'admin';

export default function LoginPage() {
  useDocumentTitle('Connexion | ClinicFlow');
  const { loginWithPin, loginWithEmail, savedClinicCode, setSavedClinicCode } = useAuth();
  const [clinicInfo, setClinicInfo] = useState<{ name: string; code: string; city?: string; isDemo?: boolean } | null>(null);
  const [step, setStep] = useState<Step>(new URLSearchParams(window.location.search).get('reset') === 'ok' ? 'admin' : savedClinicCode ? 'tiles' : 'code');
  const [codeInput, setCodeInput] = useState('');
  const [role, setRole] = useState<UserRole | null>(null);
  const [pin, setPin] = useState('');
  const [customUser, setCustomUser] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const resetOk = new URLSearchParams(window.location.search).get('reset') === 'ok';

  // Résout le code mémorisé sur ce poste pour afficher le nom de la clinique
  useEffect(() => {
    if (!savedClinicCode) return;
    fetch(`/api/public/clinic/${encodeURIComponent(savedClinicCode)}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(setClinicInfo)
      .catch(() => { setSavedClinicCode(null); setStep('code'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedClinicCode]);

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = codeInput.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/public/clinic/${encodeURIComponent(code)}`);
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Code clinique inconnu');
      const info = await r.json();
      setClinicInfo(info);
      setSavedClinicCode(info.code);
      setStep('tiles');
    } catch (err: any) {
      setError(err.message === 'Failed to fetch' ? 'Connexion impossible. Vérifiez votre accès Internet.' : err.message);
    } finally { setBusy(false); }
  };

  const doPinLogin = async (value: string) => {
    if (!role || !savedClinicCode || value.length < 4) return;
    setBusy(true); setError('');
    try { await loginWithPin(savedClinicCode, customUser.trim().toLowerCase() || role, value); }
    catch (err: any) { setError(err.message); setPin(''); }
    finally { setBusy(false); }
  };

  const addDigit = (d: string) => {
    if (busy || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) setTimeout(() => doPinLogin(next), 120); // validation automatique au 4e chiffre
  };

  // Clavier physique sur l'écran PIN
  useEffect(() => {
    if (step !== 'pin') return;
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (/^\d$/.test(e.key)) addDigit(e.key);
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1));
      else if (e.key === 'Enter') doPinLogin(pin);
      else if (e.key === 'Escape') { setStep('tiles'); setPin(''); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, pin, busy, role]);

  const adminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await loginWithEmail(email, password); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };

  const ws = WORKSTATIONS.find(w => w.id === role);
  const back = (to: Step) => () => { setStep(to); setError(''); setPin(''); };

  return (
    <div className="min-h-[100dvh] bg-[#f7faf8] lg:grid lg:grid-cols-[minmax(320px,0.8fr)_1.2fr]">
      <a href="#login-main" className="skip-link">Aller au formulaire</a>
      {/* Panneau marque : réduit à un bandeau sur mobile */}
      <aside className="relative overflow-hidden bg-emerald-900 px-6 py-6 text-white lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-12">
        <div className="pointer-events-none absolute -right-24 top-1/3 size-96 rounded-full bg-emerald-600/30 blur-3xl" aria-hidden />
        <div className="relative flex items-center justify-between">
          <Link to="/" aria-label="ClinicFlow, retour au site"><Logo size={36} withText light /></Link>
          <Link to="/" className="text-sm font-semibold text-emerald-100 hover:text-white lg:hidden">Le site</Link>
        </div>
        <div className="relative mt-6 lg:mt-0">
          <p className="text-sm font-semibold text-emerald-200">{clinicInfo ? 'Établissement' : 'Bienvenue'}</p>
          <p className="mt-1 text-2xl font-bold leading-tight lg:text-4xl">{clinicInfo?.name ?? 'Connexion à votre clinique'}</p>
          {clinicInfo?.city && <p className="mt-1 text-emerald-100">{clinicInfo.city}</p>}
          {clinicInfo?.isDemo && <p className="mt-3 inline-block rounded-lg bg-amber-300 px-2.5 py-1 text-sm font-semibold text-amber-950">Clinique de démonstration : PIN 1111, 2222, 3333…</p>}
        </div>
        <p className="relative hidden text-sm text-emerald-100/80 lg:block">Accès réservé au personnel autorisé. Toutes les connexions sont enregistrées.</p>
      </aside>

      <main id="login-main" className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-xl">
          <AnimatePresence mode="wait">
            {step === 'code' && (
              <motion.section key="code" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} aria-labelledby="t-code">
                <h1 id="t-code" className="text-3xl font-bold tracking-tight">Quel est le code de votre clinique ?</h1>
                <p className="mt-2 text-slate-700">Il figure sur la fiche remise à l'inscription (ex. GRACE-7K2Q). Il sera mémorisé sur cet appareil.</p>
                <form onSubmit={submitCode} className="mt-8 space-y-4">
                  <Field label="Code clinique" value={codeInput} onChange={e => setCodeInput(e.target.value.toUpperCase())} placeholder="GRACE-7K2Q" autoCapitalize="characters" autoComplete="off" spellCheck={false} required error={error || undefined} className="[&_input]:font-mono [&_input]:text-lg [&_input]:tracking-widest" />
                  <Btn type="submit" size="lg" className="w-full" disabled={busy || !codeInput.trim()}>{busy ? 'Vérification…' : <>Continuer <ArrowRight size={18} aria-hidden /></>}</Btn>
                </form>
                <div className="mt-10 grid gap-3 border-t border-slate-200 pt-8 sm:grid-cols-2">
                  <Btn variant="dark" size="lg" onClick={back('admin')}><LayoutDashboard size={18} aria-hidden /> Connexion administrateur</Btn>
                  <Link to="/inscription" className="inline-flex h-14 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 font-semibold text-slate-800 hover:bg-slate-50">Créer ma clinique</Link>
                </div>
                <p className="mt-6 text-center text-sm text-slate-600">Juste curieux ? <Link to="/demo" className="font-semibold text-emerald-800 underline underline-offset-4">Essayer la démo</Link></p>
              </motion.section>
            )}

            {step === 'tiles' && (
              <motion.section key="tiles" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} aria-labelledby="t-tiles">
                <h1 id="t-tiles" className="text-3xl font-bold tracking-tight">Choisissez votre poste</h1>
                <p className="mt-2 text-slate-700">Puis saisissez le code PIN du poste.</p>
                <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {WORKSTATIONS.map(w => {
                    const Icon = w.icon;
                    return (
                      <li key={w.id}>
                        <button onClick={() => { setRole(w.id); setPin(''); setCustomUser(''); setError(''); setStep('pin'); }} className="group flex w-full flex-col items-center gap-3 rounded-2xl bg-white px-3 py-5 ring-1 ring-slate-200 transition-all hover:-translate-y-0.5 hover:shadow-md hover:ring-emerald-300 active:scale-[0.98]">
                          <span className={`grid size-12 place-items-center rounded-xl ${w.color} text-white`} aria-hidden><Icon size={22} /></span>
                          <span className="text-sm font-semibold text-slate-800">{w.label}</span>
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <button onClick={back('admin')} className="flex w-full flex-col items-center gap-3 rounded-2xl bg-slate-900 px-3 py-5 text-white transition-all hover:-translate-y-0.5 hover:bg-slate-800 active:scale-[0.98]">
                      <span className="grid size-12 place-items-center rounded-xl bg-white/10" aria-hidden><LayoutDashboard size={22} className="text-emerald-300" /></span>
                      <span className="text-sm font-semibold">Administration</span>
                    </button>
                  </li>
                </ul>
                <button onClick={() => { setSavedClinicCode(null); setClinicInfo(null); setStep('code'); }} className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-emerald-800">
                  <RefreshCw size={15} aria-hidden /> Changer de clinique {clinicInfo && <span className="font-mono text-slate-500">({clinicInfo.code})</span>}
                </button>
              </motion.section>
            )}

            {step === 'pin' && ws && (
              <motion.section key="pin" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} aria-labelledby="t-pin" className="mx-auto max-w-sm">
                <button onClick={back('tiles')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800"><ChevronLeft size={18} aria-hidden /> Autres postes</button>
                <div className="mt-6 text-center">
                  <span className={`mx-auto grid size-16 place-items-center rounded-2xl ${ws.color} text-white`} aria-hidden><ws.icon size={28} /></span>
                  <h1 id="t-pin" className="mt-4 text-2xl font-bold">{ws.label}</h1>
                  <p className="text-slate-700">Saisissez votre code PIN</p>
                </div>
                <div className="mt-6 flex justify-center gap-3" aria-live="polite" aria-label={`${pin.length} chiffre(s) saisi(s)`}>
                  {[0, 1, 2, 3].map(i => (
                    <span key={i} className={`grid size-12 place-items-center rounded-xl border-2 text-2xl ${pin.length > i ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-300 bg-white'}`} aria-hidden>{pin[i] ? '•' : ''}</span>
                  ))}
                </div>
                {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-2.5 text-center text-sm font-semibold text-red-800">{error}</p>}
                <div className="mt-6 grid grid-cols-3 gap-3" role="group" aria-label="Pavé numérique">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
                    <button key={d} onClick={() => addDigit(d)} disabled={busy} className="h-16 rounded-2xl bg-white text-2xl font-semibold text-slate-900 ring-1 ring-slate-200 transition-all hover:bg-emerald-50 active:scale-95 active:bg-emerald-100">{d}</button>
                  ))}
                  <span aria-hidden />
                  <button onClick={() => addDigit('0')} disabled={busy} className="h-16 rounded-2xl bg-white text-2xl font-semibold text-slate-900 ring-1 ring-slate-200 transition-all hover:bg-emerald-50 active:scale-95">0</button>
                  <button onClick={() => setPin(p => p.slice(0, -1))} className="grid h-16 place-items-center rounded-2xl text-slate-700 hover:bg-slate-100" aria-label="Effacer le dernier chiffre"><Delete size={24} aria-hidden /></button>
                </div>
                <Btn size="lg" className="mt-6 w-full" disabled={busy || pin.length < 4} onClick={() => doPinLogin(pin)}>{busy ? 'Vérification…' : 'Ouvrir le poste'}</Btn>
                <p className="mt-3 text-center text-sm text-slate-600">Vous pouvez aussi taper le code au clavier.</p>
                <details className="mt-4 rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
                  <summary className="cursor-pointer font-semibold text-slate-700">J'ai un identifiant personnel</summary>
                  <div className="mt-3"><Field label="Identifiant" value={customUser} onChange={e => setCustomUser(e.target.value)} placeholder={role ?? ''} autoComplete="username" hint="Fourni par l'administrateur (ex. doctor2). Laissez vide pour le poste standard." /></div>
                </details>
              </motion.section>
            )}

            {step === 'admin' && (
              <motion.section key="admin" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} aria-labelledby="t-admin">
                <button onClick={back(savedClinicCode ? 'tiles' : 'code')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800"><ChevronLeft size={18} aria-hidden /> Retour</button>
                <h1 id="t-admin" className="mt-6 text-3xl font-bold tracking-tight">Administration</h1>
                {resetOk && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200">Mot de passe modifié. Vous pouvez vous connecter.</p>}
                <p className="mt-2 text-slate-700">Connexion du responsable de la clinique.</p>
                <form onSubmit={adminLogin} className="mt-8 space-y-5">
                  <Field label="E-mail" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
                  <PasswordField label="Mot de passe" value={password} onChange={setPassword} autoComplete="current-password" />
                  <Link to="/mot-de-passe-oublie" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline underline-offset-4">Mot de passe oublié ?</Link>
                  {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ring-1 ring-red-200">{error}</p>}
                  <Btn type="submit" variant="dark" size="lg" className="w-full" disabled={busy}>{busy ? 'Vérification…' : <>Se connecter <ArrowRight size={18} aria-hidden /></>}</Btn>
                </form>
                <p className="mt-6 flex items-center gap-2 text-sm text-slate-600"><Building2 size={16} aria-hidden /> Pas encore de compte ? <Link to="/inscription" className="font-semibold text-emerald-800 underline underline-offset-4">Créer ma clinique</Link></p>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
