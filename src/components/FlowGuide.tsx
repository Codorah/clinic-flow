import React from 'react';
import { Users, Activity, Stethoscope, FlaskConical, Pill, Wallet, CheckCircle2, ChevronRight } from 'lucide-react';

const steps = [
  { id: 'reception', label: 'Accueil', icon: Users },
  { id: 'nurse', label: 'Infirmerie', icon: Activity },
  { id: 'doctor', label: 'Consultation', icon: Stethoscope },
  { id: 'secondary', label: 'Examens / soins', icon: FlaskConical },
  { id: 'pharmacy', label: 'Pharmacie', icon: Pill },
  { id: 'billing', label: 'Caisse', icon: Wallet },
  { id: 'exit', label: 'Sortie', icon: CheckCircle2 },
];

/** Fil d'Ariane du parcours patient : situe le poste actuel dans le circuit. */
export const FlowGuide: React.FC<{ currentStepId: string }> = ({ currentStepId }) => {
  const current = steps.findIndex(s => s.id === (currentStepId === 'radiology' ? 'secondary' : currentStepId));
  return (
    <nav aria-label="Étape du parcours patient" className="mb-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3">
      <ol className="flex min-w-max items-center gap-1.5">
        {steps.map((s, i) => {
          const Icon = s.icon;
          const done = i < current, on = i === current;
          return (
            <li key={s.id} className="flex items-center gap-1.5" aria-current={on ? 'step' : undefined}>
              <span className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold ${on ? 'bg-emerald-700 text-white' : done ? 'bg-emerald-50 text-emerald-900' : 'text-slate-600'}`}>
                <Icon size={15} aria-hidden /> {s.label}
              </span>
              {i < steps.length - 1 && <ChevronRight size={15} className="text-slate-300" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
