import React from 'react';
import { Plus } from 'lucide-react';

/** Marque ClinicFlow : croix médicale dans un carré arrondi + mot-symbole. */
export function Logo({ size = 36, withText = false, className = '', light = false }: { size?: number; withText?: boolean; className?: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className="grid place-items-center rounded-[28%] bg-emerald-800 text-emerald-50 shadow-sm shadow-emerald-900/20"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <Plus size={size * 0.62} strokeWidth={3} />
      </span>
      {withText && (
        <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
          Clinic<span className={light ? 'text-emerald-300' : 'text-emerald-700'}>Flow</span>
        </span>
      )}
    </span>
  );
}
