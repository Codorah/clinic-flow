import { useEffect, useRef } from 'react';

/**
 * Rafraîchit périodiquement une source de données.
 * - S'arrête quand l'onglet est caché (économise batterie, data mobile et base de données).
 * - Relance immédiatement au retour sur l'onglet.
 * - Utilise toujours la dernière version de `fn` (pas de fermeture périmée).
 */
export function usePolling(fn: () => unknown, intervalMs = 5000, deps: unknown[] = []) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => { if (document.visibilityState === 'visible') ref.current(); };
    const start = () => { stop(); timer = setInterval(tick, intervalMs); };
    const stop = () => { if (timer) clearInterval(timer); };
    const onVis = () => { if (document.visibilityState === 'visible') { ref.current(); start(); } else stop(); };
    ref.current();
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => { stop(); document.removeEventListener('visibilitychange', onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps]);
}

/** Ferme un élément avec la touche Échap. */
export function useEscape(onEscape: () => void, active = true) {
  const ref = useRef(onEscape);
  ref.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') ref.current(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active]);
}
