import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Printer, Copy, ShieldCheck, Check } from 'lucide-react';
import { Link, navigate, useDocumentTitle } from '../lib/router';
import { useAuth, type Clinic, type WorkstationPin } from '../store/AuthContext';
import { Logo } from '../components/Logo';
import { Field, Btn } from '../components/ui/field';
import { printArea } from '../lib/print';
import { useToast } from '../lib/toast';

export default function SignupPage() {
  useDocumentTitle('Créer ma clinique | ClinicFlow');
  const { register } = useAuth();
  const { notify } = useToast();
  const [form, setForm] = useState({ clinicName: '', city: '', country: '', phone: '', adminName: '', email: '', password: '', confirm: '' });
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ clinic: Clinic; pins: WorkstationPin[] } | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (form.password !== form.confirm) return setError('Les deux mots de passe ne correspondent pas.');
    if (!accept) return setError('Veuillez confirmer que vous êtes habilité(e) à inscrire cet établissement.');
    setBusy(true);
    try {
      const { confirm, ...payload } = form;
      setResult(await register(payload));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="min-h-[100dvh] bg-[#f7faf8] px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="no-print mb-8 flex items-center justify-between"><Logo size={34} withText /></div>
          <section className="print-area rounded-[2rem] bg-white p-6 shadow-xl shadow-emerald-900/5 ring-1 ring-slate-200 sm:p-10" aria-labelledby="ok-title">
            <div className="flex items-center gap-3 text-emerald-800">
              <span className="grid size-10 place-items-center rounded-full bg-emerald-100" aria-hidden><Check size={22} /></span>
              <h1 id="ok-title" className="text-2xl font-bold text-slate-900 sm:text-3xl">{result.clinic.name} est prête</h1>
            </div>
            <p className="mt-4 text-slate-700">Conservez cette fiche en lieu sûr. Les codes PIN ne seront plus affichés ; l'administrateur peut les réinitialiser à tout moment depuis l'onglet Personnel.</p>

            <div className="mt-8 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
              <p className="text-sm font-semibold text-emerald-900">Code de la clinique (à saisir une fois sur chaque appareil)</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-mono text-3xl font-bold tracking-widest text-emerald-950">{result.clinic.code}</span>
                <button className="no-print inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100" onClick={() => { navigator.clipboard?.writeText(result.clinic.code); notify('Code copié', 'success'); }}>
                  <Copy size={15} aria-hidden /> Copier
                </button>
              </div>
            </div>

            <h2 className="mt-8 font-semibold text-slate-900">Codes PIN des postes</h2>
            <table className="mt-3 w-full text-left text-sm">
              <caption className="sr-only">Codes PIN par poste de travail</caption>
              <thead><tr className="text-slate-600"><th scope="col" className="py-2 font-semibold">Poste</th><th scope="col" className="py-2 font-semibold">PIN</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {result.pins.map(p => (
                  <tr key={p.role}><td className="py-2.5 text-slate-800">{p.label}</td><td className="py-2.5 font-mono text-base font-bold tracking-[0.3em] text-slate-900">{p.pin}</td></tr>
                ))}
              </tbody>
            </table>

            <p className="mt-6 flex items-start gap-2 text-sm text-slate-600"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Connexion administrateur : {form.email}</p>

            <div className="no-print mt-8 flex flex-col gap-3 sm:flex-row">
              <Btn variant="secondary" size="lg" onClick={printArea}><Printer size={18} aria-hidden /> Imprimer la fiche</Btn>
              <Btn size="lg" className="flex-1" onClick={() => navigate('/app')}>Accéder à mon tableau de bord <ArrowRight size={18} aria-hidden /></Btn>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f7faf8]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:py-16">
        <aside className="lg:pt-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-emerald-800"><ArrowLeft size={16} aria-hidden /> Retour au site</Link>
          <div className="mt-8"><Logo size={40} withText /></div>
          <h1 className="mt-8 text-3xl font-bold tracking-tight sm:text-4xl">Créez l'espace de votre clinique.</h1>
          <p className="mt-4 max-w-[45ch] text-lg text-slate-700">Gratuit pendant la phase de test. Vos dix postes et votre catalogue de prix sont prêts dès la validation.</p>
          <ul className="mt-8 space-y-3 text-slate-800">
            {['Données isolées des autres cliniques', 'Codes PIN générés aléatoirement et chiffrés', 'Export complet de vos données à tout moment'].map(t => (
              <li key={t} className="flex items-start gap-3"><Check size={20} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> {t}</li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-slate-600">Vous voulez d'abord voir ? <Link to="/demo" className="font-semibold text-emerald-800 underline underline-offset-4">Essayer la démo</Link></p>
        </aside>

        <form onSubmit={submit} className="rounded-[2rem] bg-white p-6 shadow-xl shadow-emerald-900/5 ring-1 ring-slate-200 sm:p-10" noValidate>
          <fieldset className="grid gap-5 sm:grid-cols-2">
            <legend className="mb-2 text-lg font-bold text-slate-900 sm:col-span-2">L'établissement</legend>
            <Field className="sm:col-span-2" label="Nom de la clinique" required value={form.clinicName} onChange={set('clinicName')} placeholder="Clinique de la Grâce" autoComplete="organization" minLength={3} />
            <Field label="Ville" value={form.city} onChange={set('city')} placeholder="Lomé" autoComplete="address-level2" />
            <Field label="Pays" value={form.country} onChange={set('country')} placeholder="Togo" autoComplete="country-name" />
            <Field className="sm:col-span-2" label="Téléphone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+228 90 00 00 00" autoComplete="tel" />
          </fieldset>
          <fieldset className="mt-8 grid gap-5 sm:grid-cols-2">
            <legend className="mb-2 text-lg font-bold text-slate-900 sm:col-span-2">Le responsable (administrateur)</legend>
            <Field className="sm:col-span-2" label="Nom complet" required value={form.adminName} onChange={set('adminName')} placeholder="Dr Kossi Amegah" autoComplete="name" />
            <Field className="sm:col-span-2" label="E-mail" type="email" required value={form.email} onChange={set('email')} placeholder="direction@maclinique.com" autoComplete="email" />
            <Field label="Mot de passe" type="password" required value={form.password} onChange={set('password')} hint="8 caractères minimum" autoComplete="new-password" />
            <Field label="Confirmer le mot de passe" type="password" required value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          </fieldset>

          <label className="mt-6 flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-emerald-700" />
            Je suis habilité(e) à inscrire cet établissement et je m'engage à n'y saisir que des données patients recueillies dans le respect de leur confidentialité.
          </label>

          {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ring-1 ring-red-200">{error}</p>}

          <Btn type="submit" size="lg" className="mt-6 w-full" disabled={busy}>
            {busy ? 'Création de votre clinique…' : <>Créer ma clinique <ArrowRight size={18} aria-hidden /></>}
          </Btn>
          <p className="mt-4 text-center text-sm text-slate-600">Déjà inscrit ? <Link to="/app" className="font-semibold text-emerald-800 underline underline-offset-4">Se connecter</Link></p>
        </form>
      </div>
    </div>
  );
}
