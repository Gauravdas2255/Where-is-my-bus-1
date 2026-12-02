import React, { useEffect, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AuthPage } from './components/AuthPage';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { LiveMapPage } from './components/LiveMapPage';
import { Navbar } from './components/Navbar';
import { ServicesPage } from './components/ServicesPage';
import { WorkspacePage } from './components/WorkspacePage';
import { AppProvider, useApp } from './context/AppContext';

const AppShell: React.FC = () => {
  const { activePage, account, isSiteMaximized, authLoading } = useApp();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  if (authLoading) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />

      <p className="mt-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
        Verifying your session...
      </p>

      <p className="mt-1 text-xs text-slate-400">
        Please wait
      </p>
    </div>
  );
}

  const isFullscreenMap = activePage === 'map' && Boolean(account);
  const isRoleDashboard =
    activePage === 'workspace' &&
    (account?.role === 'Operator' || account?.role === 'Driver' || account?.role === 'Admin');

  return (
    <div
      data-maximized={isSiteMaximized ? 'true' : 'false'}
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Navbar />
      <main className="flex-1 flex flex-col">
        {isFullscreenMap && <LiveMapPage />}
        {!account && activePage === 'home' && <HomePage />}
        {!account && activePage === 'services' && <ServicesPage />}
        {!account && activePage === 'about' && <AboutPage />}
        {!account && (activePage === 'auth' || activePage === 'map' || activePage === 'workspace') && (
          <AuthPage />
        )}
        {Boolean(account) && !isFullscreenMap && <WorkspacePage />}
      </main>
      {!isFullscreenMap && !isRoleDashboard && !isSiteMaximized && <Footer />}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
