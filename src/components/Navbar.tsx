import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Bus,
  Compass,
  Globe,
  Home,
  Info,
  LogIn,
  MapPin,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { PageView } from '../types/transit';

export const Navbar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    account,
    authRole,
    authMode,
    openLoginForRole,
    openAuthPage,
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    isSiteMaximized,
    toggleSiteMaximize,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const navItems: { id: PageView; label: string }[] = [
    { id: 'home', label: t('navHome', language) },
    { id: 'services', label: t('navServices', language) },
    { id: 'about', label: t('navAbout', language) },
  ];

  const handleNavigate = (page: PageView) => {
    setActivePage(page);
    setDrawerOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="w-full px-2.5 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Three lines menu button (logged out only) + single-line brand mark in top left corner */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            {!account && (
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-[#1769df] shrink-0"
                aria-label={language === 'hi' ? 'मेन्यू (तीन लाइन)' : 'Menu (Three lines)'}
                title={language === 'hi' ? 'मेन्यू (तीन लाइन)' : 'Menu (Three lines)'}
                aria-expanded={drawerOpen}
              >
                {drawerOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavigate(account ? 'workspace' : 'home')}
              className="flex items-center gap-1.5 sm:gap-2.5 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1769df] rounded-md"
            >
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/logo.png_37446751.png"
                  alt="Where Is My Bus"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </span>
              <span className="text-sm sm:text-[17px] font-bold tracking-tight text-[#092766] dark:text-slate-100 truncate">
                {t('brandName', language)}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean single-line text nav links + separate Login & Sign Up (hidden when logged in) */}
          {!account && (
            <nav
              className="hidden md:flex items-center gap-5 lg:gap-6 ml-auto mr-1 lg:mr-3"
              aria-label="Main navigation"
            >
              {navItems.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#1769df] dark:text-[#79aaff]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#092766] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#1769df] dark:bg-[#79aaff]" />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  openAuthPage('login');
                  setDrawerOpen(false);
                }}
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activePage === 'auth' && authMode === 'login'
                    ? 'text-[#1769df] dark:text-[#79aaff]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#092766] dark:hover:text-white'
                }`}
              >
                {t('navLogin', language)}
                {activePage === 'auth' && authMode === 'login' && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#1769df] dark:bg-[#79aaff]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  openAuthPage('signup');
                  setDrawerOpen(false);
                }}
                className={`relative py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  activePage === 'auth' && authMode === 'signup'
                    ? 'text-[#1769df] dark:text-[#79aaff]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#092766] dark:hover:text-white'
                }`}
              >
                {t('navSignUp', language)}
                {activePage === 'auth' && authMode === 'signup' && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#1769df] dark:bg-[#79aaff]" />
                )}
              </button>
            </nav>
          )}

          {/* Zone 3: Top-right utility toggles (Language, Light/Dark, Minimize/Maximize) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 sm:p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
                aria-label={language === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
                title={language === 'en' ? 'Switch to हिन्दी' : 'Switch to English'}
              >
                <Globe className="w-3.5 h-3.5 text-[#1769df] dark:text-[#79aaff] shrink-0" />
                <span>{language === 'en' ? 'हिन्दी' : 'EN'}</span>
              </button>

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center justify-center p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                title={theme === 'light' ? 'Dark mode' : 'Light mode'}
              >
                {theme === 'light' ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-400" />
                )}
              </button>

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

              <button
                type="button"
                onClick={toggleSiteMaximize}
                className="inline-flex items-center justify-center p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                aria-pressed={isSiteMaximized}
                aria-label={
                  isSiteMaximized
                    ? language === 'hi'
                      ? 'छोटा करें'
                      : 'Minimize'
                    : language === 'hi'
                      ? 'बड़ा करें'
                      : 'Maximize'
                }
                title={
                  isSiteMaximized
                    ? language === 'hi'
                      ? 'छोटा करें'
                      : 'Minimize'
                    : language === 'hi'
                      ? 'बड़ा करें'
                      : 'Maximize'
                }
              >
                {isSiteMaximized ? (
                  <Minimize2 className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Side Navigation Drawer opened by the three lines in top left corner (logged out only) */}
      {!account && drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Slide-out Drawer Panel */}
          <div
            className="relative w-80 max-w-[85vw] h-full bg-white dark:bg-slate-900 shadow-2xl border-r border-slate-200 dark:border-slate-800 flex flex-col z-10 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={language === 'hi' ? 'नेविगेशन मेन्यू' : 'Navigation menu'}
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg overflow-hidden bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/aistudio/logo.png_37446751.png"
                    alt="Where Is My Bus"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </span>
                <span className="font-bold text-base text-[#092766] dark:text-white">
                  {t('brandName', language)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors"
                aria-label={language === 'hi' ? 'मेन्यू बंद करें' : 'Close menu'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Portal Logins Section: Three Login Options (Driver, Operator, Admin) */}
            <div className="p-4 space-y-2.5 flex-1">
              <div className="px-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {language === 'hi' ? 'पोर्टल लॉगिन' : 'Portal Login'}
              </div>

              <button
                type="button"
                onClick={() => {
                  openLoginForRole('Driver');
                  setDrawerOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                  activePage === 'auth' && authRole === 'Driver'
                    ? 'border-[#1769df] bg-blue-50/70 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-700 hover:border-[#1769df] hover:bg-blue-50/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                    <Bus className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#092766] dark:text-white">
                      {language === 'hi' ? 'ड्राइवर लॉगिन' : 'Driver Login'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {language === 'hi' ? 'लाइव GPS व ट्रिप कंसोल' : 'Live GPS & trip console'}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  openLoginForRole('Operator');
                  setDrawerOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                  activePage === 'auth' && authRole === 'Operator'
                    ? 'border-[#1769df] bg-blue-50/70 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-700 hover:border-[#1769df] hover:bg-blue-50/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#092766] dark:text-white">
                      {language === 'hi' ? 'ऑपरेटर लॉगिन' : 'Operator Login'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {language === 'hi' ? 'बसें, ड्राइवर व समय-सारणी' : 'Fleet, drivers & schedules'}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  openLoginForRole('Admin');
                  setDrawerOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${
                  activePage === 'auth' && authRole === 'Admin'
                    ? 'border-[#1769df] bg-blue-50/70 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-700 hover:border-[#1769df] hover:bg-blue-50/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-slate-800 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#092766] dark:text-white">
                      {language === 'hi' ? 'एडमिन लॉगिन' : 'Admin Login'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {language === 'hi' ? 'सिस्टम नियंत्रण व निगरानी' : 'System oversight & controls'}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* Mobile Navigation Links (shown on small viewports where top nav is hidden) */}
              <div className="md:hidden pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <div className="px-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  {language === 'hi' ? 'पेज' : 'Pages'}
                </div>

                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activePage === 'home'
                      ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{t('navHome', language)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('services')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activePage === 'services'
                      ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Compass className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{t('navServices', language)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('about')}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activePage === 'about'
                      ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Info className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{t('navAbout', language)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    openAuthPage('login');
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activePage === 'auth' && authMode === 'login'
                      ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <LogIn className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{t('navLogin', language)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    openAuthPage('signup');
                    setDrawerOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    activePage === 'auth' && authMode === 'signup'
                      ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <UserPlus className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{t('navSignUp', language)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavigate('map')}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{t('navMap', language)}</span>
                </button>
              </div>
            </div>

            {/* Drawer Footer Controls */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-[#1769df] dark:text-[#79aaff]" />
                  <span>{language === 'en' ? 'हिन्दी' : 'English'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="w-3.5 h-3.5" />
                      <span>Dark</span>
                    </>
                  ) : (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span>Light</span>
                    </>
                  )}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
};
