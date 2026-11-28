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

/** Règles de mot de passe : identiques à celles du serveur (server/app.ts → passwordProblem). */
export const PASSWORD_RULES = [
  { id: 'len', label: '8 caractères minimum', test: (p: string) => p.length >= 8 },
  { id: 'up', label: 'Une lettre majuscule', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'low', label: 'Une lettre minuscule', test: (p: string) => /[a-z]/.test(p) },
  { id: 'num', label: 'Un chiffre', test: (p: string) => /\d/.test(p) },
];
export const passwordValid = (p: string) => PASSWORD_RULES.every(r => r.test(p));

/** Champ mot de passe avec bouton « afficher / masquer » et liste de règles en direct (rouge puis vert). */
export function PasswordField({ label, value, onChange, showRules = false, autoComplete = 'new-password', className, error }: {
  label: string; value: string; onChange: (v: string) => void; showRules?: boolean; autoComplete?: string; className?: string; error?: string;
}) {
  const id = useId();
  const [visible, setVisible] = React.useState(false);
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">{label}<span className="text-red-600" aria-hidden> *</span></label>
      <div className="relative">
        <input
          id={id} type={visible ? 'text' : 'password'} value={value} required autoComplete={autoComplete}
          onChange={e => onChange(e.target.value)} aria-invalid={!!error || undefined}
          aria-describedby={showRules ? `${id}-rules` : undefined}
          className={cn(control, 'h-12 pr-14')}
        />
        <button
          type="button" onClick={() => setVisible(v => !v)}
          className="absolute right-1.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={visible}
        >
          {visible
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {showRules && (
        <ul id={`${id}-rules`} className="grid gap-1.5 text-sm sm:grid-cols-2" aria-live="polite">
          {PASSWORD_RULES.map(r => {
            const ok = r.test(value);
            const started = value.length > 0;
            return (
              <li key={r.id} className={cn('flex items-center gap-2 font-medium', ok ? 'text-emerald-800' : started ? 'text-red-700' : 'text-slate-600')}>
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold', ok ? 'bg-emerald-100' : started ? 'bg-red-100' : 'bg-slate-100')} aria-hidden>{ok ? '✓' : started ? '✕' : '·'}</span>
                {r.label}
                <span className="sr-only">{ok ? ' : respecté' : ' : non respecté'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
