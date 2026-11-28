// Données par défaut injectées à la création de chaque clinique.

export const ROLES = [
  'admin', 'reception', 'nurse', 'doctor', 'lab', 'radiology', 'surgery',
  'pharmacy', 'accounting', 'cashier', 'hospitalization',
] as const;
export type Role = typeof ROLES[number];

export const STATUSES = [
  'RECEPTION', 'NURSE_QUEUE', 'NURSE_CHECKING', 'DOCTOR_QUEUE', 'DOCTOR_CONSULTING',
  'LAB_WAITING', 'RADIOLOGY_WAITING', 'SURGERY_WAITING', 'PHARMACY_WAITING',
  'HOSPITALIZED', 'CASHIER_WAITING', 'DISCHARGED', 'ARCHIVED',
] as const;

export const WORKSTATIONS: { username: Role; displayName: string; demoPin: string }[] = [
  { username: 'reception',       displayName: 'Réception',        demoPin: '1111' },
  { username: 'doctor',          displayName: 'Consultation',     demoPin: '2222' },
  { username: 'nurse',           displayName: 'Soins Infirmiers', demoPin: '3333' },
  { username: 'lab',             displayName: 'Laboratoire',      demoPin: '4444' },
  { username: 'pharmacy',        displayName: 'Pharmacie',        demoPin: '5555' },
  { username: 'accounting',      displayName: 'Comptabilité',     demoPin: '6666' },
  { username: 'cashier',         displayName: 'Caisse',           demoPin: '7777' },
  { username: 'hospitalization', displayName: 'Hospitalisation',  demoPin: '8888' },
  { username: 'radiology',       displayName: 'Radiologie',       demoPin: '9999' },
  { username: 'surgery',         displayName: 'Bloc Chirurgical', demoPin: '1010' },
];

export const DEFAULT_CATALOG = [
  { name: 'Consultation Générale',      price: 5000,  category: 'consultation',    stock: 9999, minStock: 0 },
  { name: 'Consultation Spécialisée',   price: 10000, category: 'consultation',    stock: 9999, minStock: 0 },
  { name: 'Prise de Sang',              price: 3000,  category: 'laboratoire',     stock: 150,  minStock: 20 },
  { name: 'Analyse Urine',              price: 2500,  category: 'laboratoire',     stock: 200,  minStock: 20 },
  { name: 'NFS Complète',               price: 5000,  category: 'laboratoire',     stock: 80,   minStock: 10 },
  { name: 'Test Paludisme (TDR)',       price: 2000,  category: 'laboratoire',     stock: 300,  minStock: 50 },
  { name: 'Test Grossesse',             price: 1500,  category: 'laboratoire',     stock: 120,  minStock: 15 },
  { name: 'Glycémie',                   price: 1500,  category: 'laboratoire',     stock: 150,  minStock: 15 },
  { name: 'Radiographie Thorax',        price: 8000,  category: 'radiologie',      stock: 9999, minStock: 0 },
  { name: 'Échographie Abdominale',     price: 15000, category: 'radiologie',      stock: 9999, minStock: 0 },
  { name: 'Échographie Obstétricale',   price: 12000, category: 'radiologie',      stock: 9999, minStock: 0 },
  { name: 'Paracétamol 500mg',          price: 1000,  category: 'pharmacie',       stock: 120,  minStock: 20 },
  { name: 'Amoxicilline 500mg',         price: 3500,  category: 'pharmacie',       stock: 75,   minStock: 15 },
  { name: 'Ibuprofène 400mg',           price: 1500,  category: 'pharmacie',       stock: 60,   minStock: 25 },
  { name: 'Artéméther-Luméfantrine',    price: 4000,  category: 'pharmacie',       stock: 50,   minStock: 15 },
  { name: 'SRO (Sels de réhydratation)', price: 500,  category: 'pharmacie',       stock: 200,  minStock: 30 },
  { name: 'Perfusion IV (sans médic.)', price: 5000,  category: 'soins',           stock: 60,   minStock: 15 },
  { name: 'Pansement Simple',           price: 1500,  category: 'soins',           stock: 150,  minStock: 30 },
  { name: 'Injection Intramusculaire',  price: 1000,  category: 'soins',           stock: 200,  minStock: 40 },
  { name: 'Hospitalisation (par nuit)', price: 15000, category: 'hospitalisation', stock: 9999, minStock: 0 },
  { name: 'Chirurgie Mineure',          price: 50000, category: 'chirurgie',       stock: 9999, minStock: 0 },
];

/** Patients fictifs pour le bac à sable de démonstration (aucune donnée réelle). */
export const DEMO_PATIENTS = [
  { firstName: 'Awa',      lastName: 'Koné',     age: 34, gender: 'F', phone: '+225 07 00 00 01', status: 'RECEPTION' },
  { firstName: 'Kofi',     lastName: 'Mensah',   age: 52, gender: 'M', phone: '+228 90 00 00 02', status: 'NURSE_QUEUE' },
  { firstName: 'Fatou',    lastName: 'Diallo',   age: 27, gender: 'F', phone: '+221 77 000 00 03', status: 'DOCTOR_QUEUE',
    vitals: { temp: '38.6', bp: '118/76', hr: '96', concerns: 'Fièvre depuis 3 jours, céphalées, frissons.' } },
  { firstName: 'Yao',      lastName: 'Kouassi',  age: 8,  gender: 'M', phone: '+225 05 00 00 04', status: 'LAB_WAITING',
    vitals: { temp: '39.1', bp: '100/65', hr: '110', concerns: 'Enfant fébrile, suspicion de paludisme.' } },
  { firstName: 'Mariam',   lastName: 'Traoré',   age: 45, gender: 'F', phone: '+223 70 00 00 05', status: 'PHARMACY_WAITING',
    vitals: { temp: '37.2', bp: '135/85', hr: '78', concerns: 'Douleurs articulaires.' },
    consultation: { diagnosis: 'Arthralgies inflammatoires', prescriptions: 'Ibuprofène 400mg, Paracétamol 500mg' } },
  { firstName: 'Ibrahim',  lastName: 'Sow',      age: 61, gender: 'M', phone: '+221 76 000 00 06', status: 'HOSPITALIZED', bedNumber: 3,
    vitals: { temp: '37.8', bp: '150/95', hr: '88', concerns: 'Surveillance post-opératoire.' } },
  { firstName: 'Esther',   lastName: 'Agbeko',   age: 30, gender: 'F', phone: '+228 91 00 00 07', status: 'CASHIER_WAITING', pendingInvoice: 13000 },
  { firstName: 'Moussa',   lastName: 'Camara',   age: 40, gender: 'M', phone: '+224 62 00 00 08', status: 'DISCHARGED', paidDaysAgo: 1, paid: 18000 },
  { firstName: 'Aminata',  lastName: 'Bah',      age: 23, gender: 'F', phone: '+224 63 00 00 09', status: 'DISCHARGED', paidDaysAgo: 2, paid: 9500 },
  { firstName: 'Koffi',    lastName: 'Adjei',    age: 70, gender: 'M', phone: '+233 24 000 0010', status: 'DISCHARGED', paidDaysAgo: 3, paid: 42000 },
  { firstName: 'Nadia',    lastName: 'Ouédraogo', age: 36, gender: 'F', phone: '+226 70 00 00 11', status: 'DISCHARGED', paidDaysAgo: 4, paid: 7000 },
  { firstName: 'Serge',    lastName: 'Zinsou',   age: 48, gender: 'M', phone: '+229 97 00 00 12', status: 'DISCHARGED', paidDaysAgo: 5, paid: 23500 },
  { firstName: 'Grace',    lastName: 'Ekué',     age: 19, gender: 'F', phone: '+228 92 00 00 13', status: 'DISCHARGED', paidDaysAgo: 6, paid: 11000 },
];
