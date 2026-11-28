// Installation de l'application (PWA) : Android / Chrome / Edge via l'invite native,
// iPhone / iPad via les instructions « Sur l'écran d'accueil » (iOS n'a pas d'invite programmable).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Download, Share, SquarePlus, MoreVertical, WifiOff, Smartphone, Zap } from 'lucide-react';
import { Modal } from '../components/ui/modal';
import { Btn } from '../components/ui/field';
import { Logo } from '../components/Logo';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

interface InstallCtx {
  /** L'application tourne déjà installée (fenêtre autonome) */
  installed: boolean;
  /** Le navigateur propose l'invite native (Android, Chrome, Edge) */
  canPrompt: boolean;
  isIOS: boolean;
  /** Vrai si on peut proposer quelque chose à l'utilisateur (invite native ou instructions) */
  canOffer: boolean;
  openInstall: () => void;
  /** Ouvre la fenêtre une seule fois par appareil (après l'inscription) */
  offerOnce: () => void;
}

const Ctx = createContext<InstallCtx | null>(null);
const OFFERED_KEY = 'cf_install_offered';

const detectStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const detectIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(detectStandalone);
  const [open, setOpen] = useState(false);
  const isIOS = useMemo(detectIOS, []);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent); };
    const onInstalled = () => { setInstalled(true); setDeferred(null); setOpen(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const doInstall = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'accepted') setOpen(false);
  }, [deferred]);

  const value = useMemo<InstallCtx>(() => ({
    installed, canPrompt: !!deferred, isIOS, canOffer: !installed,
    openInstall: () => setOpen(true),
    offerOnce: () => {
      if (installed || localStorage.getItem(OFFERED_KEY)) return;
      localStorage.setItem(OFFERED_KEY, '1');
      setOpen(true);
    },
  }), [installed, deferred, isIOS]);

  const ua = navigator.userAgent;
  const isAndroid = /android/i.test(ua);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={open} onClose={() => setOpen(false)} title="Installer ClinicFlow" size="sm">
        <div className="flex items-center gap-4">
          <Logo size={56} />
          <p className="text-slate-700">Gardez ClinicFlow sur votre écran d'accueil, comme une application.</p>
        </div>
        <ul className="mt-6 space-y-3 text-sm text-slate-800">
          <li className="flex items-start gap-3"><Zap size={18} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Ouverture en un geste, en plein écran</li>
          <li className="flex items-start gap-3"><WifiOff size={18} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Les dernières données restent consultables sans connexion</li>
          <li className="flex items-start gap-3"><Smartphone size={18} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Aucun store, aucun téléchargement lourd</li>
        </ul>

        {deferred ? (
          <Btn size="lg" className="mt-8 w-full" onClick={doInstall}><Download size={18} aria-hidden /> Installer l'application</Btn>
        ) : isIOS ? (
          <ol className="mt-8 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-800 ring-1 ring-slate-200">
            <li className="flex items-start gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-700 text-xs font-bold text-white" aria-hidden>1</span><span>Ouvrez cette page dans <strong>Safari</strong>, puis touchez <Share size={15} className="inline align-text-bottom" aria-label="Partager" /> <strong>Partager</strong>.</span></li>
            <li className="flex items-start gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-700 text-xs font-bold text-white" aria-hidden>2</span><span>Choisissez <SquarePlus size={15} className="inline align-text-bottom" aria-hidden /> <strong>Sur l'écran d'accueil</strong>.</span></li>
            <li className="flex items-start gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-700 text-xs font-bold text-white" aria-hidden>3</span><span>Touchez <strong>Ajouter</strong>. L'icône ClinicFlow apparaît.</span></li>
          </ol>
        ) : (
          <div className="mt-8 rounded-2xl bg-slate-50 p-4 text-sm text-slate-800 ring-1 ring-slate-200">
            {isAndroid
              ? <p>Touchez le menu <MoreVertical size={15} className="inline align-text-bottom" aria-label="trois points" /> de votre navigateur, puis <strong>Installer l'application</strong> (ou « Ajouter à l'écran d'accueil »).</p>
              : <p>Dans la barre d'adresse de Chrome ou Edge, cliquez sur l'icône <Download size={15} className="inline align-text-bottom" aria-label="installer" /> <strong>Installer</strong>, ou ouvrez le menu du navigateur puis <strong>Installer ClinicFlow</strong>.</p>}
          </div>
        )}
        <button onClick={() => setOpen(false)} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100">Plus tard</button>
      </Modal>
    </Ctx.Provider>
  );
}

export function useInstall() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useInstall must be used within InstallProvider');
  return c;
}
