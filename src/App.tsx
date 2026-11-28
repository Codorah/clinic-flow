import React, { Suspense, lazy, useEffect, useState } from 'react';
import { usePath, navigate } from './lib/router';
import { useAuth } from './store/AuthContext';
import { SplashScreen } from './components/SplashScreen';

// Découpage du code : le site public ne télécharge pas les tableaux de bord (et inversement).
const LandingPage = lazy(() => import('./pages/LandingPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ClinicApp = lazy(() => import('./pages/ClinicApp'));

function DemoStart() {
  const { startDemo } = useAuth();
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    startDemo()
      .then(() => { if (!cancelled) navigate('/app?bienvenue=demo', { replace: true }); })
      .catch(e => !cancelled && setError(e.message));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (error) {
    return (
      <main className="min-h-[100dvh] grid place-items-center p-6 text-center">
        <div className="max-w-sm space-y-4">
          <h1 className="text-2xl font-bold">La démo n'a pas pu démarrer</h1>
          <p className="text-slate-600">{error}</p>
          <a href="/" className="inline-block rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white">Retour à l'accueil</a>
        </div>
      </main>
    );
  }
  return <SplashScreen label="Préparation de votre clinique de démonstration…" />;
}

export default function App() {
  const path = usePath();

  let page: React.ReactNode;
  if (path === '/inscription') page = <SignupPage />;
  else if (path === '/demo') page = <DemoStart />;
  else if (path === '/app' || path.startsWith('/app/') || path === '/connexion') page = <ClinicApp />;
  else page = <LandingPage />;

  return <Suspense fallback={<SplashScreen />}>{page}</Suspense>;
}
