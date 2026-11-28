import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Download, Printer, Copy, ShieldCheck, Check, Building2, UserRound, KeyRound, ClipboardCheck } from 'lucide-react';
import { Link, navigate, useDocumentTitle } from '../lib/router';
import { useAuth, type Clinic, type WorkstationPin } from '../store/AuthContext';
import { Logo } from '../components/Logo';
import { Field, PasswordField, passwordValid, Btn } from '../components/ui/field';
import { printArea } from '../lib/print';
import { Photo } from '../components/Photo';
import { useInstall } from '../lib/install';
import { useToast } from '../lib/toast';

const STEPS = [
  { id: 'clinic', title: "Votre établissement", sub: "Comment s'appelle votre clinique ?", icon: Building2 },
  { id: 'admin', title: 'Le responsable', sub: 'Qui administrera ClinicFlow ?', icon: UserRound },
  { id: 'password', title: 'Votre mot de passe', sub: 'Il protège toutes les données de la clinique.', icon: KeyRound },
  { id: 'confirm', title: 'Dernière vérification', sub: 'Tout est correct ?', icon: ClipboardCheck },
];

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export default function SignupPage() {
  useDocumentTitle('Créer ma clinique | ClinicFlow');
  const { register } = useAuth();
  const { notify } = useToast();
  const install = useInstall();
  // Sur téléphone, un écran d'accueil « Commencer » précède les étapes (comme une application)
  const [intro, setIntro] = useState(() => window.matchMedia('(max-width: 1023px)').matches);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState({ clinicName: '', city: '', country: '', phone: '', adminName: '', email: '', password: '' });
  const [confirm, setConfirm] = useState('');
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ clinic: Clinic; pins: WorkstationPin[] } | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step, intro]);
  // Dès que la clinique est créée, on propose d'installer l'application (une seule fois par appareil)
  useEffect(() => { if (result) { const t = setTimeout(install.offerOnce, 900); return () => clearTimeout(t); } }, [result]);

  const valid = [
    form.clinicName.trim().length >= 3,
    form.adminName.trim().length >= 2 && emailOk(form.email),
    passwordValid(form.password) && form.password === confirm,
    accept,
  ];

  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(n); setError(''); };

  const submit = async () => {
    setError('');
    setBusy(true);
    try { setResult(await register(form)); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };

  // ------------------------------------------------------------ Fiche finale
  if (result) {
    return (
      <div className="min-h-[100dvh] bg-[#f7faf8] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="no-print mb-6"><Logo size={34} withText /></div>
          <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="print-area rounded-3xl bg-white p-5 shadow-xl shadow-emerald-900/5 ring-1 ring-slate-200 sm:p-10" aria-labelledby="ok-title">
            <div className="flex items-center gap-3 text-emerald-800">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-100" aria-hidden><Check size={24} /></span>
              <h1 id="ok-title" className="text-2xl font-bold text-slate-900 sm:text-3xl">{result.clinic.name} est prête</h1>
            </div>
            <p className="mt-4 text-slate-700">Gardez cette fiche en lieu sûr. Les codes PIN ne seront plus affichés ; l'administrateur peut les réinitialiser depuis l'onglet Personnel.</p>
            <div className="mt-6 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 sm:p-5">
              <p className="text-sm font-semibold text-emerald-900">Code de la clinique (à saisir une fois sur chaque appareil)</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-mono text-2xl font-bold tracking-widest text-emerald-950 sm:text-3xl">{result.clinic.code}</span>
                <button className="no-print inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100" onClick={() => { navigator.clipboard?.writeText(result.clinic.code); notify('Code copié', 'success'); }}>
                  <Copy size={15} aria-hidden /> Copier
                </button>
              </div>
            </div>
            <h2 className="mt-8 font-semibold text-slate-900">Codes PIN des postes</h2>
            <table className="mt-3 w-full text-left text-sm">
              <caption className="sr-only">Codes PIN par poste de travail</caption>
              <thead><tr className="text-slate-600"><th scope="col" className="py-2 font-semibold">Poste</th><th scope="col" className="py-2 font-semibold">PIN</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {result.pins.map(p => <tr key={p.role}><td className="py-3 text-slate-800">{p.label}</td><td className="py-3 font-mono text-base font-bold tracking-[0.3em] text-slate-900">{p.pin}</td></tr>)}
              </tbody>
            </table>
            <p className="mt-6 flex items-start gap-2 text-sm text-slate-600"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Connexion administrateur : {form.email}</p>
            <div className="no-print mt-8 flex flex-col gap-3 sm:flex-row">
              <Btn variant="secondary" size="lg" onClick={printArea}><Printer size={18} aria-hidden /> Imprimer la fiche</Btn>
              {!install.installed && <Btn variant="secondary" size="lg" onClick={install.openInstall}><Download size={18} aria-hidden /> Installer l'application</Btn>}
              <Btn size="lg" className="flex-1" onClick={() => navigate('/app')}>Ouvrir mon tableau de bord <ArrowRight size={18} aria-hidden /></Btn>
            </div>
          </motion.section>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------ Écran « Commencer » (mobile)
  if (intro) {
    return (
      <div className="flex min-h-[100dvh] flex-col bg-emerald-900 px-6 pb-8 pt-6 text-white">
        <div className="flex items-center justify-between"><Logo size={36} withText light /><Link to="/" className="text-sm font-semibold text-emerald-100">Fermer</Link></div>
        <div className="my-auto py-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <div className="overflow-hidden rounded-3xl ring-1 ring-white/20"><Photo name="02-reception" width={2048} height={1365} priority sizes="100vw" alt="Une réceptionniste accueille un patient avec une tablette" className="aspect-[16/10] w-full object-cover" /></div>
            <h1 className="mt-6 text-3xl font-bold leading-tight tracking-tight">Créez l'espace de votre clinique.</h1>
            <p className="mt-4 text-lg text-emerald-100">Quatre petites étapes, deux minutes. Vos dix postes sont prêts à la fin.</p>
            <ul className="mt-8 space-y-3 text-emerald-50">
              {['Gratuit pendant la phase de test', 'Données isolées des autres cliniques', 'Codes PIN générés pour chaque poste'].map(t => (
                <li key={t} className="flex items-start gap-3"><Check size={20} className="mt-0.5 shrink-0 text-emerald-300" aria-hidden />{t}</li>
              ))}
            </ul>
          </motion.div>
        </div>
        <Btn size="lg" className="h-14 w-full bg-white text-emerald-950 hover:bg-emerald-50" onClick={() => setIntro(false)}>Commencer <ArrowRight size={18} aria-hidden /></Btn>
        <p className="mt-4 text-center text-sm text-emerald-100">Déjà inscrit ? <Link to="/app" className="font-semibold underline underline-offset-4">Se connecter</Link></p>
      </div>
    );
  }

  // ------------------------------------------------------------ Assistant
  const S = STEPS[step];
  const last = step === STEPS.length - 1;
  const onNext = (e: React.FormEvent) => { e.preventDefault(); if (!valid[step]) return; last ? submit() : go(step + 1); };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f7faf8] lg:grid lg:grid-cols-[minmax(320px,0.7fr)_1.3fr]">
      <aside className="hidden bg-emerald-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-100 hover:text-white"><ArrowLeft size={16} aria-hidden /> Retour au site</Link>
          <div className="mt-8"><Logo size={40} withText light /></div>
          <h1 className="mt-10 max-w-[16ch] text-4xl font-bold tracking-tight">Créez l'espace de votre clinique.</h1>
          <p className="mt-4 max-w-[36ch] text-emerald-100">Gratuit pendant la phase de test. Dix postes et un catalogue de prix prêts à l'emploi.</p>
        </div>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${i === step ? 'bg-white/10 text-white' : i < step ? 'text-emerald-200' : 'text-emerald-300/70'}`}>
              <span className={`grid size-7 place-items-center rounded-full text-xs ${i < step ? 'bg-emerald-400 text-emerald-950' : 'ring-1 ring-current'}`} aria-hidden>{i < step ? '✓' : i + 1}</span>{s.title}
            </li>
          ))}
        </ol>
      </aside>

      <div className="flex flex-1 flex-col">
        {/* Barre de progression (mobile) */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-[#f7faf8]/95 px-4 pb-3 pt-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between">
            <button onClick={() => (step === 0 ? setIntro(true) : go(step - 1))} className="grid size-11 place-items-center rounded-xl text-slate-800 hover:bg-slate-200/60" aria-label="Étape précédente"><ArrowLeft size={22} aria-hidden /></button>
            <p className="text-sm font-semibold text-slate-700">Étape {step + 1} sur {STEPS.length}</p>
            <span className="size-11" aria-hidden />
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Progression de l'inscription">
            <motion.div className="h-full rounded-full bg-emerald-700" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
          </div>
        </header>

        <form onSubmit={onNext} className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-4 pt-6 sm:px-8 lg:justify-center lg:py-12" noValidate>
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div key={S.id} custom={dir}
              initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }} className="flex-1 lg:flex-none">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800" aria-hidden><S.icon size={24} /></span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{S.title}</h2>
              <p className="mt-1 text-slate-700">{S.sub}</p>

              <div className="mt-8 space-y-5">
                {step === 0 && (<>
                  <Field label="Nom de la clinique" required value={form.clinicName} onChange={set('clinicName')} placeholder="Clinique de la Grâce" autoComplete="organization" autoFocus />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Ville" value={form.city} onChange={set('city')} placeholder="Lomé" autoComplete="address-level2" />
                    <Field label="Pays" value={form.country} onChange={set('country')} placeholder="Togo" autoComplete="country-name" />
                  </div>
                  <Field label="Téléphone" type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} placeholder="+228 90 00 00 00" autoComplete="tel" hint="Affiché sur les reçus (facultatif)" />
                </>)}
                {step === 1 && (<>
                  <Field label="Nom complet" required value={form.adminName} onChange={set('adminName')} placeholder="Dr Kossi Amegah" autoComplete="name" autoFocus />
                  <Field label="E-mail" type="email" inputMode="email" required value={form.email} onChange={set('email')} placeholder="direction@maclinique.com" autoComplete="email"
                    error={form.email && !emailOk(form.email) ? 'Adresse e-mail incomplète' : undefined} hint="Sert à vous connecter et à récupérer votre mot de passe" />
                </>)}
                {step === 2 && (<>
                  <PasswordField label="Mot de passe" value={form.password} onChange={v => setForm(f => ({ ...f, password: v }))} showRules />
                  <PasswordField label="Confirmer le mot de passe" value={confirm} onChange={setConfirm}
                    error={confirm && confirm !== form.password ? 'Les deux mots de passe ne correspondent pas' : undefined} />
                </>)}
                {step === 3 && (<>
                  <dl className="divide-y divide-slate-200 rounded-2xl bg-white ring-1 ring-slate-200">
                    {[['Clinique', form.clinicName], ['Lieu', [form.city, form.country].filter(Boolean).join(', ') || '-'], ['Responsable', form.adminName], ['E-mail', form.email]].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm"><dt className="text-slate-600">{k}</dt><dd className="text-right font-semibold text-slate-900">{v}</dd></div>
                    ))}
                  </dl>
                  <label className="flex items-start gap-3 text-sm text-slate-800">
                    <input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-emerald-700" />
                    <span>Je suis habilité(e) à inscrire cet établissement et j'accepte les <Link to="/cgu" className="font-semibold text-emerald-800 underline underline-offset-4">conditions d'utilisation</Link> et la <Link to="/confidentialite" className="font-semibold text-emerald-800 underline underline-offset-4">politique de confidentialité</Link>.</span>
                  </label>
                </>)}
                {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ring-1 ring-red-200">{error}</p>}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Barre d'action fixée en bas sur téléphone */}
          <div className="sticky bottom-0 -mx-4 mt-6 flex gap-3 border-t border-slate-200 bg-[#f7faf8]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0">
            {step > 0 && <Btn type="button" variant="secondary" size="lg" className="hidden lg:inline-flex" onClick={() => go(step - 1)}><ArrowLeft size={18} aria-hidden /> Retour</Btn>}
            <Btn type="submit" size="lg" className="h-14 flex-1" disabled={!valid[step] || busy}>
              {busy ? 'Création en cours…' : last ? <>Créer ma clinique <Check size={18} aria-hidden /></> : <>Continuer <ArrowRight size={18} aria-hidden /></>}
            </Btn>
          </div>
          <p className="mt-4 hidden text-center text-sm text-slate-600 lg:block">Déjà inscrit ? <Link to="/app" className="font-semibold text-emerald-800 underline underline-offset-4">Se connecter</Link></p>
        </form>
      </div>
    </div>
  );
}
