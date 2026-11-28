export const money = (n: number | undefined | null, currency = 'FCFA') =>
  `${Math.round(n ?? 0).toLocaleString('fr-FR')} ${currency}`;

export const time = (d: string | Date) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const date = (d: string | Date) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
export const dateTime = (d: string | Date) => `${date(d)} à ${time(d)}`;

export const isToday = (d?: string | Date | null) => !!d && new Date(d).toDateString() === new Date().toDateString();

export const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

export const fullName = (p?: { firstName?: string; lastName?: string } | null) => (p ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() : 'Patient inconnu');

export const STATUS_LABELS: Record<string, string> = {
  RECEPTION: 'Accueil',
  NURSE_QUEUE: 'Infirmerie (file)',
  NURSE_CHECKING: 'Infirmerie (en soin)',
  DOCTOR_QUEUE: 'Médecin (file)',
  DOCTOR_CONSULTING: 'En consultation',
  LAB_WAITING: 'Laboratoire',
  RADIOLOGY_WAITING: 'Radiologie',
  SURGERY_WAITING: 'Bloc opératoire',
  PHARMACY_WAITING: 'Pharmacie',
  HOSPITALIZED: 'Hospitalisé',
  CASHIER_WAITING: 'Caisse',
  DISCHARGED: 'Sorti',
  ARCHIVED: 'Archivé / importé',
};

export const TREATMENT_LABELS: Record<string, string> = {
  CONSULTATION: 'Consultation médicale',
  'General Consultation': 'Consultation médicale',
  LAB_RESULT: 'Résultat de laboratoire',
  RADIOLOGY_REPORT: "Compte rendu d'imagerie",
  SURGERY_REPORT: 'Protocole opératoire',
  PHARMACY_DISPENSE: 'Délivrance pharmacie',
  NOTE: 'Note clinique',
};

/** Dernière consultation médicale (gère l'ancien libellé "General Consultation"). */
export function latestConsultation(treatments?: any[]) {
  return treatments?.find(t => t.type === 'CONSULTATION' || t.type === 'General Consultation');
}
