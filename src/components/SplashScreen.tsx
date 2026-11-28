import React from 'react';
import { Logo } from './Logo';

/** Écran de chargement léger (n'impose plus 3 secondes d'attente à chaque ouverture). */
export const SplashScreen: React.FC<{ label?: string }> = ({ label = 'Chargement…' }) => (
  <div className="fixed inset-0 z-[150] grid place-items-center bg-slate-50" role="status" aria-live="polite">
    <div className="flex flex-col items-center gap-5">
      <Logo size={56} />
      <div className="h-1 w-32 overflow-hidden rounded-full bg-emerald-100">
        <div className="h-full w-1/2 animate-[cf-load_1.1s_ease-in-out_infinite] rounded-full bg-emerald-600" />
      </div>
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
    <style>{`@keyframes cf-load{0%{transform:translateX(-100%)}100%{transform:translateX(200%)}}`}</style>
  </div>
);
