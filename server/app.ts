// ClinicFlow — API Express multi-cliniques.
// Ce module ne démarre pas de serveur : il exporte l'app Express, utilisée à la fois
// par `server.ts` (développement local + Vite) et par `api/index.ts` (Vercel serverless).

import express, { type Request, type Response, type NextFunction } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { ROLES, STATUSES, WORKSTATIONS, DEFAULT_CATALOG, DEMO_PATIENTS, type Role } from './defaults.js';

// ---------------------------------------------------------------------------
// Infrastructure
// ---------------------------------------------------------------------------

// Une seule instance Prisma par conteneur (réutilisée entre invocations serverless).
const g = globalThis as unknown as { __prisma?: PrismaClient };
export const prisma = g.__prisma ?? new PrismaClient();
g.__prisma = prisma;

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-secret-change-me');
if (!JWT_SECRET) throw new Error('JWT_SECRET manquant : définissez-le dans les variables d\'environnement.');

const PLATFORM_ADMINS = (process.env.PLATFORM_ADMIN_EMAILS || '')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

const MAX_FAILED = 5;
const LOCK_MINUTES = 10;
const DEMO_TTL_DAYS = 7;
const MAX_ACTIVE_DEMOS = 300;

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Auth = { userId: string; clinicId: string; role: Role; name: string; email?: string | null };
type AReq = Request & { auth: Auth };

const ah = (fn: (req: any, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };

/** Ne conserve que les clés autorisées (empêche l'injection de clinicId, id, etc.). */
function pick<T extends object>(src: any, keys: (keyof T | string)[]): Partial<T> {
  const out: any = {};
  if (!src || typeof src !== 'object') return out;
  for (const k of keys as string[]) if (src[k] !== undefined) out[k] = src[k];
  return out;
}

const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O/1/I
const randomCode = (len: number) => Array.from({ length: len }, () => SAFE_ALPHABET[crypto.randomInt(SAFE_ALPHABET.length)]).join('');
const randomPin = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');

function slugify(name: string) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'clinique';
}
function clinicCodeFrom(name: string) {
  const prefix = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/\b(CLINIQUE|CENTRE|HOPITAL|CABINET|DE|LA|LE|DU|DES|SAINT)\b/g, '')
    .replace(/[^A-Z]/g, '').slice(0, 5) || 'CLIN';
  return `${prefix}-${randomCode(4)}`;
}

/** Politique de mot de passe : 8 caractères min., majuscule, minuscule et chiffre. */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'Mot de passe : 8 caractères minimum';
  if (!/[a-z]/.test(p)) return 'Mot de passe : ajoutez une lettre minuscule';
  if (!/[A-Z]/.test(p)) return 'Mot de passe : ajoutez une lettre majuscule';
  if (!/\d/.test(p)) return 'Mot de passe : ajoutez un chiffre';
  return null;
}

const clientIp = (req: Request) => (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.ip || 'unknown').trim();

/** Limitation de débit persistée en base (fonctionne en serverless, contrairement à une mémoire locale). */
async function rateLimit(req: Request, name: string, max: number, windowSec: number) {
  const key = `${name}:${clientIp(req)}`;
  const now = new Date();
  let row = await prisma.rateLimit.upsert({
    where: { key }, create: { key, count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) }, update: { count: { increment: 1 } },
  });
  if (row.resetAt < now) row = await prisma.rateLimit.update({ where: { key }, data: { count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) } });
  if (row.count > max) throw new HttpError(429, 'Trop de tentatives depuis votre connexion. Réessayez plus tard.');
}

/** Heure à laquelle l'action a réellement eu lieu sur l'appareil (utile après une coupure Internet). */
function clientTime(req: Request): Date {
  const raw = req.header('x-client-time');
  const t = raw ? new Date(raw).getTime() : NaN;
  const now = Date.now();
  return Number.isFinite(t) && t <= now + 60000 && t >= now - 3 * 86400000 ? new Date(Math.min(t, now)) : new Date(now);
}
const CLIENT_ID = /^[A-Za-z0-9_-]{16,40}$/;

const PAYMENT_METHODS = ['Espèces', 'Orange Money', 'Wave', 'MTN MoMo', 'Moov Money', 'Carte bancaire', 'Assurance', 'Autre'];

async function sendMail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn('[mail] RESEND_API_KEY absent : e-mail non envoyé à', to); return false; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'ClinicFlow <onboarding@resend.dev>', to, subject, html }),
  });
  if (!r.ok) console.error('[mail] échec Resend', r.status, await r.text().catch(() => ''));
  return r.ok;
}

function sign(user: { id: string; clinicId: string; role: string }) {
  return jwt.sign({ uid: user.id, cid: user.clinicId, role: user.role }, JWT_SECRET, { expiresIn: '12h' });
}

function publicUser(u: any) {
  return { id: u.id, email: u.email, username: u.username, role: u.role, displayName: u.displayName, clinicId: u.clinicId };
}
function publicClinic(c: any) {
  return { id: c.id, name: c.name, code: c.code, slug: c.slug, city: c.city, country: c.country, phone: c.phone,
    email: c.email, currency: c.currency, bedCount: c.bedCount, isDemo: c.isDemo, createdAt: c.createdAt };
}

async function audit(a: Auth | { clinicId: string; userId?: string; name?: string }, action: string, entity?: string, entityId?: string, details?: string) {
  try {
    await prisma.auditLog.create({
      data: { clinicId: a.clinicId, userId: (a as any).userId, userName: (a as any).name, action, entity, entityId, details: details?.slice(0, 1000) },
    });
  } catch (e) { console.error('audit failed', e); }
}

// ---------------------------------------------------------------------------
// Middlewares d'authentification / autorisation
// ---------------------------------------------------------------------------

const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  (async () => {
    const h = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'Authentification requise');
    let payload: any;
    try { payload = jwt.verify(h.slice(7), JWT_SECRET); } catch { throw new HttpError(401, 'Session expirée, reconnectez-vous'); }
    // Vérifie que le compte existe toujours (compte supprimé = accès révoqué immédiatement)
    const user = await prisma.user.findFirst({ where: { id: payload.uid, clinicId: payload.cid }, select: { id: true, clinicId: true, role: true, displayName: true, email: true } });
    if (!user) throw new HttpError(401, 'Compte introuvable ou révoqué');
    (req as AReq).auth = { userId: user.id, clinicId: user.clinicId, role: user.role as Role, name: user.displayName || user.role, email: user.email };
  })().then(() => next(), next);
};

const allow = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  const r = (req as AReq).auth?.role;
  if (r === 'admin' || roles.includes(r)) return next();
  next(new HttpError(403, 'Action non autorisée pour ce poste'));
};

// ---------------------------------------------------------------------------
// Création de clinique (inscription + démo)
// ---------------------------------------------------------------------------

async function uniqueSlug(base: string) {
  let slug = base;
  for (let i = 0; i < 20; i++) {
    if (!(await prisma.clinic.findUnique({ where: { slug } }))) return slug;
    slug = `${base}-${randomCode(3).toLowerCase()}`;
  }
  return `${base}-${Date.now()}`;
}

async function createClinic(input: {
  name: string; city?: string; country?: string; phone?: string; email?: string;
  adminName: string; adminEmail: string; adminPassword: string; isDemo?: boolean;
}) {
  const slug = await uniqueSlug(slugify(input.name));
  let code = clinicCodeFrom(input.name);
  while (await prisma.clinic.findUnique({ where: { code } })) code = clinicCodeFrom(input.name);

  const pins = WORKSTATIONS.map(w => ({ ...w, pin: input.isDemo ? w.demoPin : randomPin() }));
  const adminHash = await bcrypt.hash(input.adminPassword, 10);
  const pinHashes = await Promise.all(pins.map(p => bcrypt.hash(p.pin, 8)));

  const clinic = await prisma.clinic.create({
    data: {
      name: input.name, slug, code, city: input.city, country: input.country, phone: input.phone,
      email: input.email, isDemo: !!input.isDemo,
      users: {
        create: [
          { email: input.adminEmail.toLowerCase(), password: adminHash, role: 'admin', displayName: input.adminName },
          ...pins.map((p, i) => ({ username: p.username, pin: pinHashes[i], role: p.username, displayName: p.displayName })),
        ],
      },
      catalog: { create: DEFAULT_CATALOG },
    },
    include: { users: true },
  });
  const admin = clinic.users.find(u => u.role === 'admin')!;
  return { clinic, admin, pins: pins.map(p => ({ role: p.username, label: p.displayName, pin: p.pin })) };
}

async function seedDemoData(clinicId: string) {
  const catalog = await prisma.catalogItem.findMany({ where: { clinicId } });
  const priceOf = (name: string) => catalog.find(c => c.name === name)?.price ?? 0;
  let n = 0;
  for (const p of DEMO_PATIENTS) {
    n++;
    const createdAt = new Date(Date.now() - ((p as any).paidDaysAgo ?? 0) * 86400000 - n * 600000);
    const patient = await prisma.patient.create({
      data: {
        clinicId, fileNumber: `P-${String(n).padStart(6, '0')}`, firstName: p.firstName, lastName: p.lastName,
        age: p.age, gender: p.gender, phone: p.phone, status: p.status, emergencyContact: 'Famille — +000 00 00 00',
        vitals: (p as any).vitals ? { ...(p as any).vitals, nurseName: 'Soins Infirmiers', timestamp: createdAt.toISOString() } : undefined,
        bedNumber: (p as any).bedNumber, hospitalizedAt: p.status === 'HOSPITALIZED' ? new Date(Date.now() - 2 * 86400000) : undefined,
        createdAt,
      },
    });
    if ((p as any).consultation) {
      await prisma.treatment.create({ data: { clinicId, patientId: patient.id, type: 'CONSULTATION', status: 'completed', authorName: 'Dr. Démo', ...(p as any).consultation } });
      await prisma.invoice.create({ data: { clinicId, patientId: patient.id, status: 'pending', service: 'Consultation Générale', amount: priceOf('Consultation Générale') } });
    }
    if ((p as any).pendingInvoice) {
      await prisma.treatment.create({ data: { clinicId, patientId: patient.id, type: 'CONSULTATION', status: 'completed', authorName: 'Dr. Démo', diagnosis: 'Infection urinaire non compliquée', prescriptions: 'Analyse Urine, Amoxicilline 500mg' } });
      await prisma.invoice.create({ data: { clinicId, patientId: patient.id, status: 'pending', service: 'Consultation Générale, Analyse Urine, Amoxicilline 500mg', amount: (p as any).pendingInvoice } });
    }
    if ((p as any).paid) {
      await prisma.treatment.create({ data: { clinicId, patientId: patient.id, type: 'CONSULTATION', status: 'completed', authorName: 'Dr. Démo', diagnosis: 'Consultation de suivi', prescriptions: 'Consultation Générale', createdAt } });
      await prisma.invoice.create({ data: { clinicId, patientId: patient.id, status: 'paid', service: 'Prestations cliniques', amount: (p as any).paid, createdAt, paidAt: createdAt } });
    }
  }
}

/** Historique fictif étalé sur 14 jours pour que les courbes de la démo soient crédibles. */
async function seedDemoHistory(clinicId: string) {
  const firsts = ['Adjoua', 'Kwame', 'Salif', 'Dieudonné', 'Rokia', 'Edem', 'Brice', 'Mame', 'Séraphin', 'Habibou', 'Judith', 'Ousmane', 'Clarisse', 'Tidiane', 'Prisca', 'Moïse', 'Awa', 'Bakary'];
  const lasts = ['Konan', 'Atta', 'Sidibé', 'Houngbo', 'Ndiaye', 'Gbedemah', 'Tano', 'Faye', 'Sanvee', 'Diop', 'Mensah', 'Koné', 'Aka', 'Soro', 'Amouzou', 'Bamba', 'Sy', 'Yapi'];
  const amounts = [5000, 7000, 9500, 12000, 15500, 8000, 21000, 6500, 18000, 11000, 25500, 7500];
  const methods = ['Espèces', 'Espèces', 'Orange Money', 'Wave', 'MTN MoMo', 'Espèces'];
  let n = 100;
  const patients: Prisma.PatientCreateManyInput[] = [];
  const treatments: Prisma.TreatmentCreateManyInput[] = [];
  const invoices: Prisma.InvoiceCreateManyInput[] = [];
  for (let day = 13; day >= 0; day--) {
    const count = [3, 5, 4, 6, 2, 5, 7, 4, 6, 8, 5, 6, 9, 7][13 - day];
    for (let k = 0; k < count; k++) {
      n++;
      const at = new Date(Date.now() - day * 86400000 - (k * 47 + 20) * 60000);
      const id = crypto.randomUUID();
      patients.push({ id, clinicId, fileNumber: `P-${String(n).padStart(6, '0')}`, firstName: firsts[(n * 7) % firsts.length], lastName: lasts[(n * 11) % lasts.length],
        age: 6 + ((n * 13) % 70), gender: n % 2 ? 'F' : 'M', status: 'DISCHARGED', createdAt: at });
      treatments.push({ clinicId, patientId: id, type: n % 4 === 0 ? 'LAB_RESULT' : 'CONSULTATION', status: 'completed', authorName: 'Dr. Démo', diagnosis: 'Consultation de suivi', createdAt: at });
      invoices.push({ clinicId, patientId: id, status: 'paid', service: 'Prestations cliniques', amount: amounts[(n * 5) % amounts.length], paymentMethod: methods[n % methods.length], createdAt: at, paidAt: at });
    }
  }
  await prisma.patient.createMany({ data: patients });
  await prisma.treatment.createMany({ data: treatments });
  await prisma.invoice.createMany({ data: invoices });
}

async function cleanupExpiredDemos() {
  const cutoff = new Date(Date.now() - DEMO_TTL_DAYS * 86400000);
  try { await prisma.clinic.deleteMany({ where: { isDemo: true, createdAt: { lt: cutoff } } }); }
  catch (e) { console.error('demo cleanup failed', e); }
}

// ---------------------------------------------------------------------------
// Statistiques
// ---------------------------------------------------------------------------

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

async function computeStats(clinicId: string) {
  const now = new Date();
  const start14 = new Date(now); start14.setUTCHours(0, 0, 0, 0); start14.setUTCDate(start14.getUTCDate() - 13);
  const since30 = new Date(now.getTime() - 30 * 86400000);

  const [totalPatients, statusGroups, paidAgg, pendingAgg, recentPaid, recentPatients, treatmentGroups, catalog, activeTreatments] = await Promise.all([
    prisma.patient.count({ where: { clinicId } }),
    prisma.patient.groupBy({ by: ['status'], where: { clinicId }, _count: { _all: true } }),
    prisma.invoice.aggregate({ where: { clinicId, status: 'paid' }, _sum: { amount: true } }),
    prisma.invoice.aggregate({ where: { clinicId, status: 'pending' }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.invoice.findMany({ where: { clinicId, status: 'paid', OR: [{ paidAt: { gte: start14 } }, { paidAt: null, updatedAt: { gte: start14 } }] }, select: { amount: true, paidAt: true, updatedAt: true } }),
    prisma.patient.findMany({ where: { clinicId, createdAt: { gte: start14 } }, select: { createdAt: true } }),
    prisma.treatment.groupBy({ by: ['type'], where: { clinicId, createdAt: { gte: since30 } }, _count: { _all: true } }),
    prisma.catalogItem.findMany({ where: { clinicId }, select: { stock: true, minStock: true } }),
    prisma.patient.count({ where: { clinicId, status: { notIn: ['DISCHARGED', 'ARCHIVED'] } } }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(start14); d.setUTCDate(d.getUTCDate() + i); return d; });
  const series = days.map(d => ({ key: dayKey(d), day: d.toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'UTC' }), patients: 0, revenue: 0 }));
  const idx = new Map(series.map((s, i) => [s.key, i]));
  for (const inv of recentPaid) { const i = idx.get(dayKey(inv.paidAt ?? inv.updatedAt)); if (i !== undefined) series[i].revenue += inv.amount; }
  for (const p of recentPatients) { const i = idx.get(dayKey(p.createdAt)); if (i !== undefined) series[i].patients++; }

  const last7 = series.slice(7), prev7 = series.slice(0, 7);
  const sum = (a: typeof series, k: 'patients' | 'revenue') => a.reduce((s, x) => s + x[k], 0);
  const trend = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 100));

  return {
    totalPatients,
    activePatients: activeTreatments,
    totalRevenue: paidAgg._sum.amount ?? 0,
    pendingAmount: pendingAgg._sum.amount ?? 0,
    pendingInvoices: pendingAgg._count._all,
    lowStock: catalog.filter(c => c.stock <= c.minStock).length,
    revenue7: sum(last7, 'revenue'), revenueTrend: trend(sum(last7, 'revenue'), sum(prev7, 'revenue')),
    patients7: sum(last7, 'patients'), patientsTrend: trend(sum(last7, 'patients'), sum(prev7, 'patients')),
    dailyStats: last7,
    byStatus: Object.fromEntries(statusGroups.map(s => [s.status ?? 'NONE', s._count._all])),
    byTreatment30: Object.fromEntries(treatmentGroups.map(t => [t.type, t._count._all])),
  };
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
    if (process.env.APP_URL) {
      res.setHeader('Access-Control-Allow-Origin', process.env.APP_URL);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
    }
    next();
  });

  // Les navigateurs réclament /favicon.ico par défaut : on pointe vers l'icône SVG (évite une 404 dans la console)
  app.get('/favicon.ico', (_req, res) => res.redirect(301, '/favicon.svg'));

  const api = express.Router();

  // ------------------------------- Public ---------------------------------

  api.get('/health', ah(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, time: new Date().toISOString() });
  }));

  /** Infos publiques d'une clinique (affichées sur le poste avant connexion). */
  api.get('/public/clinic/:code', ah(async (req, res) => {
    const code = String(req.params.code).toUpperCase().trim();
    const c = await prisma.clinic.findUnique({ where: { code } });
    if (!c) throw new HttpError(404, 'Code clinique inconnu');
    res.json({ name: c.name, code: c.code, city: c.city, country: c.country, isDemo: c.isDemo });
  }));

  /** Inscription d'une nouvelle clinique (crée l'admin + 10 postes avec PIN aléatoires). */
  api.post('/auth/register', ah(async (req, res) => {
    await rateLimit(req, 'register', 5, 3600);
    const name = str(req.body.clinicName, 120);
    const adminName = str(req.body.adminName, 120);
    const email = str(req.body.email, 200)?.toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!name || name.length < 3) throw new HttpError(400, 'Nom de clinique requis (3 caractères min.)');
    if (!adminName) throw new HttpError(400, 'Nom du responsable requis');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'E-mail invalide');
    { const pw = passwordProblem(password); if (pw) throw new HttpError(400, pw); }
    if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, 'Un compte existe déjà avec cet e-mail');

    const { clinic, admin, pins } = await createClinic({
      name, city: str(req.body.city, 80), country: str(req.body.country, 80), phone: str(req.body.phone, 40), email,
      adminName, adminEmail: email, adminPassword: password,
    });
    await audit({ clinicId: clinic.id, userId: admin.id, name: adminName }, 'CLINIC_CREATED', 'Clinic', clinic.id, name);
    res.status(201).json({ token: sign(admin), user: publicUser(admin), clinic: publicClinic(clinic), pins });
  }));

  /** Bac à sable de démonstration : clinique fictive pré-remplie, supprimée après 7 jours. */
  api.post('/auth/demo', ah(async (req, res) => {
    await rateLimit(req, 'demo', 8, 3600);
    await cleanupExpiredDemos();
    const active = await prisma.clinic.count({ where: { isDemo: true } });
    if (active >= MAX_ACTIVE_DEMOS) throw new HttpError(503, 'Trop de démos actives, réessayez plus tard');
    const tag = randomCode(4);
    const { clinic, admin, pins } = await createClinic({
      name: `Clinique Démo ${tag}`, city: 'Lomé', country: 'Togo', isDemo: true,
      adminName: 'Directeur (Démo)', adminEmail: `demo-${tag.toLowerCase()}-${Date.now()}@demo.clinicflow.local`,
      adminPassword: crypto.randomBytes(16).toString('hex'),
    });
    await seedDemoData(clinic.id);
    await seedDemoHistory(clinic.id);
    res.status(201).json({ token: sign(admin), user: publicUser(admin), clinic: publicClinic(clinic), pins });
  }));

  async function checkLock(user: { id: string; lockedUntil: Date | null }) {
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const min = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new HttpError(429, `Trop de tentatives. Réessayez dans ${min} min.`);
    }
  }
  async function registerFailure(user: { id: string; failedAttempts: number }) {
    const failed = user.failedAttempts + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: failed >= MAX_FAILED ? { failedAttempts: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) } : { failedAttempts: failed },
    });
  }
  async function registerSuccess(userId: string) {
    await prisma.user.update({ where: { id: userId }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });
  }

  api.post('/auth/admin-login', ah(async (req, res) => {
    await rateLimit(req, 'login', 40, 600);
    const email = str(req.body.email, 200)?.toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = email ? await prisma.user.findUnique({ where: { email }, include: { clinic: true } }) : null;
    if (!user || user.role !== 'admin' || !user.password) throw new HttpError(401, 'Identifiants invalides');
    await checkLock(user);
    if (!(await bcrypt.compare(password, user.password))) { await registerFailure(user); throw new HttpError(401, 'Identifiants invalides'); }
    await registerSuccess(user.id);
    await audit({ clinicId: user.clinicId, userId: user.id, name: user.displayName || 'admin' }, 'LOGIN', 'User', user.id, 'admin');
    res.json({ token: sign(user), user: publicUser(user), clinic: publicClinic(user.clinic) });
  }));

  /** Demande de réinitialisation : répond toujours pareil (ne révèle pas si l'e-mail existe). */
  api.post('/auth/forgot', ah(async (req, res) => {
    await rateLimit(req, 'forgot', 5, 3600);
    const email = str(req.body.email, 200)?.toLowerCase();
    const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
    if (user && user.role === 'admin') {
      const token = crypto.randomBytes(32).toString('hex');
      await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: crypto.createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3600000) } });
      const base = process.env.APP_URL || `https://${req.headers.host}`;
      const link = `${base}/reinitialiser?token=${token}`;
      await sendMail(user.email!, 'Réinitialisation de votre mot de passe ClinicFlow',
        `<p>Bonjour,</p><p>Pour choisir un nouveau mot de passe, cliquez sur ce lien (valable 1 heure) :</p><p><a href="${link}">${link}</a></p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`);
    }
    res.json({ ok: true });
  }));

  api.post('/auth/reset', ah(async (req, res) => {
    await rateLimit(req, 'reset', 10, 3600);
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const pw = passwordProblem(password); if (pw) throw new HttpError(400, pw);
    const rec = await prisma.passwordReset.findUnique({ where: { tokenHash: crypto.createHash('sha256').update(token).digest('hex') } });
    if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw new HttpError(400, 'Lien invalide ou expiré. Refaites une demande.');
    await prisma.$transaction([
      prisma.user.update({ where: { id: rec.userId }, data: { password: await bcrypt.hash(password, 10), failedAttempts: 0, lockedUntil: null } }),
      prisma.passwordReset.update({ where: { id: rec.id }, data: { usedAt: new Date() } }),
    ]);
    res.json({ ok: true });
  }));

  api.post('/auth/pin-login', ah(async (req, res) => {
    await rateLimit(req, 'login', 40, 600);
    const code = str(req.body.clinicCode, 20)?.toUpperCase();
    const username = str(req.body.username, 60);
    const pin = typeof req.body.pin === 'string' ? req.body.pin : '';
    if (!code || !username || !/^\d{4,6}$/.test(pin)) throw new HttpError(400, 'Code clinique, poste et PIN requis');
    const clinic = await prisma.clinic.findUnique({ where: { code } });
    if (!clinic) throw new HttpError(404, 'Code clinique inconnu');
    const user = await prisma.user.findUnique({ where: { clinicId_username: { clinicId: clinic.id, username } } });
    if (!user || !user.pin) throw new HttpError(401, 'PIN invalide');
    await checkLock(user);
    if (!(await bcrypt.compare(pin, user.pin))) { await registerFailure(user); throw new HttpError(401, 'PIN invalide'); }
    await registerSuccess(user.id);
    await audit({ clinicId: clinic.id, userId: user.id, name: user.displayName || username }, 'LOGIN', 'User', user.id, 'pin');
    res.json({ token: sign(user), user: publicUser(user), clinic: publicClinic(clinic) });
  }));

  // ------------------------------ Protégé ---------------------------------

  api.use(requireAuth);

  /**
   * Idempotence : le client joint un en-tête Idempotency-Key à chaque action écrite en différé.
   * Si la clé a déjà été traitée avec succès, on répond OK sans rejouer l'action (pas de double encaissement,
   * pas de double décompte de stock). La clé n'est mémorisée qu'après un succès.
   */
  api.use((req: Request, res: Response, next: NextFunction) => {
    const raw = req.header('idempotency-key');
    if (!raw || !['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) return next();
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(raw)) return next(new HttpError(400, "Clé d'idempotence invalide"));
    const key = `${(req as AReq).auth.clinicId}:${raw}`;
    prisma.idempotencyKey.findUnique({ where: { key } }).then(existing => {
      if (existing) return res.status(200).json({ replayed: true });
      res.on('finish', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          prisma.idempotencyKey.create({ data: { key } }).catch(() => {});
          // ménage opportuniste : on garde les clés 7 jours
          if (Math.random() < 0.02) prisma.idempotencyKey.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 86400000) } } }).catch(() => {});
        }
      });
      next();
    }).catch(next);
  });

  api.get('/auth/me', ah(async (req: AReq, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.auth.userId }, include: { clinic: true } });
    res.json({ user: publicUser(user), clinic: publicClinic(user!.clinic), platformAdmin: !!user?.email && PLATFORM_ADMINS.includes(user.email.toLowerCase()) });
  }));

  // ----- Clinique -----
  api.get('/clinic', ah(async (req: AReq, res) => {
    res.json(publicClinic(await prisma.clinic.findUnique({ where: { id: req.auth.clinicId } })));
  }));

  api.put('/clinic', allow(), ah(async (req: AReq, res) => {
    const data: any = pick(req.body, ['name', 'city', 'country', 'phone', 'email', 'currency', 'bedCount']);
    for (const k of ['name', 'city', 'country', 'phone', 'email', 'currency']) if (data[k] !== undefined) data[k] = str(data[k], 120);
    if (data.name !== undefined && (!data.name || data.name.length < 3)) throw new HttpError(400, 'Nom invalide');
    if (data.bedCount !== undefined) {
      data.bedCount = parseInt(data.bedCount, 10);
      if (!Number.isFinite(data.bedCount) || data.bedCount < 0 || data.bedCount > 500) throw new HttpError(400, 'Nombre de lits invalide (0–500)');
    }
    const c = await prisma.clinic.update({ where: { id: req.auth.clinicId }, data });
    await audit(req.auth, 'CLINIC_UPDATED', 'Clinic', c.id, JSON.stringify(data));
    res.json(publicClinic(c));
  }));

  // ----- Statistiques -----
  api.get('/stats', allow('accounting'), ah(async (req: AReq, res) => {
    res.json(await computeStats(req.auth.clinicId));
  }));

  // ----- Personnel -----
  api.get('/users', allow(), ah(async (req: AReq, res) => {
    const users = await prisma.user.findMany({ where: { clinicId: req.auth.clinicId }, orderBy: [{ role: 'asc' }, { createdAt: 'asc' }] });
    res.json(users.map(u => ({ ...publicUser(u), hasPin: !!u.pin, lastLoginAt: u.lastLoginAt, locked: !!(u.lockedUntil && u.lockedUntil > new Date()), createdAt: u.createdAt })));
  }));

  api.post('/users', allow(), ah(async (req: AReq, res) => {
    const role = str(req.body.role, 30) as Role;
    if (!ROLES.includes(role)) throw new HttpError(400, 'Rôle invalide');
    const displayName = str(req.body.displayName, 120);
    if (role === 'admin') {
      const email = str(req.body.email, 200)?.toLowerCase();
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'E-mail invalide');
      { const pw = passwordProblem(password); if (pw) throw new HttpError(400, pw); }
      const u = await prisma.user.create({ data: { clinicId: req.auth.clinicId, email, password: await bcrypt.hash(password, 10), role, displayName: displayName || email.split('@')[0] } });
      await audit(req.auth, 'USER_CREATED', 'User', u.id, `admin ${email}`);
      return res.status(201).json(publicUser(u));
    }
    const username = str(req.body.username, 60)?.toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    if (!username) throw new HttpError(400, 'Identifiant requis');
    const pin = typeof req.body.pin === 'string' && req.body.pin ? req.body.pin : randomPin();
    if (!/^\d{4}$/.test(pin)) throw new HttpError(400, 'Le PIN doit contenir exactement 4 chiffres');
    const u = await prisma.user.create({ data: { clinicId: req.auth.clinicId, username, pin: await bcrypt.hash(pin, 8), role, displayName: displayName || username } });
    await audit(req.auth, 'USER_CREATED', 'User', u.id, `${role} ${username}`);
    res.status(201).json({ ...publicUser(u), pin });
  }));

  /** Réinitialise le PIN d'un poste et renvoie le nouveau PIN (affiché une seule fois). */
  api.post('/users/:id/reset-pin', allow(), ah(async (req: AReq, res) => {
    const target = await prisma.user.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!target || target.role === 'admin') throw new HttpError(404, 'Poste introuvable');
    const pin = typeof req.body?.pin === 'string' && req.body.pin ? req.body.pin : randomPin();
    if (!/^\d{4}$/.test(pin)) throw new HttpError(400, 'Le PIN doit contenir exactement 4 chiffres');
    await prisma.user.update({ where: { id: target.id }, data: { pin: await bcrypt.hash(pin, 8), failedAttempts: 0, lockedUntil: null } });
    await audit(req.auth, 'PIN_RESET', 'User', target.id, target.username || '');
    res.json({ id: target.id, pin });
  }));

  api.delete('/users/:id', allow(), ah(async (req: AReq, res) => {
    const target = await prisma.user.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!target) throw new HttpError(404, 'Utilisateur introuvable');
    if (target.id === req.auth.userId) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte');
    if (target.role === 'admin') {
      const admins = await prisma.user.count({ where: { clinicId: req.auth.clinicId, role: 'admin' } });
      if (admins <= 1) throw new HttpError(400, 'Impossible de supprimer le dernier administrateur');
    }
    await prisma.user.delete({ where: { id: target.id } });
    await audit(req.auth, 'USER_DELETED', 'User', target.id, target.username || target.email || '');
    res.json({ success: true });
  }));

  // ----- Catalogue / Stocks -----
  api.get('/catalog', ah(async (req: AReq, res) => {
    res.json(await prisma.catalogItem.findMany({ where: { clinicId: req.auth.clinicId }, orderBy: [{ category: 'asc' }, { name: 'asc' }] }));
  }));

  function catalogData(body: any, partial: boolean) {
    const d: any = {};
    if (body.name !== undefined || !partial) { d.name = str(body.name, 120); if (!d.name) throw new HttpError(400, 'Nom requis'); }
    if (body.category !== undefined) d.category = str(body.category, 40);
    for (const [k, parse] of [['price', parseFloat], ['stock', (v: any) => parseInt(v, 10)], ['minStock', (v: any) => parseInt(v, 10)]] as const) {
      if (body[k] !== undefined && body[k] !== '') {
        const n = (parse as any)(body[k]);
        if (!Number.isFinite(n) || n < 0) throw new HttpError(400, `Valeur invalide pour ${k}`);
        d[k] = n;
      }
    }
    if (!partial && d.price === undefined) throw new HttpError(400, 'Prix requis');
    return d;
  }

  api.post('/catalog', allow('pharmacy'), ah(async (req: AReq, res) => {
    const item = await prisma.catalogItem.create({ data: { ...catalogData(req.body, false), clinicId: req.auth.clinicId } });
    await audit(req.auth, 'CATALOG_CREATED', 'CatalogItem', item.id, item.name);
    res.status(201).json(item);
  }));

  api.put('/catalog/:id', allow('pharmacy', 'cashier', 'accounting'), ah(async (req: AReq, res) => {
    const data = catalogData(req.body, true);
    const r = await prisma.catalogItem.updateMany({ where: { id: req.params.id, clinicId: req.auth.clinicId }, data });
    if (!r.count) throw new HttpError(404, 'Article introuvable');
    await audit(req.auth, 'CATALOG_UPDATED', 'CatalogItem', req.params.id, JSON.stringify(data));
    res.json(await prisma.catalogItem.findUnique({ where: { id: req.params.id } }));
  }));

  api.delete('/catalog/:id', allow(), ah(async (req: AReq, res) => {
    const r = await prisma.catalogItem.deleteMany({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!r.count) throw new HttpError(404, 'Article introuvable');
    res.json({ success: true });
  }));

  // ----- Patients -----
  const PATIENT_FIELDS = ['firstName', 'lastName', 'age', 'gender', 'birthDate', 'phone', 'address', 'bloodGroup', 'allergies',
    'insuranceId', 'emergencyContact', 'status', 'vitals', 'assignedNurseId', 'assignedDoctorId', 'bedNumber'];

  function sanitizePatient(body: any, partial: boolean) {
    const d: any = pick(body, PATIENT_FIELDS);
    for (const k of ['firstName', 'lastName', 'gender', 'phone', 'address', 'bloodGroup', 'allergies', 'insuranceId', 'emergencyContact', 'assignedNurseId', 'assignedDoctorId']) {
      if (d[k] !== undefined) d[k] = d[k] === null ? null : str(d[k], k === 'allergies' || k === 'address' ? 500 : 120);
    }
    if (!partial && (!d.firstName || !d.lastName)) throw new HttpError(400, 'Nom et prénom requis');
    if (d.age !== undefined && d.age !== null) {
      d.age = parseInt(d.age, 10);
      if (!Number.isFinite(d.age) || d.age < 0 || d.age > 130) throw new HttpError(400, 'Âge invalide');
    }
    if (d.bedNumber !== undefined && d.bedNumber !== null) d.bedNumber = parseInt(d.bedNumber, 10) || null;
    if (d.birthDate) d.birthDate = new Date(d.birthDate);
    if (d.status !== undefined && !STATUSES.includes(d.status)) throw new HttpError(400, 'Statut invalide');
    if (d.vitals !== undefined && (typeof d.vitals !== 'object' || JSON.stringify(d.vitals).length > 4000)) throw new HttpError(400, 'Constantes invalides');
    return d;
  }

  const patientInclude = {
    treatments: { orderBy: { createdAt: 'desc' as const } },
    invoices: { orderBy: { createdAt: 'desc' as const } },
  };

  api.get('/patients', ah(async (req: AReq, res) => {
    const where: Prisma.PatientWhereInput = { clinicId: req.auth.clinicId };
    const status = str(req.query.status, 300);
    if (status) where.status = { in: status.split(',').map(s => s.trim()) };
    const q = str(req.query.q, 80);
    if (q) where.OR = [
      { firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q } }, { fileNumber: { contains: q, mode: 'insensitive' } },
    ];
    const limit = Math.min(parseInt(String(req.query.limit || '500'), 10) || 500, 1000);
    const lite = req.query.lite === '1';
    res.json(await prisma.patient.findMany({
      where, orderBy: { createdAt: 'desc' }, take: limit,
      include: lite ? undefined : patientInclude,
    }));
  }));

  api.get('/patients/:id', ah(async (req: AReq, res) => {
    const p = await prisma.patient.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId }, include: patientInclude });
    if (!p) throw new HttpError(404, 'Patient introuvable');
    res.json(p);
  }));

  async function nextFileNumber(clinicId: string) {
    const count = await prisma.patient.count({ where: { clinicId } });
    return `P-${String(count + 1).padStart(6, '0')}`;
  }

  api.post('/patients', allow('reception'), ah(async (req: AReq, res) => {
    const data = sanitizePatient(req.body, false);
    data.status = data.status || 'RECEPTION';
    // Création en différé : l'appareil fournit l'identifiant, ce qui permet d'enchaîner d'autres actions avant la synchronisation
    const clientId = typeof req.body.id === 'string' && CLIENT_ID.test(req.body.id) ? req.body.id : undefined;
    if (clientId) {
      const existing = await prisma.patient.findUnique({ where: { id: clientId } });
      if (existing) {
        if (existing.clinicId !== req.auth.clinicId) throw new HttpError(409, 'Identifiant déjà utilisé');
        return res.status(200).json(existing); // reprise d'une création déjà enregistrée
      }
    }
    const createdAt = clientTime(req);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const p = await prisma.patient.create({
          data: { ...data, ...(clientId ? { id: clientId } : {}), createdAt, clinicId: req.auth.clinicId, createdById: req.auth.userId, fileNumber: await nextFileNumber(req.auth.clinicId) + (attempt ? `-${randomCode(2)}` : '') },
        });
        await audit(req.auth, 'PATIENT_CREATED', 'Patient', p.id, `${p.firstName} ${p.lastName}`);
        return res.status(201).json(p);
      } catch (e: any) {
        if (e?.code !== 'P2002') throw e;
      }
    }
    throw new HttpError(409, 'Conflit de numéro de dossier, réessayez');
  }));

  api.put('/patients/:id', ah(async (req: AReq, res) => {
    const current = await prisma.patient.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!current) throw new HttpError(404, 'Patient introuvable');
    const data = sanitizePatient(req.body, true);

    // Règles de flux métier appliquées côté serveur
    if (data.status === 'HOSPITALIZED' && current.status !== 'HOSPITALIZED') {
      data.hospitalizedAt = new Date();
      if (!data.bedNumber) {
        const clinic = await prisma.clinic.findUnique({ where: { id: req.auth.clinicId } });
        const taken = new Set((await prisma.patient.findMany({ where: { clinicId: req.auth.clinicId, status: 'HOSPITALIZED' }, select: { bedNumber: true } })).map(p => p.bedNumber));
        for (let b = 1; b <= (clinic?.bedCount ?? 20); b++) if (!taken.has(b)) { data.bedNumber = b; break; }
      }
    }
    let nightsInvoice: { amount: number; nights: number } | null = null;
    if (current.status === 'HOSPITALIZED' && data.status && data.status !== 'HOSPITALIZED') {
      const nights = Math.max(1, Math.ceil((Date.now() - (current.hospitalizedAt ?? current.updatedAt).getTime()) / 86400000));
      const item = await prisma.catalogItem.findFirst({ where: { clinicId: req.auth.clinicId, category: 'hospitalisation' } });
      if (item && item.price > 0) nightsInvoice = { amount: item.price * nights, nights };
      data.bedNumber = null;
    }

    const p = await prisma.patient.update({ where: { id: current.id }, data });
    if (nightsInvoice) {
      await prisma.invoice.create({ data: { clinicId: req.auth.clinicId, patientId: p.id, status: 'pending', amount: nightsInvoice.amount, service: `Hospitalisation — ${nightsInvoice.nights} nuit(s)` } });
    }
    if (data.status && data.status !== current.status) await audit(req.auth, 'PATIENT_MOVED', 'Patient', p.id, `${current.status} → ${data.status}`);
    res.json(p);
  }));

  /** Délivrance pharmacie : décrémente les stocks de façon atomique et oriente vers la caisse. */
  api.post('/patients/:id/dispense', allow('pharmacy'), ah(async (req: AReq, res) => {
    const patient = await prisma.patient.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!patient) throw new HttpError(404, 'Patient introuvable');
    // `bill: true` uniquement pour les articles ajoutés par la pharmacie : ceux prescrits ont déjà été facturés par le médecin.
    const items: { catalogItemId: string; qty: number; bill?: boolean }[] = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];
    const lines: string[] = [];
    let billable = 0;
    await prisma.$transaction(async tx => {
      for (const it of items) {
        const qty = Math.max(0, Math.min(1000, parseInt(String(it.qty), 10) || 0));
        if (!qty) continue;
        const item = await tx.catalogItem.findFirst({ where: { id: String(it.catalogItemId), clinicId: req.auth.clinicId } });
        if (!item) continue;
        if (item.stock < qty) throw new HttpError(409, `Stock insuffisant pour ${item.name} (${item.stock} restant)`);
        await tx.catalogItem.update({ where: { id: item.id }, data: { stock: { decrement: qty } } });
        lines.push(`${item.name} × ${qty}`);
        if (it.bill === true) billable += item.price * qty;
      }
      await tx.treatment.create({ data: { clinicId: req.auth.clinicId, patientId: patient.id, type: 'PHARMACY_DISPENSE', status: 'completed', description: lines.length ? `Délivré : ${lines.join(', ')}` : 'Aucun médicament délivré', authorName: req.auth.name } });
      if (billable > 0) await tx.invoice.create({ data: { clinicId: req.auth.clinicId, patientId: patient.id, status: 'pending', amount: billable, service: `Pharmacie : ${lines.join(', ')}` } });
      await tx.patient.update({ where: { id: patient.id }, data: { status: 'CASHIER_WAITING' } });
    });
    await audit(req.auth, 'PHARMACY_DISPENSE', 'Patient', patient.id, lines.join(', '));
    res.json({ success: true, dispensed: lines });
  }));

  // ----- Traitements / comptes rendus -----
  api.post('/treatments', ah(async (req: AReq, res) => {
    const d: any = pick(req.body, ['patientId', 'type', 'status', 'description', 'symptoms', 'diagnosis', 'prescriptions']);
    const patient = await prisma.patient.findFirst({ where: { id: String(d.patientId || ''), clinicId: req.auth.clinicId } });
    if (!patient) throw new HttpError(404, 'Patient introuvable');
    const t = await prisma.treatment.create({
      data: {
        createdAt: clientTime(req), clinicId: req.auth.clinicId, patientId: patient.id, authorName: req.auth.name,
        type: str(d.type, 40) || 'NOTE', status: str(d.status, 20) || 'completed',
        description: str(d.description, 4000), symptoms: str(d.symptoms, 2000), diagnosis: str(d.diagnosis, 2000), prescriptions: str(d.prescriptions, 2000),
      },
    });
    await audit(req.auth, 'TREATMENT_CREATED', 'Treatment', t.id, `${t.type} — ${patient.firstName} ${patient.lastName}`);
    res.status(201).json(t);
  }));

  api.get('/treatments', ah(async (req: AReq, res) => {
    const where: Prisma.TreatmentWhereInput = { clinicId: req.auth.clinicId };
    const type = str(req.query.type, 200);
    if (type) where.type = { in: type.split(',') };
    if (req.query.since) where.createdAt = { gte: new Date(String(req.query.since)) };
    res.json(await prisma.treatment.findMany({ where, include: { patient: { select: { id: true, firstName: true, lastName: true, fileNumber: true } } }, orderBy: { createdAt: 'desc' }, take: 500 }));
  }));

  // ----- Factures -----
  api.post('/invoices', allow('doctor', 'cashier', 'surgery', 'hospitalization', 'pharmacy', 'lab', 'radiology'), ah(async (req: AReq, res) => {
    const patient = await prisma.patient.findFirst({ where: { id: String(req.body.patientId || ''), clinicId: req.auth.clinicId } });
    if (!patient) throw new HttpError(404, 'Patient introuvable');
    const amount = parseFloat(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) throw new HttpError(400, 'Montant invalide');
    const inv = await prisma.invoice.create({ data: { createdAt: clientTime(req), clinicId: req.auth.clinicId, patientId: patient.id, amount, status: 'pending', service: str(req.body.service, 500) } });
    await audit(req.auth, 'INVOICE_CREATED', 'Invoice', inv.id, `${amount}`);
    res.status(201).json(inv);
  }));

  api.get('/invoices', ah(async (req: AReq, res) => {
    const where: Prisma.InvoiceWhereInput = { clinicId: req.auth.clinicId };
    const status = str(req.query.status, 60);
    if (status) where.status = { in: status.split(',') };
    res.json(await prisma.invoice.findMany({ where, include: { patient: { select: { id: true, firstName: true, lastName: true, fileNumber: true, status: true } } }, orderBy: { createdAt: 'desc' }, take: 1000 }));
  }));

  /** Encaissement : pending → paid (irréversible). Le patient sort seulement s'il attend à la caisse et n'a plus rien à payer. */
  api.post('/invoices/:id/pay', allow('cashier', 'accounting'), ah(async (req: AReq, res) => {
    const inv = await prisma.invoice.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId }, include: { patient: true } });
    if (!inv) throw new HttpError(404, 'Facture introuvable');
    if (inv.status !== 'pending') throw new HttpError(409, 'Cette facture n\'est plus en attente');
    const paid = await prisma.invoice.update({ where: { id: inv.id }, data: { status: 'paid', paidAt: clientTime(req), paymentMethod: PAYMENT_METHODS.includes(req.body?.paymentMethod) ? req.body.paymentMethod : 'Espèces' } });
    const remaining = await prisma.invoice.count({ where: { patientId: inv.patientId, status: 'pending' } });
    let discharged = false;
    if (remaining === 0 && inv.patient.status === 'CASHIER_WAITING') {
      await prisma.patient.update({ where: { id: inv.patientId }, data: { status: 'DISCHARGED' } });
      discharged = true;
    }
    await audit(req.auth, 'INVOICE_PAID', 'Invoice', inv.id, `${inv.amount}`);
    res.json({ invoice: paid, discharged, remaining });
  }));

  api.post('/invoices/:id/cancel', allow('cashier', 'accounting'), ah(async (req: AReq, res) => {
    const r = await prisma.invoice.updateMany({ where: { id: req.params.id, clinicId: req.auth.clinicId, status: 'pending' }, data: { status: 'cancelled' } });
    if (!r.count) throw new HttpError(409, 'Seule une facture en attente peut être annulée');
    await audit(req.auth, 'INVOICE_CANCELLED', 'Invoice', req.params.id, str(req.body?.reason, 300));
    res.json({ success: true });
  }));

  // ----- Partage de dossiers entre cliniques -----
  /** Crée un code de partage à usage unique (expire par défaut sous 72 h). Requiert le consentement du patient. */
  api.post('/patients/:id/share', allow('doctor', 'reception'), ah(async (req: AReq, res) => {
    if (req.body?.consent !== true) throw new HttpError(400, 'Le consentement du patient est obligatoire');
    const patient = await prisma.patient.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!patient) throw new HttpError(404, 'Patient introuvable');
    const hours = Math.min(Math.max(parseInt(req.body?.hours, 10) || 72, 1), 24 * 14);
    let code = `${randomCode(4)}-${randomCode(4)}`;
    while (await prisma.patientShare.findUnique({ where: { code } })) code = `${randomCode(4)}-${randomCode(4)}`;
    const share = await prisma.patientShare.create({
      data: { code, patientId: patient.id, fromClinicId: req.auth.clinicId, createdById: req.auth.userId, createdByName: req.auth.name, consent: true, expiresAt: new Date(Date.now() + hours * 3600000) },
    });
    await audit(req.auth, 'SHARE_CREATED', 'Patient', patient.id, `code ${code}, ${hours}h`);
    res.status(201).json(share);
  }));

  api.get('/shares', allow('doctor', 'reception'), ah(async (req: AReq, res) => {
    res.json(await prisma.patientShare.findMany({
      where: { fromClinicId: req.auth.clinicId }, orderBy: { createdAt: 'desc' }, take: 100,
      include: { patient: { select: { firstName: true, lastName: true, fileNumber: true } } },
    }));
  }));

  api.delete('/shares/:id', allow('doctor', 'reception'), ah(async (req: AReq, res) => {
    const r = await prisma.patientShare.updateMany({ where: { id: req.params.id, fromClinicId: req.auth.clinicId, revokedAt: null, usedAt: null }, data: { revokedAt: new Date() } });
    if (!r.count) throw new HttpError(404, 'Partage introuvable ou déjà utilisé');
    await audit(req.auth, 'SHARE_REVOKED', 'PatientShare', req.params.id);
    res.json({ success: true });
  }));

  async function findValidShare(rawCode: string, importerClinicId: string) {
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2');
    const share = await prisma.patientShare.findUnique({
      where: { code },
      include: { fromClinic: { select: { name: true, city: true } }, patient: { include: { treatments: { orderBy: { createdAt: 'asc' } } } } },
    });
    if (!share || share.revokedAt || share.usedAt || share.expiresAt < new Date()) throw new HttpError(404, 'Code invalide, expiré ou déjà utilisé');
    if (share.fromClinicId === importerClinicId) throw new HttpError(400, 'Ce dossier appartient déjà à votre clinique');
    return share;
  }

  api.get('/shares/lookup/:code', allow('doctor', 'reception'), ah(async (req: AReq, res) => {
    const s = await findValidShare(String(req.params.code), req.auth.clinicId);
    res.json({
      code: s.code, expiresAt: s.expiresAt, fromClinic: s.fromClinic, sharedBy: s.createdByName,
      patient: { firstName: s.patient.firstName, lastName: s.patient.lastName, age: s.patient.age, gender: s.patient.gender, bloodGroup: s.patient.bloodGroup, allergies: s.patient.allergies, entries: s.patient.treatments.length },
    });
  }));

  api.post('/shares/import/:code', allow('doctor', 'reception'), ah(async (req: AReq, res) => {
    const s = await findValidShare(String(req.params.code), req.auth.clinicId);
    const src = s.patient;
    const importer = await prisma.clinic.findUnique({ where: { id: req.auth.clinicId } });
    const origin = `${s.fromClinic.name}${s.fromClinic.city ? ` (${s.fromClinic.city})` : ''}`;
    const created = await prisma.$transaction(async tx => {
      const used = await tx.patientShare.updateMany({ where: { id: s.id, usedAt: null }, data: { usedAt: new Date(), usedByClinicName: importer?.name } });
      if (!used.count) throw new HttpError(409, 'Ce code vient d\'être utilisé');
      const count = await tx.patient.count({ where: { clinicId: req.auth.clinicId } });
      const p = await tx.patient.create({
        data: {
          clinicId: req.auth.clinicId, fileNumber: `P-${String(count + 1).padStart(6, '0')}-I${randomCode(2)}`, createdById: req.auth.userId,
          firstName: src.firstName, lastName: src.lastName, age: src.age, gender: src.gender, birthDate: src.birthDate,
          phone: src.phone, address: src.address, bloodGroup: src.bloodGroup, allergies: src.allergies,
          emergencyContact: src.emergencyContact, vitals: src.vitals ?? undefined, status: 'ARCHIVED', importedFrom: origin,
        },
      });
      for (const t of src.treatments) {
        await tx.treatment.create({
          data: { clinicId: req.auth.clinicId, patientId: p.id, type: t.type, status: t.status, description: t.description, symptoms: t.symptoms,
            diagnosis: t.diagnosis, prescriptions: t.prescriptions, authorName: `${t.authorName || ''} — ${origin}`.trim(), createdAt: t.createdAt },
        });
      }
      return p;
    });
    await audit(req.auth, 'SHARE_IMPORTED', 'Patient', created.id, `depuis ${origin}`);
    await audit({ clinicId: s.fromClinicId, name: importer?.name }, 'SHARE_USED', 'Patient', src.id, `importé par ${importer?.name}`);
    res.status(201).json(created);
  }));

  // ----- Audit, export, plateforme -----
  api.get('/audit', allow(), ah(async (req: AReq, res) => {
    res.json(await prisma.auditLog.findMany({ where: { clinicId: req.auth.clinicId }, orderBy: { createdAt: 'desc' }, take: 200 }));
  }));

  /** Export complet des données de la clinique (portabilité / sauvegarde). */
  api.get('/export', allow(), ah(async (req: AReq, res) => {
    const clinicId = req.auth.clinicId;
    const [clinic, users, patients, treatments, invoices, catalog] = await Promise.all([
      prisma.clinic.findUnique({ where: { id: clinicId } }),
      prisma.user.findMany({ where: { clinicId }, select: { id: true, email: true, username: true, role: true, displayName: true, createdAt: true } }),
      prisma.patient.findMany({ where: { clinicId } }),
      prisma.treatment.findMany({ where: { clinicId } }),
      prisma.invoice.findMany({ where: { clinicId } }),
      prisma.catalogItem.findMany({ where: { clinicId } }),
    ]);
    await audit(req.auth, 'DATA_EXPORTED', 'Clinic', clinicId);
    res.setHeader('Content-Disposition', `attachment; filename="clinicflow-${clinic?.slug}-${dayKey(new Date())}.json"`);
    res.json({ exportedAt: new Date().toISOString(), clinic, users, patients, treatments, invoices, catalog });
  }));

  // ----- Rendez-vous -----
  api.get('/appointments', allow('reception', 'doctor'), ah(async (req: AReq, res) => {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 86400000);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date(Date.now() + 30 * 86400000);
    res.json(await prisma.appointment.findMany({ where: { clinicId: req.auth.clinicId, startsAt: { gte: from, lte: to } }, orderBy: { startsAt: 'asc' }, take: 500 }));
  }));

  api.post('/appointments', allow('reception'), ah(async (req: AReq, res) => {
    const name = str(req.body.name, 120);
    const startsAt = new Date(req.body.startsAt);
    if (!name) throw new HttpError(400, 'Nom du patient requis');
    if (isNaN(startsAt.getTime())) throw new HttpError(400, 'Date et heure invalides');
    const a = await prisma.appointment.create({ data: { clinicId: req.auth.clinicId, name, startsAt, phone: str(req.body.phone, 40), reason: str(req.body.reason, 300) } });
    await audit(req.auth, 'APPOINTMENT_CREATED', 'Appointment', a.id, name);
    res.status(201).json(a);
  }));

  api.put('/appointments/:id', allow('reception'), ah(async (req: AReq, res) => {
    const status = str(req.body.status, 20);
    if (!status || !['scheduled', 'arrived', 'cancelled', 'missed'].includes(status)) throw new HttpError(400, 'Statut invalide');
    const r = await prisma.appointment.updateMany({ where: { id: req.params.id, clinicId: req.auth.clinicId }, data: { status } });
    if (!r.count) throw new HttpError(404, 'Rendez-vous introuvable');
    res.json({ success: true });
  }));

  /** Droit à l'effacement : anonymise l'identité du patient en gardant les chiffres comptables. */
  api.post('/patients/:id/anonymize', allow(), ah(async (req: AReq, res) => {
    const p = await prisma.patient.findFirst({ where: { id: req.params.id, clinicId: req.auth.clinicId } });
    if (!p) throw new HttpError(404, 'Patient introuvable');
    await prisma.$transaction([
      prisma.patient.update({ where: { id: p.id }, data: { firstName: 'Dossier', lastName: 'anonymisé', phone: null, address: null, emergencyContact: null, allergies: null, insuranceId: null, birthDate: null, vitals: Prisma.DbNull, status: 'ARCHIVED' } }),
      prisma.treatment.updateMany({ where: { patientId: p.id }, data: { description: null, symptoms: null, diagnosis: null, prescriptions: null } }),
    ]);
    await audit(req.auth, 'PATIENT_ANONYMIZED', 'Patient', p.id);
    res.json({ success: true });
  }));

  api.get('/platform/clinics', ah(async (req: AReq, res) => {
    if (!req.auth.email || !PLATFORM_ADMINS.includes(req.auth.email.toLowerCase())) throw new HttpError(403, 'Réservé à l\'éditeur de la plateforme');
    const clinics = await prisma.clinic.findMany({
      orderBy: { createdAt: 'desc' }, take: 500,
      include: { _count: { select: { patients: true, users: true, invoices: true } } },
    });
    res.json(clinics.map(c => ({ ...publicClinic(c), counts: c._count })));
  }));

  app.use('/api', api);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Route API inconnue')));

  // ------------------------------ Erreurs ---------------------------------
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' });
    if (err?.code === 'P2002') return res.status(409).json({ error: 'Cette valeur existe déjà (doublon)' });
    if (err?.code === 'P2025') return res.status(404).json({ error: 'Élément introuvable' });
    console.error('Server Error:', err);
    res.status(500).json({ error: 'Erreur serveur. Veuillez réessayer.', ...(process.env.NODE_ENV === 'production' ? {} : { message: err?.message }) });
  });

  return app;
}

const app = createApp();
export default app;
