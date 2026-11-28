import React, { useState } from 'react';
import {
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LiveMapPage } from './LiveMapPage';
import { OperatorDashboard } from './OperatorDashboard';
import { DriverDashboard } from './DriverDashboard';
import { AdminDashboard } from './AdminDashboard';

export const WorkspacePage: React.FC = () => {
  const {
    account,
    logout,
    setActivePage,
    language,
    buses,
    routes,
    jumpToBusOnMap,
    isSiteMaximized,
  } = useApp();

  const hi = language === 'hi';
  const [tab, setTab] = useState<'overview' | 'profile'>('overview');

  if (!account) {
    return (
      <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md w-full p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center mx-auto">
            <UserIcon className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#092766] dark:text-white">
            {hi ? 'वर्कस्पेस में प्रवेश करें' : 'Sign in to open your workspace'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {hi
              ? 'यात्री, चालक या संचालक टूल उपयोग करने के लिए लॉग इन या साइन अप करें।'
              : 'Access Driver GPS trip broadcasting, Operator fleet schedules, or saved Passenger tools.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActivePage('auth')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-sm font-semibold transition-colors"
            >
              {hi ? 'लॉग इन / साइन अप' : 'Login / Sign up'}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('home')}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {hi ? 'होम पर जाएँ' : 'Back to Home'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (account.role === 'Operator') {
    return <OperatorDashboard />;
  }

  if (account.role === 'Driver') {
    return <DriverDashboard />;
  }

  if (account.role === 'Admin') {
    return <AdminDashboard />;
  }

  return (
    <div className="min-h-[calc(100vh-140px)] bg-slate-50 dark:bg-slate-950 py-10 flex-1">
      <div
        className={`mx-auto px-6 space-y-6 transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        {/* Workspace Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
              Where Is My Bus · {account.role} Workspace
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#092766] dark:text-white mt-1">
              {hi ? `स्वागत है, ${account.name}` : `Welcome, ${account.name}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{hi ? 'लॉग आउट' : 'Sign out'}</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-6 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'overview'
                ? 'border-[#1769df] text-[#1769df] dark:text-[#79aaff]'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            {hi ? 'अवलोकन' : 'Overview'}
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'profile'
                ? 'border-[#1769df] text-[#1769df] dark:text-[#79aaff]'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            {hi ? 'मेरी प्रोफ़ाइल' : 'My profile'}
          </button>
        </div>

        {tab === 'profile' ? (
          <div className="p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row gap-6 items-start">
            <div className="w-16 h-16 rounded-2xl bg-[#1769df] text-white font-bold text-2xl flex items-center justify-center shrink-0">
              {account.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 space-y-4 w-full">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">{account.name}</h2>
                <p className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff]">{account.role}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Email</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    {account.email}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Phone</div>
                  <div className="text-sm font-semibold font-mono-tabular text-slate-900 dark:text-white mt-1">
                    {account.phone}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* PASSENGER WORKSPACE */}
            {account.role === 'Passenger' && (
              <div className="space-y-6">
                <LiveMapPage embedded />

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {buses.slice(0, 6).map((b) => {
                    const r = routes.find((rt) => rt.id === b.routeId);
                    return (
                      <div
                        key={b.id}
                        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular font-bold text-sm text-[#092766] dark:text-white">
                            {b.number}
                          </span>
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            {b.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300">
                          {r?.code} · {r?.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToBusOnMap(b.number)}
                          className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                        >
                          {hi ? 'मैप पर ट्रैक करें →' : 'Track on map →'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </>
        )}
      </div>
    </div>
  );
};
