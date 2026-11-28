import React, { useState } from 'react';
import { ArrowLeft, MailCheck, KeyRound } from 'lucide-react';
import { Link, navigate, useDocumentTitle } from '../lib/router';
import { Logo } from '../components/Logo';
import { Field, PasswordField, passwordValid, Btn } from '../components/ui/field';

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f7faf8] px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link to="/" aria-label="ClinicFlow, accueil"><Logo size={34} withText /></Link>
        <Link to="/app" className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800"><ArrowLeft size={16} aria-hidden /> Connexion</Link>
      </div>
      <main className="mx-auto my-auto w-full max-w-md py-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
        {children}
      </main>
    </div>
  );
}

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(d?.error || 'Une erreur est survenue');
  return d;
}

export function ForgotPasswordPage() {
  useDocumentTitle('Mot de passe oublié | ClinicFlow');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await post('/api/auth/forgot', { email }); setSent(true); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Mot de passe oublié">
      {sent ? (
        <div className="mt-6 rounded-2xl bg-emerald-50 p-6 ring-1 ring-emerald-200" role="status">
          <MailCheck className="text-emerald-700" size={28} aria-hidden />
          <p className="mt-3 font-semibold text-emerald-950">Vérifiez votre boîte e-mail</p>
          <p className="mt-1 text-emerald-900">Si un compte administrateur existe pour <strong>{email}</strong>, vous allez recevoir un lien valable 1 heure. Pensez à regarder les courriers indésirables.</p>
          <p className="mt-4 text-sm text-emerald-900">Pour un poste (PIN oublié), demandez à votre administrateur de générer un nouveau code depuis l'onglet Personnel.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-5">
          <p className="text-slate-700">Saisissez l'e-mail de votre compte administrateur. Nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          <Field label="E-mail" type="email" inputMode="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" error={error || undefined} />
          <Btn type="submit" size="lg" className="w-full" disabled={busy || !email}>{busy ? 'Envoi…' : 'Envoyer le lien'}</Btn>
        </form>
      )}
    </Shell>
  );
}

export function ResetPasswordPage() {
  useDocumentTitle('Nouveau mot de passe | ClinicFlow');
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await post('/api/auth/reset', { token, password: pw }); navigate('/app?reset=ok', { replace: true }); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Nouveau mot de passe">
      {!token ? (
        <p className="mt-6 rounded-2xl bg-red-50 p-5 text-red-900 ring-1 ring-red-200">Ce lien est incomplet. <Link to="/mot-de-passe-oublie" className="font-semibold underline">Refaire une demande</Link>.</p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-5">
          <KeyRound className="text-emerald-700" size={28} aria-hidden />
          <PasswordField label="Nouveau mot de passe" value={pw} onChange={setPw} showRules />
          <PasswordField label="Confirmer le mot de passe" value={confirm} onChange={setConfirm} error={confirm && confirm !== pw ? 'Les deux mots de passe ne correspondent pas' : undefined} />
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ring-1 ring-red-200">{error}</p>}
          <Btn type="submit" size="lg" className="w-full" disabled={busy || !passwordValid(pw) || pw !== confirm}>{busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}</Btn>
        </form>
      )}
    </Shell>
  );
}
