import React from 'react';
import { ArrowRight, Compass, MapPin, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';

export const HomePage: React.FC = () => {
  const { setActivePage, language, isSiteMaximized } = useApp();

  return (
    <div className={`bg-slate-50 dark:bg-slate-950 ${isSiteMaximized ? 'flex-1 flex flex-col justify-between' : ''}`}>
      {/* Hero Section with Translucent Road & Bus Animation Behind Headline */}
      <section className="relative border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-br from-[#f9fbff] to-[#eef5ff] dark:from-[#0e1726] dark:to-[#132136] overflow-hidden">
        {/* Full-bleed Translucent Animated Corridor Road & Upright WMB Bus Backdrop */}
        <div
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          aria-hidden="true"
        >
          <svg
            className="w-full h-full opacity-35 dark:opacity-35"
            viewBox="0 0 1200 440"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern id="home-map-grid" width="38" height="38" patternUnits="userSpaceOnUse">
                <path
                  d="M 38 0 L 0 0 0 38"
                  fill="none"
                  stroke="currentColor"
                  className="text-blue-500/[0.10] dark:text-blue-300/[0.12]"
                  strokeWidth="1"
                />
              </pattern>
              <linearGradient id="home-road-asphalt" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#3c4654" />
                <stop offset="0.5" stopColor="#465262" />
                <stop offset="1" stopColor="#374150" />
              </linearGradient>
              <linearGradient id="home-bus-body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="0.55" stopColor="#f1f5f9" />
                <stop offset="1" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="home-bus-glass" x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0" stopColor="#93c5fd" />
                <stop offset="0.35" stopColor="#1e3a5f" />
                <stop offset="1" stopColor="#0f172a" />
              </linearGradient>
              <linearGradient id="home-bus-livery" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#092766" />
                <stop offset="0.65" stopColor="#1769df" />
                <stop offset="1" stopColor="#0284c7" />
              </linearGradient>
              <linearGradient id="home-bus-roof-ac" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f8fafc" />
                <stop offset="1" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="home-headlight-cone" x1="0" y1="0.5" x2="1" y2="0.5">
                <stop offset="0" stopColor="#fef08a" stopOpacity="0.6" />
                <stop offset="0.55" stopColor="#fef08a" stopOpacity="0.22" />
                <stop offset="1" stopColor="#fde68a" stopOpacity="0" />
              </linearGradient>
              <filter id="home-road-shadow" x="-10%" y="-20%" width="120%" height="150%">
                <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#092766" floodOpacity=".16" />
              </filter>
              <filter id="home-bus-shadow" x="-20%" y="-25%" width="140%" height="160%">
                <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#0f172a" floodOpacity=".34" />
              </filter>
            </defs>

            {/* Map Grid Backdrop */}
            <rect width="1200" height="440" fill="url(#home-map-grid)" />

            {/* Soft terrain contour lines */}
            <path
              d="M -40 95 Q 280 50 610 120 T 1240 80"
              fill="none"
              stroke="#1769df"
              strokeOpacity="0.14"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <path
              d="M -40 405 Q 340 365 680 410 T 1240 330"
              fill="none"
              stroke="#82b836"
              strokeOpacity="0.18"
              strokeWidth="2"
            />

            {/* Highway Road Surface sweeping behind headline (Left -> Right) */}
            <g filter="url(#home-road-shadow)">
              <path
                fill="none"
                stroke="#cbd5e1"
                className="dark:stroke-slate-700"
                strokeWidth="72"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M -80 370 C 120 370, 220 265, 420 250 C 600 235, 680 295, 860 250 C 1020 210, 1110 125, 1290 105"
              />
              <path
                fill="none"
                stroke="url(#home-road-asphalt)"
                strokeWidth="58"
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M -80 370 C 120 370, 220 265, 420 250 C 600 235, 680 295, 860 250 C 1020 210, 1110 125, 1290 105"
              />
              <path
                id="home-bus-route-path"
                fill="none"
                stroke="#f1f5f9"
                strokeOpacity="0.85"
                strokeWidth="2.6"
                strokeDasharray="18 18"
                strokeLinecap="round"
                d="M -80 370 C 120 370, 220 265, 420 250 C 600 235, 680 295, 860 250 C 1020 210, 1110 125, 1290 105"
              />
            </g>

            {/* Corridor Stop Boards along the road: WHERE -> TO -> GO? */}
            <g transform="translate(240 260)">
              <line x1="0" y1="0" x2="0" y2="-32" stroke="#1769df" strokeWidth="2" />
              <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#1769df" strokeWidth="3" />
              <rect x="-29" y="-56" width="58" height="22" rx="6" fill="#092766" />
              <text x="0" y="-41" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" letterSpacing="0.7">
                {language === 'hi' ? 'कहाँ' : 'WHERE'}
              </text>
            </g>

            <g transform="translate(650 236)">
              <line x1="0" y1="0" x2="0" y2="-34" stroke="#82b836" strokeWidth="2" />
              <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#82b836" strokeWidth="3" />
              <rect x="-22" y="-58" width="44" height="22" rx="6" fill="#1769df" />
              <text x="0" y="-43" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" letterSpacing="0.7">
                {language === 'hi' ? 'जाना' : 'TO'}
              </text>
            </g>

            <g transform="translate(1040 144)">
              <line x1="0" y1="0" x2="0" y2="-32" stroke="#0d7b74" strokeWidth="2" />
              <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#0d7b74" strokeWidth="3" />
              <rect x="-24" y="-56" width="48" height="22" rx="6" fill="#0d7b74" />
              <text x="0" y="-41" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800" letterSpacing="0.7">
                {language === 'hi' ? 'है?' : 'GO?'}
              </text>
            </g>

            {/* Upright Modern Aerodynamic WMB Express Coach driving smoothly behind the headline */}
            <g filter="url(#home-bus-shadow)">
              <g transform="translate(-72 -56) scale(1.12)">
                {/* Forward LED Headlight Cone */}
                <polygon points="134,37 188,25 188,51 134,43" fill="url(#home-headlight-cone)" />

                {/* Road Contact Shadow */}
                <ellipse cx="70" cy="55.5" rx="60" ry="4.2" fill="rgba(15,23,42,0.36)" />

                {/* Aerodynamic Roof HVAC Pod */}
                <path
                  d="M 32 8 Q 36 3 44 3 H 86 Q 94 3 97 8 Z"
                  fill="url(#home-bus-roof-ac)"
                  stroke="#94a3b8"
                  strokeWidth="0.7"
                />
                <line x1="46" y1="5.5" x2="84" y2="5.5" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />

                {/* Sleek Shark-Fin Roof GPS Antenna + Live Signal Pulse */}
                <path d="M 105 8 L 109 2 L 112 8 Z" fill="#092766" />
                <circle cx="109" cy="1.8" r="2.6" fill="#9ed14a" stroke="#ffffff" strokeWidth="1" />
                <circle cx="109" cy="1.8" r="3.5" fill="none" stroke="#9ed14a" strokeWidth="1.4" opacity="0.8">
                  <animate attributeName="r" values="3.5;13" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.85;0" dur="1.8s" repeatCount="indefinite" />
                </circle>

                {/* Main Sculpted Coach Shell with Raked Nose & Wheel Arches */}
                <path
                  fill="url(#home-bus-body)"
                  stroke="#64748b"
                  strokeWidth="0.9"
                  d="M 12 8 H 108 Q 123 8 128 19 L 135 36 Q 137 45 130 47 H 118 A 10 10 0 0 0 98 47 H 41 A 10 10 0 0 0 21 47 H 10 Q 5 47 5 40 V 14 Q 5 8 12 8 Z"
                />

                {/* Recessed Dark Wheel Arch Cavities */}
                <path d="M 20 47 A 11 11 0 0 1 42 47 Z" fill="#0f172a" />
                <path d="M 97 47 A 11 11 0 0 1 119 47 Z" fill="#0f172a" />

                {/* Lower Express Cobalt Livery Sweep & Lime Beltline */}
                <path
                  fill="url(#home-bus-livery)"
                  d="M 6 33 H 133 L 135 39 Q 135 43 129 44 H 119 A 11 11 0 0 0 97 44 H 42 A 11 11 0 0 0 20 44 H 8 Q 6 44 6 40 Z"
                />
                <path fill="#9ed14a" d="M 6 31 H 132 L 133 33.2 H 6 Z" />

                {/* Continuous Flush Panoramic Smoked Glass Band */}
                <path
                  fill="#0f172a"
                  d="M 11 12 H 119 Q 123 12 126 19 L 132 30 H 11 Q 8 30 8 27 V 15 Q 8 12 11 12 Z"
                />
                {/* Glass Bay Panes */}
                <rect x="11" y="13.5" width="21" height="15" rx="1.5" fill="url(#home-bus-glass)" />
                <rect x="34.5" y="13.5" width="21" height="15" rx="1.5" fill="url(#home-bus-glass)" />
                <rect x="58" y="13.5" width="21" height="15" rx="1.5" fill="url(#home-bus-glass)" />
                <rect x="81.5" y="13.5" width="17.5" height="15" rx="1.5" fill="url(#home-bus-glass)" />
                {/* Front Boarding Door Glass */}
                <path d="M 101.5 13.5 H 112 V 39 H 101.5 Z" fill="#1e293b" stroke="#475569" strokeWidth="0.6" />
                <rect x="103" y="15" width="7.5" height="13" rx="1" fill="url(#home-bus-glass)" />
                {/* Swept Panoramic Windshield */}
                <path
                  d="M 114.5 13.5 H 119 Q 122.5 13.5 125 19.5 L 129.5 29 H 114.5 Z"
                  fill="url(#home-bus-glass)"
                />
                {/* LED Route Matrix Badge inside Windshield */}
                <rect x="116" y="14.6" width="7.5" height="2.6" rx="0.6" fill="#090d16" />
                <rect x="117" y="15.4" width="5.5" height="1" rx="0.4" fill="#fbbf24" />

                {/* Subtle Glass Specular Reflections */}
                <line x1="16" y1="15" x2="21" y2="27" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="40" y1="15" x2="45" y2="27" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="64" y1="15" x2="69" y2="27" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.2" strokeLinecap="round" />
                <line x1="118" y1="19" x2="124" y2="27" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.4" strokeLinecap="round" />

                {/* Lower Luggage Bay Seam Lines */}
                <line x1="48" y1="34" x2="48" y2="44" stroke="#092766" strokeOpacity="0.55" strokeWidth="0.8" />
                <line x1="70" y1="34" x2="70" y2="44" stroke="#092766" strokeOpacity="0.55" strokeWidth="0.8" />
                <line x1="92" y1="34" x2="92" y2="44" stroke="#092766" strokeOpacity="0.55" strokeWidth="0.8" />

                {/* Side Branding */}
                <text x="50" y="40.2" fill="#ffffff" fontSize="4.6" fontWeight="800" letterSpacing=".7">
                  WMB EXPRESS
                </text>

                {/* Aerodynamic Front Wing Mirror */}
                <path d="M 125 18 L 132 16.5 L 132.5 23 L 128.5 23" fill="#0f172a" stroke="#64748b" strokeWidth="0.5" />

                {/* Front LED Headlight & DRL Cluster + Rear LED Taillight */}
                <path d="M 129 36 H 134.5 Q 136 38 134.5 40.5 H 129 Z" fill="#fef08a" />
                <rect x="131.5" y="37.2" width="3" height="1.8" rx="0.6" fill="#ffffff" />
                <rect x="5" y="32.5" width="2.4" height="7" rx="1" fill="#ef4444" />
                <circle cx="56" cy="42.5" r="0.9" fill="#fbbf24" />
                <circle cx="82" cy="42.5" r="0.9" fill="#fbbf24" />

                {/* Rear 5-Spoke Alloy Wheel */}
                <g transform="translate(31 47)">
                  <circle cx="0" cy="0" r="8" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                  <circle cx="0" cy="0" r="4.6" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
                  <g>
                    <circle cx="0" cy="0" r="1.4" fill="#334155" />
                    <line x1="0" y1="-4.2" x2="0" y2="4.2" stroke="#475569" strokeWidth="0.95" />
                    <line x1="-4" y1="-1.3" x2="4" y2="1.3" stroke="#475569" strokeWidth="0.95" />
                    <line x1="-2.5" y1="3.4" x2="2.5" y2="-3.4" stroke="#475569" strokeWidth="0.95" />
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="0 0 0"
                      to="360 0 0"
                      dur="0.85s"
                      repeatCount="indefinite"
                    />
                  </g>
                </g>

                {/* Front 5-Spoke Alloy Wheel */}
                <g transform="translate(108 47)">
                  <circle cx="0" cy="0" r="8" fill="#0f172a" stroke="#475569" strokeWidth="1" />
                  <circle cx="0" cy="0" r="4.6" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
                  <g>
                    <circle cx="0" cy="0" r="1.4" fill="#334155" />
                    <line x1="0" y1="-4.2" x2="0" y2="4.2" stroke="#475569" strokeWidth="0.95" />
                    <line x1="-4" y1="-1.3" x2="4" y2="1.3" stroke="#475569" strokeWidth="0.95" />
                    <line x1="-2.5" y1="3.4" x2="2.5" y2="-3.4" stroke="#475569" strokeWidth="0.95" />
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="0 0 0"
                      to="360 0 0"
                      dur="0.85s"
                      repeatCount="indefinite"
                    />
                  </g>
                </g>
              </g>

              <animateMotion dur="15s" repeatCount="indefinite" rotate="auto" begin="0s" calcMode="paced">
                <mpath href="#home-bus-route-path" />
              </animateMotion>
            </g>
          </svg>

          {/* Translucent gradient veil preserving text contrast over the animated road */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#f9fbff]/70 via-[#f9fbff]/40 to-transparent dark:from-[#0e1726]/75 dark:via-[#0e1726]/45 dark:to-transparent" />
        </div>

        {/* Foreground Hero Copy */}
        <div
          className={`relative z-10 mx-auto px-6 pt-8 pb-20 lg:pt-10 lg:pb-24 transition-all duration-200 ${
            isSiteMaximized ? 'max-w-full sm:px-12 lg:py-16' : 'max-w-[1200px]'
          }`}
        >
          <div className="max-w-2xl space-y-5">
            <p className="text-xs font-bold tracking-wider text-[#1769df] dark:text-[#79aaff] uppercase">
              {t('heroKicker', language)}
            </p>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#092766] dark:text-white leading-[1.08] text-balance">
              {t('heroTitleLine1', language)}
              <br />
              <span className="text-[#1769df] dark:text-[#79aaff]">{t('heroTitleLine2', language)}</span>
            </h1>
            <p className="max-w-xl pt-4 sm:pt-5 text-base sm:text-lg text-slate-700 dark:text-slate-200 leading-relaxed">
              {t('heroSubtitle', language)}
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={() => setActivePage('map')}
                className="inline-flex items-center gap-3 px-6 py-3.5 rounded-xl bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b] font-bold text-sm sm:text-base shadow-sm transition-colors"
              >
                <span>{t('heroPrimaryCta', language)}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('services')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:text-[#1769df] dark:hover:text-[#79aaff] transition-colors"
              >
                <span>{t('heroSecondaryCta', language)}</span>
                <ArrowRight className="w-4 h-4 text-[#1769df] dark:text-[#79aaff]" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section
        className={`mx-auto px-6 py-12 w-full transition-all duration-200 ${
          isSiteMaximized ? 'max-w-full sm:px-12' : 'max-w-[1200px]'
        }`}
      >
        <div className="grid md:grid-cols-3 gap-6">
          <div className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center mb-5">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#092766] dark:text-white">{t('step1Title', language)}</h3>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step1Desc', language)}
            </p>
          </div>

          <div className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-5">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#092766] dark:text-white">{t('step2Title', language)}</h3>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step2Desc', language)}
            </p>
          </div>

          <div className="p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center mb-5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#092766] dark:text-white">{t('step3Title', language)}</h3>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step3Desc', language)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
