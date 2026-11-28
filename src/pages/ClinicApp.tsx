import React, { useEffect, useState } from 'react';
import { useAuth } from '../store/AuthContext';
import { navigate, useDocumentTitle } from '../lib/router';
import { SplashScreen } from '../components/SplashScreen';
import LoginPage from './LoginPage';
import { ClinicLayout, WORKSTATION_LABELS } from '../components/ClinicLayout';
import { AdminDashboard } from '../components/dashboards/AdminDashboard';
import { ReceptionDashboard } from '../components/dashboards/ReceptionDashboard';
import { NurseDashboard } from '../components/dashboards/NurseDashboard';
import { DoctorDashboard } from '../components/dashboards/DoctorDashboard';
import {
  LabDashboard, RadiologyDashboard, PharmacyDashboard, CashierDashboard, HospitalDashboard, AccountingDashboard, SurgeryDashboard,
} from '../components/dashboards/SecondaryDashboards';
import { PatientHistory } from '../components/PatientHistory';
import { Modal } from '../components/ui/modal';
import { Btn } from '../components/ui/field';

export default function ClinicApp() {
  const { user, activeWorkstation, loading, clinic } = useAuth();
  useDocumentTitle(user ? `${WORKSTATION_LABELS[activeWorkstation || ''] ?? 'ClinicFlow'} | ${clinic?.name ?? 'ClinicFlow'}` : 'Connexion | ClinicFlow');
  const [welcomeDemo, setWelcomeDemo] = useState(false);

  useEffect(() => {
    if (window.location.pathname !== '/app') navigate('/app', { replace: true });
    if (new URLSearchParams(window.location.search).get('bienvenue') === 'demo') {
      setWelcomeDemo(true);
      window.history.replaceState(null, '', '/app');
    }
  }, []);

  if (loading) return <SplashScreen label="Ouverture de votre session…" />;
  if (!user) return <LoginPage />;

  const dashboards: Record<string, React.ReactNode> = {
    admin: <AdminDashboard />, reception: <ReceptionDashboard />, nurse: <NurseDashboard />, doctor: <DoctorDashboard />,
    lab: <LabDashboard />, radiology: <RadiologyDashboard />, surgery: <SurgeryDashboard />, pharmacy: <PharmacyDashboard />,
    cashier: <CashierDashboard />, hospitalization: <HospitalDashboard />, accounting: <AccountingDashboard />, records: <PatientHistory />,
  };

  return (
    <ClinicLayout>
      {dashboards[activeWorkstation || ''] ?? (
        <div className="py-24 text-center text-slate-600">
          <h2 className="text-2xl font-bold text-slate-800">Poste non configuré</h2>
          <p>Contactez l'administrateur de la clinique pour qu'il vous attribue un rôle.</p>
        </div>
      )}
      <Modal open={welcomeDemo} onClose={() => setWelcomeDemo(false)} title="Bienvenue dans votre clinique de démonstration">
        <div className="space-y-4 text-slate-700">
          <p>Vous êtes connecté en <strong>administrateur</strong>. Des patients fictifs sont déjà en cours de parcours : à l'accueil, chez le médecin, au labo, en pharmacie, hospitalisé et à la caisse.</p>
          <p>Utilisez le menu pour passer d'un poste à l'autre et faire avancer les patients. Pour tester un poste comme votre personnel, déconnectez-vous et utilisez le code clinique <strong className="font-mono">{clinic?.code}</strong> avec les PIN 1111 (réception), 2222 (consultation), 3333 (infirmerie)…</p>
          <p className="text-sm text-slate-600">Cette démo est supprimée automatiquement au bout de 7 jours.</p>
          <Btn className="w-full" size="lg" onClick={() => setWelcomeDemo(false)}>Commencer la visite</Btn>
        </div>
      </Modal>
    </ClinicLayout>
  );
}
