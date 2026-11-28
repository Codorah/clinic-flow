import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight, Menu, X, Users, HeartPulse, Stethoscope, FlaskConical, Scan, Scissors, Pill, Wallet, BedDouble, Calculator,
  ShieldCheck, Share2, Boxes, LineChart, Smartphone, Lock, FileDown, History, KeyRound, Building2, Check, ChevronDown,
  Thermometer, Activity, Printer, Search,
} from 'lucide-react';
import { Link, useDocumentTitle } from '../lib/router';
import { useAuth } from '../store/AuthContext';
import { Logo } from '../components/Logo';
import { Photo } from '../components/Photo';

const STATIONS = [
  { label: 'Réception', icon: Users },
  { label: 'Infirmerie', icon: HeartPulse },
  { label: 'Consultation', icon: Stethoscope },
  { label: 'Laboratoire', icon: FlaskConical },
  { label: 'Radiologie', icon: Scan },
  { label: 'Bloc opératoire', icon: Scissors },
  { label: 'Pharmacie', icon: Pill },
  { label: 'Hospitalisation', icon: BedDouble },
  { label: 'Caisse', icon: Wallet },
  { label: 'Comptabilité', icon: Calculator },
];

const NAV = [
  { href: '#parcours', label: 'Parcours patient' },
  { href: '#fonctionnalites', label: 'Fonctionnalités' },
  { href: '#securite', label: 'Sécurité' },
  { href: '#tarifs', label: 'Tarifs' },
  { href: '#faq', label: 'FAQ' },
];

export default function LandingPage() {
  useDocumentTitle("ClinicFlow : gestion de clinique, de l'accueil à la caisse");
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] bg-[#f7faf8] text-slate-900">
      <a href="#contenu" className="skip-link">Aller au contenu</a>

      {/* ------------------------------ Navigation ------------------------------ */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-[#f7faf8]/90 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6" aria-label="Navigation principale">
          <Link to="/" aria-label="ClinicFlow, accueil"><Logo size={34} withText /></Link>
          <ul className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-700">
            {NAV.map(n => <li key={n.href}><a className="hover:text-emerald-800 transition-colors" href={n.href}>{n.label}</a></li>)}
          </ul>
          <div className="hidden lg:flex items-center gap-2">
            {user ? (
              <Link to="/app" className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Ouvrir mon espace <ArrowRight size={16} aria-hidden /></Link>
            ) : (
              <>
                <Link to="/app" className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-slate-800 hover:bg-slate-200/60">Se connecter</Link>
                <Link to="/demo" className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">Essayer la démo</Link>
                <Link to="/inscription" className="inline-flex h-10 items-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Créer ma clinique</Link>
              </>
            )}
          </div>
          <button className="lg:hidden rounded-xl p-2.5 text-slate-800 hover:bg-slate-200/60" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-controls="menu-mobile" aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}>
            {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </nav>
        {menuOpen && (
          <div id="menu-mobile" className="lg:hidden border-t border-slate-200 bg-white px-4 pb-6 pt-2">
            <ul className="flex flex-col">
              {NAV.map(n => <li key={n.href}><a onClick={() => setMenuOpen(false)} className="block py-3 text-base font-medium text-slate-800" href={n.href}>{n.label}</a></li>)}
            </ul>
            <div className="mt-4 grid gap-2">
              <Link to="/inscription" className="flex h-12 items-center justify-center rounded-xl bg-emerald-700 font-semibold text-white">Créer ma clinique</Link>
              <Link to="/demo" className="flex h-12 items-center justify-center rounded-xl border border-slate-300 font-semibold text-slate-800">Essayer la démo</Link>
              <Link to="/app" className="flex h-12 items-center justify-center rounded-xl font-semibold text-slate-800">Se connecter</Link>
            </div>
          </div>
        )}
      </header>

      <main id="contenu">
        {/* --------------------------------- Hero --------------------------------- */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:pb-24">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">
              <Building2 size={15} aria-hidden /> Pour cliniques, centres de santé et cabinets
            </p>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Toute votre clinique, <span className="text-emerald-700">de l'accueil à la caisse.</span>
            </h1>
            <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-slate-700">
              Dix postes connectés autour d'un dossier patient unique. Moins d'attente, zéro papier perdu, des recettes enfin claires.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/inscription" className="group inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-7 text-base font-semibold text-white shadow-lg shadow-emerald-900/15 transition-all hover:bg-emerald-800 active:scale-[0.98]">
                Créer ma clinique <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
              <Link to="/demo" className="inline-flex h-14 items-center justify-center rounded-2xl border border-slate-300 bg-white px-7 text-base font-semibold text-slate-800 transition-all hover:border-slate-400 active:scale-[0.98]">
                Essayer la démo
              </Link>
            </div>
          </div>
          <HeroVisual />
        </section>

        {/* ----------------------------- Les 10 postes ----------------------------- */}
        <section aria-labelledby="postes-titre" className="border-y border-slate-200/70 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
            <h2 id="postes-titre" className="mb-5 text-center text-sm font-semibold text-slate-600">Un poste dédié pour chaque service, chacun avec son propre code PIN</h2>
            <ul tabIndex={0} aria-label="Liste des 10 postes" className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:flex-wrap lg:justify-center lg:overflow-visible">
              {STATIONS.map(({ label, icon: Icon }) => (
                <li key={label} className="flex shrink-0 snap-start items-center gap-2 rounded-full border border-slate-200 bg-[#f7faf8] px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <Icon size={17} className="text-emerald-700" aria-hidden /> {label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <IntroVideoBlock />
        <JourneyTour />
        <FeatureBento />
        <DailyLife />
        <SecuritySection />
        <GettingStarted />
        <Pricing />
        <Faq />

        {/* ------------------------------ CTA finale ------------------------------ */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <div className="relative grid overflow-hidden rounded-[2rem] bg-emerald-800 lg:grid-cols-[1.1fr_1fr]"><div className="relative px-6 py-14 text-center sm:px-12 lg:text-left">
            <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-emerald-600/40 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-teal-500/20 blur-3xl" aria-hidden />
            <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-4xl">Votre clinique peut être en ligne ce soir.</h2>
            <p className="relative mx-auto mt-4 max-w-[48ch] text-lg text-emerald-50 lg:mx-0">Inscription en deux minutes, postes prêts immédiatement, gratuit pendant la phase de test.</p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link to="/inscription" className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-white px-7 font-semibold text-emerald-900 hover:bg-emerald-50">Créer ma clinique <ArrowRight size={18} aria-hidden /></Link>
              <Link to="/demo" className="inline-flex h-14 items-center justify-center rounded-2xl border border-emerald-300/60 px-7 font-semibold text-white hover:bg-emerald-700">Essayer la démo</Link>
            </div>
            </div>
            <div className="hidden lg:block"><Photo name="06-directrice" width={2048} height={1365} sizes="40vw" alt="La directrice d'une clinique consulte une tablette" className="h-full w-full object-cover" /></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Logo size={30} withText />
            <p className="text-sm text-slate-600">Logiciel de gestion clinique, édité par Codorah.</p>
          </div>
          <nav aria-label="Liens du pied de page" className="flex flex-wrap gap-x-6 text-sm font-medium text-slate-700 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">
            <a href="#parcours" className="hover:text-emerald-800">Parcours patient</a>
            <a href="#securite" className="hover:text-emerald-800">Sécurité</a>
            <a href="#faq" className="hover:text-emerald-800">FAQ</a>
            <Link to="/app" className="hover:text-emerald-800">Se connecter</Link>
            <Link to="/confidentialite" className="hover:text-emerald-800">Confidentialité</Link>
            <Link to="/cgu" className="hover:text-emerald-800">Conditions</Link>
            <a href="mailto:clinic@codorah.com" className="hover:text-emerald-800">clinic@codorah.com</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/* ========================================================================== */
/* Tableau de flux en direct (aperçu réel, animé) : raconte le parcours patient */
/* ========================================================================== */

function HeroVisual() {
  return (
    <div className="relative lg:pb-44">
      <div className="overflow-hidden rounded-3xl bg-emerald-100 shadow-xl shadow-emerald-900/10 ring-1 ring-slate-200">
        <Photo name="01-accueil-hero" width={2048} height={1365} priority sizes="(min-width: 1024px) 560px, 100vw"
          alt="Une infirmière prend la tension d'une patiente dans une salle de soins lumineuse" className="aspect-[4/3] w-full object-cover lg:aspect-[3/2]" />
      </div>
      <div className="mt-4 lg:absolute lg:bottom-0 lg:-left-10 lg:mt-0 lg:w-[86%]"><LiveFlowBoard /></div>
    </div>
  );
}

const DAILY = [
  { name: '03-consultation', w: 2048, h: 2560, alt: 'Une médecin montre un dossier sur tablette à une patiente', title: 'Consultation', text: "Constantes, allergies et résultats sous les yeux du médecin." },
  { name: '04-pharmacie', w: 2048, h: 2560, alt: 'Un pharmacien vérifie les médicaments sur un rayonnage', title: 'Pharmacie', text: "Les ordonnances arrivent et le stock se met à jour à chaque délivrance." },
  { name: '05-caisse', w: 2048, h: 2048, alt: "Une caissière remet un reçu à un patient à l'accueil", title: 'Caisse', text: "Un paiement, un reçu imprimé, la sortie validée." },
];

function DailyLife() {
  return (
    <section aria-labelledby="quotidien-titre" className="bg-[#f7faf8] py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 id="quotidien-titre" className="max-w-[22ch] text-3xl font-bold tracking-tight sm:text-4xl">Pour les équipes, pas contre elles.</h2>
        <p className="mt-4 max-w-[58ch] text-lg text-slate-700">Chaque poste ne voit que ce dont il a besoin. Moins de saisie répétée, plus de temps auprès des patients.</p>
      </div>
      <ul className="mx-auto mt-12 flex max-w-7xl snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 sm:px-6 md:grid md:grid-cols-[1.15fr_1fr_0.9fr] md:items-end md:overflow-visible" tabIndex={0} aria-label="Postes de la clinique en images">
        {DAILY.map((p, i) => (
          <motion.li key={p.name} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }} transition={{ duration: 0.6, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            className={`w-[78%] shrink-0 snap-center sm:w-[55%] md:w-auto ${i === 1 ? 'md:-translate-y-8' : ''}`}>
            <div className="overflow-hidden rounded-3xl bg-slate-200">
              <Photo name={p.name} width={p.w} height={p.h} alt={p.alt} sizes="(min-width: 768px) 33vw, 78vw" className={`w-full object-cover ${p.h > p.w ? 'aspect-[4/5]' : 'aspect-square'}`} />
            </div>
            <h3 className="mt-4 text-lg font-bold">{p.title}</h3>
            <p className="mt-1 max-w-[34ch] text-slate-700">{p.text}</p>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function IntroVideoBlock() {
  return (
    <section aria-labelledby="video-titre" className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:py-24">
      <h2 id="video-titre" className="max-w-[24ch] text-3xl font-bold tracking-tight sm:text-4xl">ClinicFlow en 25 secondes.</h2>
      <p className="mt-4 max-w-[58ch] text-lg text-slate-700">Un patient traverse la clinique, de l'accueil à la caisse. Voyez ce que chaque poste affiche.</p>
      <div className="mt-8 overflow-hidden rounded-3xl bg-emerald-950 shadow-xl shadow-emerald-900/10 ring-1 ring-slate-200">
        <video controls playsInline preload="none" poster="/video/intro-poster.jpg" className="aspect-video w-full" aria-label="Présentation de ClinicFlow en 25 secondes">
          <source src="/video/clinicflow-intro.mp4" type="video/mp4" />
          Votre navigateur ne lit pas cette vidéo.
        </video>
      </div>
    </section>
  );
}

const BOARD_COLUMNS = [
  { key: 'acc', label: 'Accueil', icon: Users },
  { key: 'inf', label: 'Infirmerie', icon: HeartPulse },
  { key: 'med', label: 'Consultation', icon: Stethoscope },
  { key: 'cai', label: 'Caisse', icon: Wallet },
];
const BOARD_PATIENTS = [
  { id: 'a', name: 'Awa Koné', file: 'P-000214' },
  { id: 'b', name: 'Kofi Mensah', file: 'P-000215' },
  { id: 'c', name: 'Fatou Diallo', file: 'P-000216' },
  { id: 'd', name: 'Yao Kouassi', file: 'P-000217' },
  { id: 'e', name: 'Mariam Traoré', file: 'P-000218' },
];

function LiveFlowBoard() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setTick(x => x + 1), 2200);
    return () => clearInterval(t);
  }, [reduce]);

  // Chaque patient avance d'une colonne à son tour, puis revient à l'accueil (nouveau patient).
  const positions = BOARD_PATIENTS.map((_, i) => (i + Math.floor((tick + i * 2) / 3)) % BOARD_COLUMNS.length);
  const served = 37 + tick;

  return (
    <figure className="relative" aria-label="Aperçu : le tableau de flux patients de ClinicFlow">
      <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br from-emerald-100 via-emerald-50 to-transparent" aria-hidden />
      <div className="rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-xl shadow-emerald-900/5 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Clinique Sainte-Bernadette</p>
            <p className="text-xs text-slate-600">Flux patients en temps réel</p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right">
            <p className="text-xs text-emerald-800">Servis aujourd'hui</p>
            <p className="text-lg font-bold tabular-nums text-emerald-900">{served}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BOARD_COLUMNS.map((col, ci) => {
            const Icon = col.icon;
            const here = BOARD_PATIENTS.filter((_, i) => positions[i] === ci);
            return (
              <div key={col.key} className="min-h-[150px] rounded-2xl bg-slate-50 p-2.5">
                <p className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold text-slate-700">
                  <Icon size={14} className="text-emerald-700" aria-hidden /> {col.label}
                  <span className="ml-auto tabular-nums text-slate-500">{here.length}</span>
                </p>
                <ul className="space-y-2">
                  {here.map(p => (
                    <motion.li
                      layout
                      layoutId={`board-${p.id}`}
                      key={p.id}
                      transition={{ type: 'spring', stiffness: 140, damping: 20 }}
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm"
                    >
                      <p className="truncate text-xs font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-600">{p.file}</p>
                    </motion.li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="sr-only">Les patients passent automatiquement de l'accueil à l'infirmerie, à la consultation puis à la caisse.</figcaption>
    </figure>
  );
}

/* ========================================================================== */
/* Visite guidée interactive : une mini-version réelle de chaque écran         */
/* ========================================================================== */

const STEPS = [
  { id: 'accueil', label: 'Accueil', icon: Users, title: "L'accueil crée le dossier en 30 secondes",
    text: "Nom, âge, téléphone, contact d'urgence. Un numéro de dossier unique est attribué et le patient rejoint la file de l'infirmerie." },
  { id: 'infirmerie', label: 'Infirmerie', icon: HeartPulse, title: "Les constantes sont saisies et vérifiées",
    text: "Température, tension, pouls, saturation. Les valeurs anormales sont signalées en couleur avant d'être transmises au médecin." },
  { id: 'consultation', label: 'Consultation', icon: Stethoscope, title: "Le médecin voit tout l'historique",
    text: "Constantes, allergies, anciens résultats. Il pose le diagnostic, choisit les actes et oriente : labo, radio, pharmacie, bloc ou hospitalisation." },
  { id: 'examens', label: 'Examens', icon: FlaskConical, title: 'Le laboratoire renvoie ses résultats',
    text: "Le laborantin voit les examens demandés, saisit les résultats et le patient revient automatiquement chez le médecin." },
  { id: 'pharmacie', label: 'Pharmacie', icon: Pill, title: "L'ordonnance arrive à la pharmacie",
    text: "Les médicaments prescrits sont rapprochés du stock. La délivrance décrémente l'inventaire et alerte sous le seuil minimum." },
  { id: 'caisse', label: 'Caisse', icon: Wallet, title: 'La caisse encaisse et imprime le reçu',
    text: "Toutes les prestations sont déjà facturées. Un paiement, un reçu imprimé, et le patient sort quand tout est réglé." },
  { id: 'archives', label: 'Archives', icon: History, title: 'Le dossier reste consultable et partageable',
    text: "Recherche par nom, téléphone ou diagnostic. Avec l'accord du patient, le dossier peut être transmis à une autre clinique." },
];

function JourneyTour() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!auto || reduce) return;
    const t = setInterval(() => setActive(a => (a + 1) % STEPS.length), 5500);
    return () => clearInterval(t);
  }, [auto, reduce]);

  const select = (i: number) => { setActive(i); setAuto(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select((active + 1) % STEPS.length); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select((active - 1 + STEPS.length) % STEPS.length); }
  };
  useEffect(() => {
    if (!auto) document.getElementById(`tab-${STEPS[active].id}`)?.focus();
  }, [active, auto]);

  const step = STEPS[active];
  return (
    <section id="parcours" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <h2 className="max-w-[22ch] text-3xl font-bold tracking-tight sm:text-4xl">Suivez un patient de bout en bout.</h2>
      <p className="mt-4 max-w-[60ch] text-lg text-slate-700">Chaque poste reçoit le patient au bon moment, avec les bonnes informations. Cliquez sur une étape pour voir l'écran correspondant.</p>

      <div className="mt-12 grid gap-8 lg:grid-cols-[320px_1fr]">
        <div role="tablist" aria-label="Étapes du parcours patient" aria-orientation="vertical" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0" onKeyDown={onKey}>
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const on = i === active;
            return (
              <button
                key={s.id}
                id={`tab-${s.id}`}
                role="tab"
                aria-selected={on}
                aria-controls="tour-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => select(i)}
                className={`relative flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors ${on ? 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-200' : 'text-slate-700 hover:bg-white/70'}`}
              >
                <span className={`grid size-9 place-items-center rounded-xl ${on ? 'bg-emerald-700 text-white' : 'bg-slate-200/70 text-slate-700'}`} aria-hidden><Icon size={18} /></span>
                <span className="font-semibold">{s.label}</span>
                {on && auto && !reduce && (
                  <motion.span key={`p-${active}`} className="absolute bottom-0 left-4 right-4 h-0.5 origin-left rounded-full bg-emerald-600" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 5.5, ease: 'linear' }} aria-hidden />
                )}
              </button>
            );
          })}
        </div>

        <div id="tour-panel" role="tabpanel" aria-labelledby={`tab-${step.id}`} className="grid gap-6 rounded-[2rem] border border-slate-200 bg-white p-5 sm:p-8 md:grid-cols-[1fr_1.15fr] md:items-center">
          <motion.div key={step.id + '-txt'} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <h3 className="text-2xl font-bold tracking-tight">{step.title}</h3>
            <p className="mt-3 leading-relaxed text-slate-700">{step.text}</p>
            <p className="mt-6 text-sm text-slate-600">Étape {active + 1} sur {STEPS.length}</p>
          </motion.div>
          <motion.div key={step.id + '-ui'} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} aria-hidden>
            <StepScreen id={step.id} />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/** Mini-écrans : composants réels simplifiés, non interactifs (illustration). */
function StepScreen({ id }: { id: string }) {
  const shell = (title: string, children: React.ReactNode) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="mb-3 text-xs font-semibold text-slate-600">{title}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
  const row = (k: React.ReactNode, v: React.ReactNode, tone = '') => (
    <div className={`flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-slate-200 ${tone}`}><span className="text-slate-600">{k}</span><span className="font-semibold text-slate-900">{v}</span></div>
  );
  switch (id) {
    case 'accueil': return shell('Réception : nouveau patient', <>
      {row('Nom', 'Fatou Diallo')}{row('Âge', '27 ans')}{row('Téléphone', '+221 77 412 90 33')}
      <div className="rounded-xl bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white">Enregistrer et envoyer à l'infirmerie</div>
    </>);
    case 'infirmerie': return shell('Infirmerie : constantes', <>
      {row(<span className="inline-flex items-center gap-1.5"><Thermometer size={14} /> Température</span>, '38,6 °C', 'ring-red-300 bg-red-50')}
      {row(<span className="inline-flex items-center gap-1.5"><Activity size={14} /> Tension</span>, '118/76')}
      {row(<span className="inline-flex items-center gap-1.5"><HeartPulse size={14} /> Pouls</span>, '96 bpm')}
      <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">Fièvre détectée : signalée au médecin</p>
    </>);
    case 'consultation': return shell('Consultation : Dr Mensah', <>
      <div className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200"><p className="text-slate-600">Diagnostic</p><p className="font-semibold">Suspicion de paludisme simple</p></div>
      <div className="flex flex-wrap gap-2">{['Test Paludisme (TDR)', 'NFS Complète', 'Paracétamol 500mg'].map(t => <span key={t} className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white">{t}</span>)}</div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">{['Labo', 'Pharmacie', 'Terminer'].map(t => <span key={t} className="rounded-lg bg-white py-2 ring-1 ring-slate-200">{t}</span>)}</div>
    </>);
    case 'examens': return shell('Laboratoire : résultats', <>
      {row('Examen', 'Test Paludisme (TDR)')}{row('Résultat', 'Positif (P. falciparum)', 'ring-amber-300 bg-amber-50')}{row('État', 'Anomalie mineure')}
      <div className="rounded-xl bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white">Renvoyer au médecin</div>
    </>);
    case 'pharmacie': return shell('Pharmacie : ordonnance', <>
      {row('Artéméther-Luméfantrine', <span className="text-emerald-700">En stock (48)</span>)}
      {row('Paracétamol 500mg', <span className="text-amber-700">Seuil bas (14)</span>)}
      <div className="rounded-xl bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white">Délivrer et mettre à jour le stock</div>
    </>);
    case 'caisse': return shell('Caisse : reçu', <>
      {row('Consultation Générale', '5 000 FCFA')}{row('Test Paludisme (TDR)', '2 000 FCFA')}{row('Médicaments', '5 000 FCFA')}
      <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white"><span>Total payé</span><span>12 000 FCFA</span></div>
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"><Printer size={14} /> Reçu imprimé</p>
    </>);
    default: return shell('Archives', <>
      <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200"><Search size={14} /> paludisme</div>
      {row('Fatou Diallo', 'P-000216')}{row('Yao Kouassi', 'P-000217')}
      <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">Code de partage : K7P2-9XQM (valable 72 h)</p>
    </>);
  }
}

/* ========================================================================== */
/* Fonctionnalités (bento, 5 cellules)                                         */
/* ========================================================================== */

function FeatureBento() {
  const cell = 'rounded-[1.75rem] p-6 sm:p-8';
  return (
    <section id="fonctionnalites" className="scroll-mt-20 border-t border-slate-200/70 bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="max-w-[24ch] text-3xl font-bold tracking-tight sm:text-4xl">Pensé pour le quotidien d'une vraie clinique.</h2>
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} className={`${cell} md:col-span-4 bg-emerald-800 text-white`}>
            <Building2 size={26} className="text-emerald-200" aria-hidden />
            <h3 className="mt-5 text-2xl font-bold">Chaque clinique a son espace étanche</h3>
            <p className="mt-3 max-w-[55ch] text-emerald-50">Vos patients, factures et stocks ne sont visibles que par votre équipe. Chaque requête est filtrée par clinique côté serveur, jamais côté navigateur.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-sm">
              {['Clinique de la Grâce', 'Centre Médical Espoir', 'Cabinet Ste-Rita'].map(n => <span key={n} className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/20">{n}</span>)}
            </div>
          </motion.article>
          <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: 0.06 }} className={`${cell} md:col-span-2 bg-[#f7faf8] ring-1 ring-slate-200`}>
            <Share2 size={26} className="text-emerald-700" aria-hidden />
            <h3 className="mt-5 text-xl font-bold">Transfert de dossier</h3>
            <p className="mt-3 text-slate-700">Un code à usage unique, valable 72 h, avec l'accord du patient. L'autre clinique importe l'historique en un clic.</p>
          </motion.article>
          <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} className={`${cell} md:col-span-2 bg-amber-50 ring-1 ring-amber-200/70`}>
            <Boxes size={26} className="text-amber-700" aria-hidden />
            <h3 className="mt-5 text-xl font-bold">Stocks qui se tiennent à jour</h3>
            <p className="mt-3 text-slate-700">Chaque délivrance décrémente l'inventaire. Alerte dès qu'un médicament passe sous son seuil.</p>
          </motion.article>
          <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: 0.06 }} className={`${cell} md:col-span-2 bg-[#f7faf8] ring-1 ring-slate-200`}>
            <LineChart size={26} className="text-emerald-700" aria-hidden />
            <h3 className="mt-5 text-xl font-bold">Chiffres réels, pas estimés</h3>
            <p className="mt-3 text-slate-700">Recettes du jour, encours, fréquentation sur 7 jours et comparaison avec la semaine précédente.</p>
          </motion.article>
          <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: 0.12 }} className={`${cell} md:col-span-2 bg-sky-50 ring-1 ring-sky-200/70`}>
            <Smartphone size={26} className="text-sky-700" aria-hidden />
            <h3 className="mt-5 text-xl font-bold">Téléphone, tablette ou PC</h3>
            <p className="mt-3 text-slate-700">L'interface s'adapte à l'écran. Installable comme une application, sans passer par un store.</p>
          </motion.article>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================== */
/* Sécurité                                                                    */
/* ========================================================================== */

function SecuritySection() {
  const items = [
    { icon: KeyRound, title: 'Codes PIN chiffrés', text: 'Jamais stockés en clair. Cinq erreurs et le poste se verrouille 10 minutes.' },
    { icon: History, title: "Journal d'audit", text: 'Connexions, transferts, paiements, modifications : tout est horodaté et nominatif.' },
    { icon: ShieldCheck, title: 'Consentement obligatoire', text: "Aucun dossier ne quitte la clinique sans l'accord explicite du patient." },
    { icon: FileDown, title: 'Vos données vous appartiennent', text: "Export complet en un clic, à tout moment, pour sauvegarde ou migration." },
  ];
  return (
    <section id="securite" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <h2 className="max-w-[20ch] text-3xl font-bold tracking-tight sm:text-4xl">Des données médicales traitées comme telles.</h2>
          <p className="mt-4 max-w-[55ch] text-lg text-slate-700">Base PostgreSQL hébergée en Europe, connexions chiffrées, accès limité au strict nécessaire pour chaque poste.</p>
          <dl className="mt-10 grid gap-6 sm:grid-cols-2">
            {items.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <dt className="flex items-center gap-2 font-semibold text-slate-900"><Icon size={18} className="text-emerald-700" aria-hidden /> {title}</dt>
                <dd className="mt-1.5 text-slate-700">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-[2rem] bg-gradient-to-br from-emerald-50 to-white p-6 ring-1 ring-emerald-100 sm:p-10" aria-hidden>
          <div className="rounded-2xl bg-white p-5 shadow-lg shadow-emerald-900/5 ring-1 ring-slate-200">
            <p className="text-sm font-semibold text-slate-900">Importer un dossier partagé</p>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 font-mono text-lg font-semibold tracking-widest text-slate-900 ring-1 ring-slate-200">K7P2-9XQM</div>
            <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm">
              <p className="font-semibold text-emerald-950">Fatou Diallo, 27 ans</p>
              <p className="text-emerald-900">Depuis Clinique de la Grâce (Dakar), 6 entrées cliniques</p>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-slate-700"><Lock size={14} /> Usage unique, expire dans 71 h</span>
              <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white">Importer</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================== */
/* Démarrage                                                                   */
/* ========================================================================== */

function GettingStarted() {
  const steps = [
    { title: 'Inscrivez la clinique', text: "Nom, ville et compte du responsable. Vous recevez un code clinique et dix codes PIN." },
    { title: 'Connectez les postes', text: "Sur chaque appareil : saisissez le code clinique une fois, puis le PIN du poste." },
    { title: 'Accueillez vos patients', text: "Le catalogue de prix est prérempli. Ajustez vos tarifs et vos stocks quand vous voulez." },
  ];
  return (
    <section className="border-y border-slate-200/70 bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Opérationnel en trois gestes.</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          {steps.map((s, i) => (
            <li key={s.title} className="relative md:pr-8">
              <div className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-700 text-lg font-bold text-white" aria-hidden>{i + 1}</span>
                {i < steps.length - 1 && <span className="hidden h-px flex-1 bg-emerald-200 md:block" aria-hidden />}
              </div>
              <h3 className="mt-5 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 max-w-[38ch] text-slate-700">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ========================================================================== */
/* Tarifs                                                                      */
/* ========================================================================== */

function Pricing() {
  const included = ['10 postes de travail et comptes illimités', 'Patients, factures et stocks illimités', 'Transfert sécurisé de dossiers', 'Statistiques et export des données', 'Mises à jour incluses'];
  return (
    <section id="tarifs" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-emerald-800">Tarifs</p>
          <h2 className="max-w-[18ch] text-3xl font-bold tracking-tight sm:text-4xl">Gratuit pendant la phase de test.</h2>
          <p className="mt-4 max-w-[52ch] text-lg text-slate-700">Testez ClinicFlow avec votre équipe et vos vrais patients. Vous serez prévenu bien avant toute évolution tarifaire, et vos données restent exportables.</p>
        </div>
        <div className="rounded-[2rem] bg-white p-8 shadow-xl shadow-emerald-900/5 ring-1 ring-slate-200 sm:p-10">
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-bold tracking-tight">0</span>
            <span className="text-lg font-semibold text-slate-700">FCFA / mois</span>
          </div>
          <p className="mt-1 text-slate-600">Pendant toute la phase de test</p>
          <ul className="mt-8 space-y-3">
            {included.map(i => <li key={i} className="flex items-start gap-3 text-slate-800"><Check size={20} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> {i}</li>)}
          </ul>
          <Link to="/inscription" className="mt-8 flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 font-semibold text-white hover:bg-emerald-800">Créer ma clinique <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================== */
/* FAQ                                                                         */
/* ========================================================================== */

function Faq() {
  const qa = [
    ['Faut-il installer quelque chose ?', "Non. ClinicFlow fonctionne dans le navigateur (Chrome, Edge, Safari, Firefox). Sur téléphone ou tablette, vous pouvez l'ajouter à l'écran d'accueil comme une application."],
    ['Comment mes postes se connectent-ils ?', "Chaque appareil saisit une fois le code de votre clinique (par exemple GRACE-7K2Q), puis le code PIN du poste. Le code clinique reste mémorisé sur l'appareil."],
    ['Une autre clinique peut-elle voir mes patients ?', "Non. Les données sont isolées par clinique sur le serveur. Seul un code de partage que vous générez, avec l'accord du patient, permet de transmettre un dossier précis."],
    ['Que se passe-t-il si un PIN est perdu ?', "L'administrateur réinitialise le PIN du poste depuis l'onglet Personnel. L'ancien code cesse immédiatement de fonctionner."],
    ['La démo utilise-t-elle de vraies données ?', "Non. La démo crée une clinique fictive avec des patients inventés. Elle est supprimée automatiquement au bout de 7 jours."],
    ['Puis-je récupérer mes données ?', "Oui. L'administrateur peut télécharger l'export complet de sa clinique (patients, historiques, factures, stocks) à tout moment."],
  ];
  return (
    <section id="faq" className="scroll-mt-20 border-t border-slate-200/70 bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Questions fréquentes</h2>
        <div className="mt-10 space-y-3">
          {qa.map(([q, a]) => (
            <details key={q} className="group rounded-2xl bg-[#f7faf8] px-5 py-4 ring-1 ring-slate-200 open:bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown size={20} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 leading-relaxed text-slate-700">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
