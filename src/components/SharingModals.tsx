// Partage sécurisé de dossiers patients entre cliniques.
import React, { useState } from 'react';
import { Copy, Download, ShieldCheck, Clock } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { useToast } from '../lib/toast';
import { Modal } from './ui/modal';
import { Field, SelectField, Btn } from './ui/field';
import { dateTime, fullName } from '../lib/format';

export function ShareModal({ patient, open, onClose }: { patient: { id: string; firstName: string; lastName: string } | null; open: boolean; onClose: () => void }) {
  const { api } = useAuth();
  const { notify } = useToast();
  const [consent, setConsent] = useState(false);
  const [hours, setHours] = useState('72');
  const [share, setShare] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => { setShare(null); setConsent(false); onClose(); };
  const create = async () => {
    if (!patient) return;
    setBusy(true);
    try { setShare(await api(`/api/patients/${patient.id}/share`, { json: { consent, hours: Number(hours) } })); }
    catch (e: any) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={close} title={`Transférer le dossier de ${fullName(patient)}`}>
      {share ? (
        <div className="space-y-5">
          <p className="text-slate-700">Communiquez ce code à la clinique destinataire. Elle pourra importer le dossier <strong>une seule fois</strong>.</p>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
            <span className="font-mono text-3xl font-bold tracking-widest text-emerald-950">{share.code}</span>
            <Btn variant="secondary" size="sm" onClick={() => { navigator.clipboard?.writeText(share.code); notify('Code copié', 'success'); }}><Copy size={15} aria-hidden /> Copier</Btn>
          </div>
          <p className="flex items-center gap-2 text-sm text-slate-600"><Clock size={15} aria-hidden /> Expire le {dateTime(share.expiresAt)}. Vous pouvez le révoquer depuis les Archives.</p>
          <Btn className="w-full" onClick={close}>Terminé</Btn>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-slate-700">Un code à usage unique est généré. La clinique qui le saisit reçoit une copie de l'identité, des constantes et de l'historique clinique (pas les factures).</p>
          <SelectField label="Durée de validité" value={hours} onChange={e => setHours(e.target.value)}>
            <option value="24">24 heures</option>
            <option value="72">72 heures</option>
            <option value="168">7 jours</option>
          </SelectField>
          <label className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-800 ring-1 ring-slate-200">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-emerald-700" />
            <span><strong>Le patient (ou son représentant légal) a donné son accord</strong> pour la transmission de son dossier à un autre établissement de santé.</span>
          </label>
          <Btn className="w-full" size="lg" disabled={!consent || busy} onClick={create}><ShieldCheck size={18} aria-hidden /> {busy ? 'Génération…' : 'Générer le code de transfert'}</Btn>
        </div>
      )}
    </Modal>
  );
}

export function ImportShareModal({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported?: () => void }) {
  const { api } = useAuth();
  const { notify } = useToast();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => { setCode(''); setPreview(null); setError(''); onClose(); };
  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setPreview(null);
    try { setPreview(await api(`/api/shares/lookup/${encodeURIComponent(code.trim())}`)); }
    catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };
  const doImport = async () => {
    setBusy(true);
    try {
      await api(`/api/shares/import/${encodeURIComponent(preview.code)}`, { method: 'POST' });
      notify(`Dossier de ${preview.patient.firstName} ${preview.patient.lastName} importé dans vos archives`, 'success');
      onImported?.();
      close();
    } catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={close} title="Importer un dossier d'une autre clinique">
      <form onSubmit={lookup} className="space-y-4">
        <Field label="Code de transfert" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="K7P2-9XQM" autoComplete="off" spellCheck={false} error={error || undefined} hint="Code à 8 caractères fourni par la clinique d'origine" className="[&_input]:font-mono [&_input]:tracking-widest" />
        <Btn type="submit" variant="secondary" className="w-full" disabled={busy || code.replace(/[^A-Z0-9]/gi, '').length < 8}>Vérifier le code</Btn>
      </form>
      {preview && (
        <div className="mt-6 space-y-4 rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
          <div>
            <p className="text-lg font-bold text-emerald-950">{preview.patient.firstName} {preview.patient.lastName}{preview.patient.age != null ? `, ${preview.patient.age} ans` : ''}</p>
            <p className="text-sm text-emerald-900">Depuis {preview.fromClinic.name}{preview.fromClinic.city ? ` (${preview.fromClinic.city})` : ''}{preview.sharedBy ? `, partagé par ${preview.sharedBy}` : ''}</p>
            <p className="text-sm text-emerald-900">{preview.patient.entries} entrée(s) clinique(s){preview.patient.allergies ? ` · Allergies : ${preview.patient.allergies}` : ''}</p>
          </div>
          <Btn className="w-full" size="lg" onClick={doImport} disabled={busy}><Download size={18} aria-hidden /> {busy ? 'Import…' : 'Importer dans mes archives'}</Btn>
        </div>
      )}
    </Modal>
  );
}
