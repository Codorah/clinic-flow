// Session multi-cliniques : utilisateur + clinique courante + poste actif.
import { applyOverlay, describe, findPatientInCache, isQueueable, newId, outboxAdd, outboxReady } from '../lib/outbox';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type UserRole = 'admin' | 'reception' | 'nurse' | 'doctor' | 'lab' | 'radiology' | 'pharmacy' | 'accounting' | 'cashier' | 'hospitalization' | 'records' | 'surgery';

export interface Clinic {
  id: string; name: string; code: string; slug: string; city?: string; country?: string; phone?: string; email?: string;
  currency: string; bedCount: number; isDemo: boolean; createdAt: string;
}
export interface SessionUser { id: string; email?: string; username?: string; role: UserRole; displayName?: string; clinicId: string }
export interface WorkstationPin { role: string; label: string; pin: string }

interface AuthContextType {
  user: SessionUser | null;
  clinic: Clinic | null;
  role: UserRole | null;
  activeWorkstation: UserRole | null;
  loading: boolean;
  platformAdmin: boolean;
  /** Nom de la clinique (compatibilité avec l'ancien code) */
  hospitalName: string;
  /** Code clinique mémorisé sur ce poste (kiosque) */
  savedClinicCode: string | null;
  setSavedClinicCode: (code: string | null) => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithPin: (clinicCode: string, username: string, pin: string) => Promise<void>;
  register: (data: Record<string, string>) => Promise<{ pins: WorkstationPin[]; clinic: Clinic }>;
  startDemo: () => Promise<{ pins: WorkstationPin[]; clinic: Clinic }>;
  logout: () => void;
  updateClinic: (data: Partial<Clinic>) => Promise<Clinic>;
  setWorkstation: (role: UserRole) => void;
  searchQuery: string;
  openRecordsWithQuery: (q: string) => void;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
  /** Appel JSON : lève une Error avec le message serveur si la réponse n'est pas OK */
  api: <T = any>(url: string, options?: RequestInit & { json?: unknown }) => Promise<T>;
}

const TOKEN_KEY = 'cf_token';
const USER_KEY = 'cf_user';
const CLINIC_KEY = 'cf_clinic';
const CODE_KEY = 'cf_clinic_code';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const readJSON = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : null; } catch { return null; } };

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(() => (localStorage.getItem(TOKEN_KEY) ? readJSON<SessionUser>(USER_KEY) : null));
  const [clinic, setClinic] = useState<Clinic | null>(() => readJSON<Clinic>(CLINIC_KEY));
  const [activeWorkstation, setActiveWorkstation] = useState<UserRole | null>(() => readJSON<SessionUser>(USER_KEY)?.role ?? null);
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));
  const [savedClinicCode, setSavedCode] = useState<string | null>(() => localStorage.getItem(CODE_KEY));
  const [searchQuery, setSearchQuery] = useState('');

  const clearSession = useCallback(() => {
    // Sur un appareil partagé, rien de médical ne doit rester en cache après la déconnexion
    if ('caches' in window) caches.delete('cf-api-cache').catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setActiveWorkstation(null);
    setPlatformAdmin(false);
  }, []);

  const apiFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem(TOKEN_KEY);
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...((options.headers as Record<string, string>) || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, { ...options, headers });
    // Session expirée / compte révoqué : retour à l'écran de connexion
    if (res.status === 401 && token && !url.startsWith('/api/auth/')) clearSession();
    return res;
  }, [clearSession]);

  const api = useCallback(async <T,>(url: string, options: RequestInit & { json?: unknown } = {}) => {
    const { json, ...rest } = options;
    const method = (json !== undefined ? rest.method || 'POST' : rest.method || 'GET').toUpperCase();
    const queueable = isQueueable(method, url);
    let body: any = json !== undefined ? json : rest.body ? JSON.parse(String(rest.body)) : undefined;

    // Écriture : clé d'idempotence + heure d'origine + identifiant patient fourni par l'appareil
    const headers: Record<string, string> = { ...((rest.headers as Record<string, string>) || {}) };
    const createdAt = new Date().toISOString();
    const idemKey = newId();
    if (queueable) {
      headers['Idempotency-Key'] = idemKey;
      headers['X-Client-Time'] = createdAt;
      if (method === 'POST' && url === '/api/patients' && body && !body.id) body = { ...body, id: newId() };
    }
    const init: RequestInit = { ...rest, method, headers, body: body !== undefined && method !== 'GET' ? JSON.stringify(body) : undefined };

    const enqueue = async () => {
      const u: any = (() => { try { return JSON.parse(localStorage.getItem(USER_KEY) || '{}'); } catch { return {}; } })();
      await outboxAdd({ id: newId(), idemKey, clinicId: u.clinicId, userId: u.id, method, url, body, label: describe(method, url, body), createdAt, attempts: 0, status: 'pending' });
      window.dispatchEvent(new CustomEvent('cf-queued'));
      return (method === 'POST' && url === '/api/patients' ? { ...body, treatments: [], invoices: [], fileNumber: null, createdAt, updatedAt: createdAt, queued: true } : { queued: true }) as T;
    };

    if (queueable && !navigator.onLine) return enqueue();

    let res: Response;
    try {
      const ctl = new AbortController();
      const timer = queueable ? setTimeout(() => ctl.abort(), 15000) : undefined; // connexion « fantôme » : on met en attente
      try { res = await apiFetch(url, { ...init, signal: ctl.signal }); } finally { if (timer) clearTimeout(timer); }
    } catch {
      if (queueable) return enqueue();
      // Lecture hors connexion d'un dossier jamais ouvert : on le retrouve dans les listes déjà chargées
      const pid = method === 'GET' ? url.match(/^\/api\/patients\/([^/?]+)$/)?.[1] : undefined;
      if (pid) { const p = await findPatientInCache(pid); if (p) { await outboxReady; return applyOverlay(url, p) as T; } }
      throw new Error('Connexion impossible. Vérifiez votre accès Internet.');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `Erreur ${res.status}`);
    if (method === 'GET') { await outboxReady; return applyOverlay(url, data) as T; }
    return data as T;
  }, [apiFetch]);

  const applySession = (token: string, u: SessionUser, c: Clinic) => {
    if ('caches' in window) caches.delete('cf-api-cache').catch(() => {});
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    localStorage.setItem(CLINIC_KEY, JSON.stringify(c));
    setUser(u);
    setClinic(c);
    setActiveWorkstation(u.role);
  };

  const setSavedClinicCode = (code: string | null) => {
    if (code) localStorage.setItem(CODE_KEY, code); else localStorage.removeItem(CODE_KEY);
    setSavedCode(code);
  };

  // Validation de la session au démarrage (le jeton peut avoir expiré ou le compte été supprimé)
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api<{ user: SessionUser; clinic: Clinic; platformAdmin: boolean }>('/api/auth/me')
      .then(({ user: u, clinic: c, platformAdmin: pa }) => {
        setUser(u); setClinic(c); setPlatformAdmin(pa);
        localStorage.setItem(USER_KEY, JSON.stringify(u));
        localStorage.setItem(CLINIC_KEY, JSON.stringify(c));
      })
      .catch(() => clearSession())
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const postAuth = async (url: string, body: unknown) => {
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      throw new Error('Connexion impossible. Vérifiez votre accès Internet.');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || 'Échec de la connexion');
    return data;
  };

  const refreshMe = () => api<{ platformAdmin: boolean }>('/api/auth/me').then(r => setPlatformAdmin(r.platformAdmin)).catch(() => {});

  const loginWithEmail = async (email: string, password: string) => {
    const d = await postAuth('/api/auth/admin-login', { email, password });
    applySession(d.token, d.user, d.clinic);
    setSavedClinicCode(d.clinic.code);
    refreshMe();
  };

  const loginWithPin = async (clinicCode: string, username: string, pin: string) => {
    const d = await postAuth('/api/auth/pin-login', { clinicCode, username, pin });
    applySession(d.token, d.user, d.clinic);
  };

  const register = async (data: Record<string, string>) => {
    const d = await postAuth('/api/auth/register', data);
    applySession(d.token, d.user, d.clinic);
    setSavedClinicCode(d.clinic.code);
    return { pins: d.pins, clinic: d.clinic };
  };

  const startDemo = async () => {
    const d = await postAuth('/api/auth/demo', {});
    applySession(d.token, d.user, d.clinic);
    setSavedClinicCode(d.clinic.code);
    return { pins: d.pins, clinic: d.clinic };
  };

  const updateClinic = async (data: Partial<Clinic>) => {
    const c = await api<Clinic>('/api/clinic', { method: 'PUT', json: data });
    setClinic(c);
    localStorage.setItem(CLINIC_KEY, JSON.stringify(c));
    return c;
  };

  const openRecordsWithQuery = (q: string) => { setSearchQuery(q); setActiveWorkstation('records'); };

  const value = useMemo<AuthContextType>(() => ({
    user, clinic, role: user?.role ?? null, activeWorkstation, loading, platformAdmin,
    hospitalName: clinic?.name ?? 'ClinicFlow', savedClinicCode, setSavedClinicCode,
    loginWithEmail, loginWithPin, register, startDemo, logout: clearSession, updateClinic,
    setWorkstation: setActiveWorkstation, searchQuery, openRecordsWithQuery, apiFetch, api,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user, clinic, activeWorkstation, loading, platformAdmin, savedClinicCode, searchQuery, apiFetch, api]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
