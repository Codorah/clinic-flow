import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useDocumentTitle } from '../lib/router';
import { Logo } from '../components/Logo';

const CONTACT = 'clinic@codorah.com';

function Doc({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  useDocumentTitle(`${title} | ClinicFlow`);
  return (
    <div className="min-h-[100dvh] bg-[#f7faf8]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="ClinicFlow, accueil"><Logo size={32} withText /></Link>
          <Link to="/" className="inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-emerald-800"><ArrowLeft size={16} aria-hidden /> Accueil</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">Dernière mise à jour : {updated}</p>
        <div className="mt-8 space-y-6 text-[17px] leading-relaxed text-slate-800 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-950 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 [&_a]:font-semibold [&_a]:text-emerald-800 [&_a]:underline [&_a]:underline-offset-4">
          {children}
        </div>
        <p className="mt-12 rounded-2xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200">Ce document décrit le fonctionnement actuel du service pendant la phase de test. Il doit être relu et validé par un juriste connaissant la réglementation sur les données de santé de votre pays avant une utilisation commerciale.</p>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <Doc title="Politique de confidentialité" updated="28 novembre 2026">
      <p>ClinicFlow est un logiciel de gestion de clinique édité par Codorah. Chaque clinique qui l'utilise reste <strong>responsable des données de ses patients</strong> ; Codorah agit comme sous-traitant technique qui héberge et sécurise ces données.</p>
      <h2>Données traitées</h2>
      <ul>
        <li>Pour la clinique : nom, ville, coordonnées, comptes du personnel (e-mail de l'administrateur, codes PIN chiffrés).</li>
        <li>Pour les patients, saisies par la clinique : identité, âge, téléphone, contact d'urgence, allergies, constantes, diagnostics, résultats d'examens, prescriptions, factures.</li>
        <li>Journal d'audit : connexions et actions importantes (qui, quoi, quand).</li>
      </ul>
      <h2>Isolation entre cliniques</h2>
      <p>Les données de chaque clinique sont séparées. Aucune autre clinique ne peut les consulter. Un dossier ne peut être transmis qu'avec un code de partage à usage unique, créé par la clinique, après consentement du patient, et qui expire automatiquement.</p>
      <h2>Hébergement et sécurité</h2>
      <ul>
        <li>Base de données PostgreSQL hébergée par Supabase en Europe (Irlande), application hébergée par Vercel.</li>
        <li>Connexions chiffrées (HTTPS). Mots de passe et codes PIN stockés sous forme chiffrée (hachage), jamais en clair.</li>
        <li>Verrouillage temporaire après plusieurs codes erronés, limitation des tentatives, journal d'audit.</li>
      </ul>
      <h2>Vos droits</h2>
      <p>L'administrateur de la clinique peut exporter l'intégralité des données (onglet Paramètres) et anonymiser le dossier d'un patient qui demande l'effacement de ses données (onglet Archives). Les patients doivent adresser leurs demandes à leur clinique.</p>
      <h2>Clinique de démonstration</h2>
      <p>La démonstration contient uniquement des données fictives et est supprimée automatiquement après 7 jours. N'y saisissez jamais de données réelles.</p>
      <h2>Contact</h2>
      <p>Pour toute question : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </Doc>
  );
}

export function TermsPage() {
  return (
    <Doc title="Conditions d'utilisation" updated="28 novembre 2026">
      <p>En créant un compte ClinicFlow, vous acceptez les conditions suivantes.</p>
      <h2>Le service</h2>
      <p>ClinicFlow permet de gérer le parcours des patients d'une clinique : accueil, constantes, consultation, examens, pharmacie, caisse, hospitalisation et archives. Le service est actuellement proposé gratuitement pendant une phase de test. Vous serez prévenu à l'avance de toute évolution tarifaire.</p>
      <h2>Vos responsabilités</h2>
      <ul>
        <li>Vous êtes habilité à inscrire l'établissement et à y saisir des données de patients.</li>
        <li>Vous recueillez le consentement des patients avant tout transfert de dossier vers une autre clinique.</li>
        <li>Vous protégez vos accès : mot de passe administrateur, codes PIN, appareils partagés.</li>
        <li>Vous restez responsable des décisions médicales ; ClinicFlow est un outil d'organisation et ne remplace pas le jugement d'un professionnel de santé.</li>
      </ul>
      <h2>Disponibilité et sauvegardes</h2>
      <p>Pendant la phase de test, le service est fourni sans garantie de disponibilité. Nous vous recommandons d'exporter régulièrement vos données (Paramètres, Exporter toutes les données).</p>
      <h2>Fin du service</h2>
      <p>Vous pouvez cesser d'utiliser ClinicFlow à tout moment après avoir exporté vos données. Nous pouvons suspendre un compte en cas d'usage abusif ou illégal.</p>
      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
    </Doc>
  );
}
