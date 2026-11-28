import React, { useState } from 'react';

/**
 * Histogramme à une série (7 jours). Règles dataviz : colonnes <= 24px, extrémité arrondie 4px
 * carrée à la base, grille hairline pleine et discrète, info-bulle au survol / focus,
 * étiquette uniquement sur la valeur max, tableau de données accessible.
 */
export function ColumnChart({ data, color, format, title, unitLabel }: {
  data: { day: string; key: string; value: number }[]; color: string; format: (n: number) => string; title: string; unitLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map(d => d.value), 0);
  const top = niceCeil(max);
  const ticks = [0, top / 2, top];
  const maxIdx = data.findIndex(d => d.value === max && max > 0);
  const H = 160;

  return (
    <figure>
      <div className="relative pl-12" style={{ height: H + 28 }}>
        {/* Grille + graduations */}
        {ticks.map(t => (
          <div key={t} className="absolute left-12 right-0 border-t border-slate-200" style={{ bottom: 28 + (top ? (t / top) * H : 0) }}>
            <span className="absolute -left-12 -top-2.5 w-10 text-right text-xs tabular-nums text-slate-500">{compact(t)}</span>
          </div>
        ))}
        <div className="absolute bottom-7 left-12 right-0 flex items-end justify-around" style={{ height: H }} onMouseLeave={() => setHover(null)}>
          {data.map((d, i) => {
            const h = top ? Math.max(d.value > 0 ? 3 : 0, (d.value / top) * H) : 0;
            return (
              <div key={d.key} className="relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
                aria-label={`${d.day} : ${format(d.value)}`}>
                {i === maxIdx && hover === null && (
                  <span className={`absolute whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 ${i >= data.length - 2 ? 'right-0' : ''}`} style={{ bottom: h + 4 }}>{format(d.value)}</span>
                )}
                <div className="w-full max-w-6 rounded-t-[4px] transition-opacity" style={{ height: h, background: color, opacity: hover === null || hover === i ? 1 : 0.45 }} />
                {hover === i && (
                  <div role="tooltip" className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg ${i >= data.length - 2 ? 'right-0' : i <= 1 ? 'left-0' : ''}`} style={{ bottom: h + 8 }}>
                    <span className="block text-slate-300">{d.day}</span>
                    <span className="font-semibold tabular-nums">{format(d.value)}</span>
                  </div>
                )}
                <span className="absolute -bottom-6 text-xs capitalize text-slate-600">{d.day}</span>
              </div>
            );
          })}
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium text-slate-600 hover:text-slate-900">Voir les données</summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{title}</caption>
          <thead><tr className="text-slate-600"><th scope="col" className="py-1 font-semibold">Jour</th><th scope="col" className="py-1 text-right font-semibold">{unitLabel}</th></tr></thead>
          <tbody>{data.map(d => <tr key={d.key} className="border-t border-slate-100"><td className="py-1 capitalize">{d.day} {d.key.slice(8, 10)}/{d.key.slice(5, 7)}</td><td className="py-1 text-right tabular-nums">{format(d.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

function niceCeil(n: number) {
  if (n <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(n)));
  const f = n / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function compact(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return Math.round(n).toLocaleString('fr-FR');
}
