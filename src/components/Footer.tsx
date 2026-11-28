import React from 'react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';

export const Footer: React.FC = () => {
  const { language } = useApp();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-[#092766] dark:bg-[#070d19] text-slate-200">
      <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-center sm:text-left">
        <span className="font-semibold text-white">{t('footerCopyright', language)}</span>
        <span className="text-slate-300">{t('tagline', language)}</span>
      </div>
    </footer>
  );
};
