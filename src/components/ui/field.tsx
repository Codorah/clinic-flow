import React, { useId } from 'react';
import { cn } from '@/src/lib/utils';

const control = 'w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-500 transition-colors focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 disabled:bg-slate-100 disabled:text-slate-500 aria-[invalid=true]:border-red-500';

type Base = { label: string; hint?: string; error?: string; className?: string; required?: boolean };

/** Champ de formulaire accessible : libellé au-dessus, aide et erreur reliées par aria-describedby. */
export function Field({ label, hint, error, className, required, ...props }: Base & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label}{required && <span className="text-red-600" aria-hidden> *</span>}
      </label>
      <input
        id={id}
        required={required}
        aria-invalid={!!error || undefined}
        aria-describedby={hint || error ? `${id}-desc` : undefined}
        className={cn(control, 'h-12')}
        {...props}
      />
      {(hint || error) && <p id={`${id}-desc`} className={cn('text-sm', error ? 'text-red-700' : 'text-slate-600')}>{error || hint}</p>}
    </div>
  );
}

export function SelectField({ label, hint, className, required, children, ...props }: Base & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label}{required && <span className="text-red-600" aria-hidden> *</span>}
      </label>
      <select id={id} required={required} aria-describedby={hint ? `${id}-desc` : undefined} className={cn(control, 'h-12')} {...props}>
        {children}
      </select>
      {hint && <p id={`${id}-desc`} className="text-sm text-slate-600">{hint}</p>}
    </div>
  );
}

export function TextAreaField({ label, hint, className, required, ...props }: Base & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label}{required && <span className="text-red-600" aria-hidden> *</span>}
      </label>
      <textarea id={id} required={required} aria-describedby={hint ? `${id}-desc` : undefined} className={cn(control, 'min-h-[110px] py-3')} {...props} />
      {hint && <p id={`${id}-desc`} className="text-sm text-slate-600">{hint}</p>}
    </div>
  );
}

/** Bouton principal cohérent dans toute l'application. */
export function Btn({ variant = 'primary', size = 'md', className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark'; size?: 'sm' | 'md' | 'lg';
}) {
  const v = {
    primary: 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm shadow-emerald-900/10',
    secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50',
    ghost: 'text-slate-700 hover:bg-slate-100',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    dark: 'bg-slate-900 text-white hover:bg-slate-800',
  }[variant];
  const s = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-14 px-6 text-base' }[size];
  return (
    <button
      className={cn('inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/30', v, s, className)}
      {...props}
    />
  );
}

/** Carte vide (état "rien à afficher") explicite. */
export function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-slate-600">
      <div className="mb-3 text-slate-400" aria-hidden>{icon}</div>
      <p className="font-semibold text-slate-700">{title}</p>
      {text && <p className="mt-1 text-sm max-w-xs">{text}</p>}
    </div>
  );
}

/** Squelette de chargement. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-2xl bg-slate-200/70', className)} aria-hidden />;
}
