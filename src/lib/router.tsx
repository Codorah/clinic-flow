// Mini-routeur basé sur l'History API (pas de dépendance supplémentaire).
import React, { useEffect, useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => { listeners.delete(fn); window.removeEventListener('popstate', fn); };
};
const getPath = () => window.location.pathname;

export function navigate(to: string, { replace = false } = {}) {
  if (to === window.location.pathname + window.location.hash) return;
  if (replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  listeners.forEach(l => l());
  if (!to.includes('#')) window.scrollTo({ top: 0 });
}

export function usePath() {
  return useSyncExternalStore(subscribe, getPath, () => '/');
}

type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };

/** Lien interne : navigation sans rechargement, mais reste un vrai <a href> (accessible, ouvrable dans un onglet). */
export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(({ to, onClick, ...rest }, ref) => (
  <a
    ref={ref}
    href={to}
    onClick={e => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || to.startsWith('#') || to.startsWith('http')) return;
      e.preventDefault();
      navigate(to);
    }}
    {...rest}
  />
));
Link.displayName = 'Link';

/** Met à jour le titre de l'onglet (lu par les lecteurs d'écran à chaque changement de page). */
export function useDocumentTitle(title: string) {
  useEffect(() => { document.title = title; }, [title]);
}
