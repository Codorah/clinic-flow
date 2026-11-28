import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/geist';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './store/AuthContext';
import { ToastProvider } from './lib/toast';
import { InstallProvider } from './lib/install';
import { SyncProvider } from './lib/sync';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user" : toutes les animations respectent la préférence système "réduire les animations" */}
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <InstallProvider>
            <SyncProvider>
              <App />
            </SyncProvider>
          </InstallProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  </StrictMode>,
);
