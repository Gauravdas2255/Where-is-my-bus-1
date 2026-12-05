import React, { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';

import {
  AlertTriangle,
  ArrowLeftRight,
  Battery,
  BatteryCharging,
  BatteryLow,
  Bell,
  Building2,
  Bus,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crosshair,
  Headphones,
  Home,
  Info,
  LogOut,
  MapPin,
  Menu,
  Pause,
  PhoneCall,
  Play,
  Route as RouteIcon,
  Settings,
  ShieldAlert,
  Square,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DriverTrip } from '../types/transit';
import { InteractiveMap } from './InteractiveMap';
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000';

type ApiOperatorDriver = {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  companyId?: string | null;
  assignedBusId?: string | null;
  status: string;
};

async function operatorApi<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Your session has expired. Please log in again.');
  }

  const token = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }

  return data as T;
}

type DriverSection =
  | 'dashboard'
  | 'trip-control'
  | 'bus-details'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'support';

interface DriverNotification {
  id: string;
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi: string;
  timeLabel: string;
  severity: 'warning' | 'info' | 'success';
  read: boolean;
}

interface DriverSettingsState {
  conductorName: string;
  conductorPhone: string;
  handoverThreshold: number;
  autoHandoverEnabled: boolean;
  highAccuracyGps: boolean;
}

const SIDEBAR_BUS_IMAGE = '/src/assets/images/operator_sidebar_bus_1795852162387.jpg';
const DRIVER_AVATAR_IMAGE = '/src/assets/images/driver_avatar_1795853175938.jpg';

function formatElapsed(ms: number): string {
  const secs = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(secs / 3600)).padStart(2, '0');
  const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatHeaderDateTime(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const day = date.toLocaleDateString('en-US', { day: '2-digit' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${weekday}, ${day} ${month} ${year} · ${time}`;
}

function formatShortDate(date: Date): string {
  const day = date.toLocaleDateString('en-US', { day: '2-digit' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const DriverDashboard: React.FC = () => {
  const {
    account,
    setAccount,
    logout,
    language,
    buses,
    routes,
    stops,
    driverTrip,
    startDriverTrip,
    endDriverTrip,
    driverGpsCoords,
    setDriverGpsCoords,
    gpsEnabled,
    gpsAcquiring: isAcquiringGps,
    gpsStatus,
    gpsLastUpdatedAt: lastGpsUpdatedAt,
    gpsFixReceived,
    startDriverGps,
    stopDriverGps,
    selectBusByNumber,
    jumpToBusOnMap,
    completedTripCount,
  } = useApp();

  const hi = language === 'hi';
// Verified Driver assignment from the backend database.
const [driverProfile, setDriverProfile] = useState<{
  uid: string;
  companyId: string;
  companyName: string;
  assignedBusId: string;
  busNumber: string;
  route: string;
  busType: string;
  capacity: number | null;
  status: string;
} | null>(null);

const [driverProfileLoading, setDriverProfileLoading] = useState(true);
const [driverProfileError, setDriverProfileError] = useState('');

useEffect(() => {
  let cancelled = false;

  const loadDriverProfile = async () => {
    setDriverProfileLoading(true);
    setDriverProfileError('');

    try {
      const result = await operatorApi<{
        profile: NonNullable<typeof driverProfile>;
      }>('/api/driver/profile');

      if (!cancelled) {
        setDriverProfile(result.profile);
      }
    } catch (error) {
      if (!cancelled) {
        setDriverProfileError(
          error instanceof Error
            ? error.message
            : 'Unable to load your assigned bus.'
        );
      }
    } finally {
      if (!cancelled) {
        setDriverProfileLoading(false);
      }
    }
  };

  loadDriverProfile();

  return () => {
    cancelled = true;
  };
}, []);
  const [section, setSection] = useState<DriverSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [sidebarBusImgFailed, setSidebarBusImgFailed] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'warning' | 'error' } | null>(null);

    // Company and bus are read-only values from the verified database profile.
  const confirmedCompany = driverProfile?.companyName || '';

  const selectedDriverBus = driverProfile?.busNumber || '';

  const ownerBuses = useMemo(
    () =>
      driverProfile
        ? [
            {
              number: driverProfile.busNumber,
              route: driverProfile.route,
              busType: driverProfile.busType,
              capacity: driverProfile.capacity,
              isActive: true,
            },
          ]
        : [],
    [driverProfile]
  );

const [elapsedText, setElapsedText] = useState('00:00:00');

// Battery & Handover State
// Battery & Handover State
const [batteryLevel, setBatteryLevel] = useState<number>(85);
const [batteryAvailable, setBatteryAvailable] = useState(false);
const [isCharging, setIsCharging] = useState<boolean>(false);
const [batterySource, setBatterySource] = useState<'device' | 'simulated' | 'unavailable'>('unavailable');
const [handoverTriggered, setHandoverTriggered] = useState<boolean>(false);
  const [settings, setSettings] = useState<DriverSettingsState>(() => {
    if (account) {
      try {
        const saved = JSON.parse(localStorage.getItem(`wmb-driver-settings:${account.email}`) || 'null');
        if (saved) return saved;
      } catch {
        // ignore
      }
    }
    return {
  conductorName: '',
  conductorPhone: '',
  handoverThreshold: 15,
  autoHandoverEnabled: true,
  highAccuracyGps: true,
  };
  });

  // Notifications
  const [notifications, setNotifications] = useState<DriverNotification[]>([]);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');

  // Support message form
  const [supportIssue, setSupportIssue] = useState('Traffic / Route Delay');
  const [supportNote, setSupportNote] = useState('');

  // Clock updater
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Elapsed timer while trip is running
  useEffect(() => {
    if (!driverTrip) {
      setElapsedText('00:00:00');
      return;
    }
    const update = () => setElapsedText(formatElapsed(Date.now() - driverTrip.startedAt));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [driverTrip]);

  // Real Browser Battery Status API (with graceful fallback)
  useEffect(() => {
    let batteryObj: {
      level: number;
      charging: boolean;
      addEventListener: (ev: string, fn: () => void) => void;
      removeEventListener: (ev: string, fn: () => void) => void;
    } | null = null;
   const syncBattery = () => {
  if (!batteryObj) return;
  setBatteryLevel(Math.round(batteryObj.level * 100));
  setIsCharging(Boolean(batteryObj.charging));
  setBatterySource('device');
  setBatteryAvailable(true);
};
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<typeof batteryObj>;
    };
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((bat) => {
          if (!bat) return;
          batteryObj = bat;
          syncBattery();
          bat.addEventListener('levelchange', syncBattery);
          bat.addEventListener('chargingchange', syncBattery);
        })
        .catch(() => {
  setBatteryAvailable(false);
  setBatterySource('unavailable');
});
    }
    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', syncBattery);
        batteryObj.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Cleanup geolocation on unmount


  // Automatic Handover trigger when battery falls below threshold
  useEffect(() => {
   if (
  batteryAvailable &&
  settings.autoHandoverEnabled &&
  !isCharging &&
  batteryLevel < settings.handoverThreshold &&
  !handoverTriggered
) {
      setHandoverTriggered(true);
      setNotifications((prev) => [
        {
          id: `handover-${Date.now()}`,
          title: `Auto Handover Triggered (${batteryLevel}% battery)`,
          titleHi: `ऑटो हैंडओवर सक्रिय (${batteryLevel}% बैटरी)`,
          subtitle: `Tracking linked to Conductor (${settings.conductorName}) & Admin notified.`,
          subtitleHi: `ट्रैकिंग कंडक्टर (${settings.conductorName}) से जुड़ी व एडमिन को सूचना भेजी गई।`,
          timeLabel: formatClock(Date.now()),
          severity: 'warning',
          read: false,
        },
        ...prev,
      ]);
      setToast({
        text: hi
          ? `बैटरी ${batteryLevel}% से कम है — कंडक्टर को ऑटो हैंडओवर सक्रिय किया गया।`
          : `Battery at ${batteryLevel}% — Auto Handover transferred to Conductor (${settings.conductorName}) & Admin notified.`,
        tone: 'warning',
      });
    }
 }, [batteryAvailable, batteryLevel, isCharging, settings.autoHandoverEnabled, settings.handoverThreshold, settings.conductorName, handoverTriggered, hi]);

  const showToast = (text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Use only the authenticated Driver's database-verified assignment.
const activeBusNumber =
  driverTrip?.busNumber || driverProfile?.busNumber || '';

const routeDisplayLabel = driverProfile?.route || 'Route not assigned';

// Focus the assigned bus on the embedded map when available.
useEffect(() => {
  if (activeBusNumber) {
    selectBusByNumber(activeBusNumber);
  }
}, [activeBusNumber, selectBusByNumber]);

  // Driver trip history from localStorage
  const tripHistory = useMemo(() => {
    if (!account) return [];
    try {
      const hist = JSON.parse(localStorage.getItem(`wmb-trip-history:${account.email}`) || '[]');
      return Array.isArray(hist) ? (hist as DriverTrip[]) : [];
    } catch {
      return [];
    }
  }, [account, completedTripCount, driverTrip]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const toggleDriverGps = () => {
    if (isAcquiringGps) {
      showToast('GPS location is still being acquired.', 'warning');
      return;
    }

    if (gpsEnabled) {
      if (driverTrip) {
        showToast('GPS stays active while trip is running.', 'warning');
        return;
      }

      stopDriverGps();
      showToast('GPS turned off.');
      return;
    }

    startDriverGps(settings.highAccuracyGps);
    showToast('Requesting genuine GPS location...');
  };

  

  const handleStartTrip = async () => {
  if (
    !gpsEnabled ||
    !gpsFixReceived ||
    !driverGpsCoords ||
    !lastGpsUpdatedAt
  ) {
    showToast(
      hi
        ? 'यात्रा शुरू करने से पहले वास्तविक GPS लोकेशन प्राप्त करें।'
        : 'Please obtain a genuine GPS location before starting your trip.',
      'warning'
    );
    return;
  }

  const gpsAge = Date.now() - lastGpsUpdatedAt;

  if (gpsAge < 0 || gpsAge > 15000) {
    

    showToast(
      hi
        ? 'GPS लोकेशन पुरानी है। कृपया नई लोकेशन प्राप्त करें।'
        : 'GPS location is outdated. Please refresh your GPS location.',
      'warning'
    );
    return;
  }

  if (!selectedDriverBus) {
    showToast(
      hi
        ? 'कृपया पहले अपनी निर्धारित बस चुनें।'
        : 'Please select your assigned bus first.',
      'error'
    );
    return;
  }

  try {
    const result = await operatorApi<{ busNumber: string }>(
      '/api/driver/trips/start',
      { method: 'POST' }
    );

    const tripBusNumber = result.busNumber || selectedDriverBus;

        startDriverTrip(tripBusNumber);

    setNotifications((prev) => [
      {
        id: `trip-start-${Date.now()}`,
        title: `Trip Started · ${tripBusNumber}`,
        titleHi: `यात्रा शुरू · ${tripBusNumber}`,
        subtitle: `${confirmedCompany} · ${routeDisplayLabel}`,
        subtitleHi: `${confirmedCompany} · ${routeDisplayLabel}`,
        timeLabel: formatClock(Date.now()),
        severity: 'success',
        read: false,
      },
      ...prev,
    ]);

    showToast(
      hi
        ? `${tripBusNumber} पर यात्रा शुरू हुई।`
        : `Trip started on ${tripBusNumber}.`
    );
  } catch (error) {

    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to start trip. Please try again.',
      'error'
    );
  }
};

const handleEndTrip = async () => {
  try {
    await operatorApi('/api/driver/trips/end', {
      method: 'POST',
    });

    // AppContext handles GPS cleanup and trip state.
    endDriverTrip();

    showToast(
      hi
        ? 'यात्रा समाप्त हुई और इतिहास में सहेजी गई।'
        : 'Trip ended and saved to your trip history.'
    );
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to end trip. Please try again.',
      'error'
    );
  }
};

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (account) {
      localStorage.setItem(`wmb-driver-settings:${account.email}`, JSON.stringify(settings));
    }
    showToast(hi ? 'ड्राइवर सेटिंग्स सहेजी गईं।' : 'Driver settings saved.');
  };

  const handleSendSupportAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = supportNote.trim() || `${supportIssue} reported on ${activeBusNumber}`;
    setNotifications((prev) => [
      {
        id: `sos-${Date.now()}`,
        title: `Dispatch Alert Sent · ${supportIssue}`,
        titleHi: `डिस्पैच अलर्ट भेजा गया · ${supportIssue}`,
        subtitle: msg,
        subtitleHi: msg,
        timeLabel: formatClock(Date.now()),
        severity: 'warning',
        read: false,
      },
      ...prev,
    ]);
    setSupportNote('');
    showToast(
      hi ? 'ऑपरेटर और एडमिन को सहायता संदेश भेजा गया।' : 'Support alert dispatched to Operator & Admin.'
    );
  };

  const driverDisplayName = (account?.name || 'Rajesh Kumar').replace(/\s*\(Driver\)\s*|\s*\(चालक\)\s*/gi, '');

  const navItems: { id: DriverSection; label: string; labelHi: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', labelHi: 'डैशबोर्ड', icon: <Home className="w-4 h-4" /> },
    { id: 'trip-control', label: 'Trip Control', labelHi: 'यात्रा नियंत्रण', icon: <Play className="w-4 h-4" /> },
    { id: 'bus-details', label: 'Bus Details', labelHi: 'बस विवरण', icon: <Bus className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      labelHi: 'सूचनाएँ',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadCount,
    },
    { id: 'profile', label: 'Profile', labelHi: 'प्रोफ़ाइल', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', labelHi: 'सेटिंग्स', icon: <Settings className="w-4 h-4" /> },
    { id: 'support', label: 'Help & Support', labelHi: 'सहायता', icon: <Headphones className="w-4 h-4" /> },
  ];

  const isLowBattery =
  batteryAvailable && batteryLevel < settings.handoverThreshold && !isCharging;
  const lastUpdatedLabel = lastGpsUpdatedAt
    ? `${hi ? 'अंतिम अपडेट' : 'Last Updated'} ${formatClock(lastGpsUpdatedAt)}`
    : driverTrip
      ? `${hi ? 'अंतिम अपडेट' : 'Last Updated'} ${formatClock(driverTrip.startedAt)}`
      : hi
        ? 'तैयार स्थिति'
        : 'Ready to broadcast';

  return (
    <div className="min-h-[calc(100dvh-64px)] flex bg-[#f3f6fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Dark Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-16 left-0 z-40 w-64 shrink-0 h-[calc(100dvh-64px)] bg-gradient-to-b from-[#0f2544] via-[#0c1d38] to-[#081326] text-white flex flex-col justify-between transition-transform duration-200 border-r border-[#1a335a] ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Lockup */}
          <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0f2544] flex items-center justify-center shrink-0 shadow-sm">
                <Bus className="w-5 h-5 text-[#1769df]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight truncate">Where Is My Bus</div>
                <div className="text-[11px] text-slate-300 truncate">
                  {hi ? 'चालक कंसोल' : 'Driver Console'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="px-3 py-3 space-y-1 overflow-y-auto flex-1" aria-label="Driver navigation">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1769df] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{hi ? item.labelHi : item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 hover:text-white text-[13px] font-semibold whitespace-nowrap transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{hi ? 'लॉग आउट' : 'Logout'}</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom Bus Artwork */}
        <div className="relative h-32 shrink-0 overflow-hidden border-t border-white/10 bg-[#081326]">
          {!sidebarBusImgFailed ? (
            <img
              src={SIDEBAR_BUS_IMAGE}
              alt="Coach bus fleet"
              referrerPolicy="no-referrer"
              onError={() => setSidebarBusImgFailed(true)}
              className="w-full h-full object-cover opacity-90"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-t from-[#061020] to-[#122d54]">
              <Bus className="w-12 h-12 text-[#79aaff]/70" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#081326]/80 via-transparent to-[#0c1d38]/60 pointer-events-none" />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Driver Header Bar */}
        <header className="px-4 sm:px-6 lg:px-8 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Open driver sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#092766] dark:text-white tracking-tight truncate">
                {hi ? `नमस्ते, ${driverDisplayName}` : `Hello, ${driverDisplayName}`}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {hi ? 'सुरक्षित चलाएँ। स्मार्ट यात्रा करें।' : 'Drive Safe. Travel Smart.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span
                className={`w-2 h-2 rounded-full ${
                  driverGpsCoords || driverTrip ? 'bg-emerald-500' : 'bg-emerald-500'
                }`}
                aria-hidden="true"
              />
              <span>
                {driverGpsCoords
                  ? hi
                    ? 'लाइव GPS'
                    : 'Live GPS'
                  : driverTrip
                    ? hi
                      ? 'ऑनलाइन · ट्रिप'
                      : 'Online · Trip'
                    : hi
                      ? 'ऑनलाइन'
                      : 'Online'}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-1.5 text-xs font-medium font-mono-tabular text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 pl-3">
              <span>{formatHeaderDateTime(nowClock)}</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((p) => !p)}
                className="flex items-center gap-1.5 p-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-[#1769df] transition-colors"
                aria-expanded={profileMenuOpen}
                aria-label="Driver profile menu"
              >
                <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1769df] text-white font-bold text-xs flex items-center justify-center">
                  {!avatarImgFailed ? (
                    <img
                      src={DRIVER_AVATAR_IMAGE}
                      alt={driverDisplayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{driverDisplayName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 mr-1" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30">
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-[#092766] dark:text-white truncate">
                      {driverDisplayName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {account?.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('profile');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <UserIcon className="w-3.5 h-3.5" />
                    <span>{hi ? 'प्रोफ़ाइल व इतिहास' : 'Profile & History'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>{hi ? 'सेटिंग्स' : 'Settings'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{hi ? 'लॉग आउट' : 'Logout'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Toast Banner */}
        {toast && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                toast.tone === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                  : toast.tone === 'warning'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              }`}
              role="status"
            >
              <span>{toast.text}</span>
              <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Section Body */}
        <div className="p-4 sm:p-6 lg:p-7 space-y-5 flex-1">
          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {section === 'dashboard' && (
            <div className="space-y-5">
              {/* Row 1: 4 Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                    <Bus className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'बस नंबर' : 'Bus No.'}
                    </div>
                    <div className="text-lg font-bold font-mono-tabular text-[#092766] dark:text-white mt-0.5 truncate">
                      {activeBusNumber}
                    </div>
                    <div className="mt-1 inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                      {driverTrip ? (hi ? 'यात्रा पर' : 'On Trip') : hi ? 'असाइन की गई' : 'Assigned'}
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                    <RouteIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'मार्ग' : 'Route'}
                    </div>
                <div className="text-base font-bold text-[#092766] dark:text-white mt-0.5 truncate">
                {routeDisplayLabel}
                </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'यात्रा तिथि' : 'Trip Date'}
                    </div>
                    <div className="text-lg font-bold font-mono-tabular text-[#092766] dark:text-white mt-0.5">
                      {formatShortDate(nowClock)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {hi ? '(आज)' : '(Today)'}
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#092766] dark:text-slate-200 flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'यात्रा स्थिति' : 'Trip Status'}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                          driverTrip
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            driverTrip ? 'bg-emerald-500' : 'bg-[#1769df]'
                          }`}
                          aria-hidden="true"
                        />
                        {driverTrip ? (hi ? 'सक्रिय' : 'Active') : hi ? 'तैयार' : 'Ready'}
                      </span>
                    </div>
                    {driverTrip && (
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
                        {elapsedText}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 2: Dark Navy Hero Trip Control + Embedded Live Map */}
              <div className="rounded-2xl bg-gradient-to-br from-[#0f2544] via-[#10294d] to-[#0a1a33] text-white p-5 sm:p-6 grid xl:grid-cols-[1fr_1.08fr] gap-6 items-stretch shadow-sm">
                {/* Left Trip Control Panel */}
                <div className="flex flex-col justify-between space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Play className="w-4 h-4 text-[#79aaff] fill-[#79aaff]" />
                        <h2 className="text-lg font-bold">{hi ? 'यात्रा नियंत्रण' : 'Trip Control'}</h2>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {hi ? 'रीयल-टाइम में अपनी यात्रा की स्थिति प्रबंधित करें' : 'Manage your trip status in real-time'}
                      </p>
                    </div>

                    {driverTrip && (
                      <div className="px-3 py-1 rounded-lg bg-white/10 border border-white/15 font-mono-tabular text-xs font-bold text-emerald-300">
                        {elapsedText}
                      </div>
                    )}
                  </div>

                  {/* Verified Company and Assigned Bus - Read Only */}
<div className="grid sm:grid-cols-2 gap-3">
  <div className="space-y-1">
    <span className="text-[11px] font-semibold text-slate-300">
      Company
    </span>
    <div className="h-9 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white flex items-center">
      <span className="truncate font-semibold">
        {confirmedCompany || 'Not assigned'}
      </span>
    </div>
  </div>

  <div className="space-y-1">
    <span className="text-[11px] font-semibold text-slate-300">
      Assigned Bus
    </span>
    <div className="h-9 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white flex items-center">
      <span className="truncate font-mono-tabular font-semibold">
        {selectedDriverBus || 'Not assigned'}
      </span>
    </div>
  </div>
</div>

                  {/* 3-Step Visual Progress Stepper */}
                  <div className="relative py-2">
                    <div
                      className="absolute top-6 left-[16%] right-[16%] h-1 bg-white/15 rounded-full"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          driverTrip ? 'w-1/2 bg-emerald-400' : gpsEnabled ? 'w-1/4 bg-emerald-400' : 'w-0 bg-emerald-400'
                        }`}
                      />
                    </div>

                    <div className="relative grid grid-cols-3 gap-2 text-center">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${
                            driverTrip
                              ? 'bg-emerald-500 border-emerald-300 text-white'
                              : gpsEnabled
                                ? 'bg-emerald-500/80 border-emerald-300 text-white'
                                : 'bg-white/10 border-white/25 text-slate-300'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold mt-2">
                          {hi ? 'यात्रा शुरू' : 'Trip Started'}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-300">
                          {driverTrip
                            ? `(${formatClock(driverTrip.startedAt)})`
                            : gpsEnabled
                              ? hi
                                ? '(GPS तैयार)'
                                : '(GPS Ready)'
                              : hi
                                ? '(पहले GPS चालू करें)'
                                : '(Enable GPS first)'}
                        </div>
                      </div>

                      <div className="flex flex-col items-center">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${
                            driverTrip
                              ? 'bg-[#1769df] border-blue-300 text-white shadow-sm'
                              : 'bg-white/10 border-white/25 text-slate-300'
                          }`}
                        >
                          <Bus className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold mt-2">
                          {hi ? 'मार्ग पर' : 'On Route'}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {driverTrip ? (hi ? '(चल रही है)' : '(Running)') : hi ? '(प्रतीक्षारत)' : '(Standby)'}
                        </div>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center border-2 bg-white/10 border-white/25 text-slate-300">
                          <Check className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold mt-2">
                          {hi ? 'यात्रा समाप्त' : 'Trip End'}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {driverTrip ? (hi ? '(बाकी)' : '(Pending)') : hi ? '(पूर्ण)' : '(Ready)'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 1: Enable GPS (Required before Start Trip) | Step 2: Start / End Trip */}
                  <div className="space-y-2.5 pt-1">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={toggleDriverGps}
                        className={`h-11 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                          gpsEnabled
                            ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                            : 'bg-amber-400 hover:bg-amber-300 text-[#0f2544] shadow-sm'
                        }`}
                      >
                        <Crosshair className="w-4 h-4" />
                        <span>
                          {gpsEnabled
                            ? hi
                              ? 'GPS सक्रिय (चालू)'
                              : 'GPS Enabled'
                            : hi
                              ? 'GPS चालू करें (अनिवार्य)'
                              : 'Enable GPS'}
                        </span>
                      </button>

                      {!driverTrip ? (
                        <button
                          type="button"
                          onClick={handleStartTrip}
                          disabled={!gpsEnabled || !selectedDriverBus}
                          className={`h-11 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm ${
                            gpsEnabled && selectedDriverBus
                              ? 'bg-[#1769df] hover:bg-[#1f74f0] text-white'
                              : 'bg-white/10 text-slate-400 border border-white/15 cursor-not-allowed'
                          }`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>{hi ? 'यात्रा शुरू करें' : 'Start Trip'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleEndTrip}
                          className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                        >
                          <Pause className="w-4 h-4" />
                          <span>{hi ? 'यात्रा समाप्त करें' : 'End Trip'}</span>
                        </button>
                      )}
                    </div>
                    {!driverTrip && !gpsEnabled && (
                      <p className="text-[11px] text-amber-300 font-medium text-center">
                        {hi
                          ? 'यात्रा शुरू करने से पहले ऊपर "GPS चालू करें" बटन दबाएँ।'
                          : 'Enable GPS first to unlock Start Trip for your selected owner bus.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Embedded Live Map */}
                <div className="relative rounded-xl overflow-hidden border border-white/15 bg-slate-900 min-h-[270px]">
                  <InteractiveMap compact />
                  <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shadow-sm">
                    <span>→</span>
                    <span>{driverTrip || driverGpsCoords ? (hi ? 'लाइव' : 'Live') : hi ? 'तैयार' : 'Ready'}</span>
                  </div>
                  <div className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-sm flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#1769df]" />
                    <span>{lastUpdatedLabel}</span>
                  </div>
                </div>
              </div>

              {/* Row 3: Battery Status | Automatic Handover | Notifications */}
              <div className="grid lg:grid-cols-3 gap-5">
                {/* Battery Status */}
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {isLowBattery ? (
                        <BatteryLow className="w-5 h-5 text-rose-600" />
                      ) : isCharging ? (
                        <BatteryCharging className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Battery className="w-5 h-5 text-emerald-600" />
                      )}
                      <h3 className="text-base font-bold text-[#092766] dark:text-white">
                        {hi ? 'बैटरी स्थिति' : 'Battery Status'}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {batterySource === 'device'
                        ? (hi ? 'डिवाइस' : 'Device')
                        : batterySource === 'simulated'
                        ? (hi ? 'टेस्ट' : 'Test')
                        : (hi ? 'अनुपलब्ध' : 'Unavailable')}
                    </span>
                  </div>

                  <div className="space-y-3">
  <div className="flex items-center gap-3">
    <div className="w-12 h-7 rounded-lg border-2 border-emerald-600 p-0.5 flex items-center">
      <div
        className={`h-full rounded-sm transition-all ${
          isLowBattery ? 'bg-rose-500' : 'bg-emerald-500'
        }`}
        style={{
          width: batteryAvailable ? `${Math.max(8, batteryLevel)}%` : '0%',
        }}
      />
    </div>

    <span className="text-3xl font-bold font-mono-tabular text-[#092766] dark:text-white">
      {batteryAvailable ? `${batteryLevel}%` : '--'}
    </span>
  </div>

  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
    <div
      className={`h-full rounded-full transition-all ${
        isLowBattery
          ? 'bg-rose-500'
          : batteryLevel < 35
            ? 'bg-amber-500'
            : 'bg-emerald-500'
      }`}
      style={{ width: batteryAvailable ? `${batteryLevel}%` : '0%' }}
    />
  </div>

  <div
    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
      !batteryAvailable
        ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
        : isLowBattery
          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
          : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
    }`}
  >
    {!batteryAvailable || isLowBattery ? (
      <AlertTriangle className="w-4 h-4 shrink-0" />
    ) : (
      <CheckCircle2 className="w-4 h-4 shrink-0" />
    )}

    <span>
      {!batteryAvailable
        ? hi
          ? 'बैटरी रीडिंग उपलब्ध नहीं है'
          : 'Battery reading unavailable'
        : isLowBattery
          ? hi
            ? 'कम बैटरी! ऑटो हैंडओवर सक्रिय'
            : 'Low battery! Auto handover active'
          : hi
            ? 'बैटरी पर्याप्त है'
            : 'Battery is sufficient'}
    </span>
  </div>
</div>
</div>

                {/* Automatic Handover */}
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="w-5 h-5 text-[#1769df]" />
                      <h3 className="text-base font-bold text-[#092766] dark:text-white">
                        {hi ? 'स्वचालित हैंडओवर' : 'Automatic Handover'}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {hi
                      ? `यदि आपके फ़ोन की बैटरी ${settings.handoverThreshold}% से कम हो जाती है, तो यह स्वतः कंडक्टर (${settings.conductorName}) के डिवाइस से जुड़ जाएगा और एडमिन को सूचित करेगा।`
                      : `If your phone battery goes below ${settings.handoverThreshold}%, it will automatically connect with the Conductor's device (${settings.conductorName}) and notify the Admin.`}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSettings((s) => ({ ...s, autoHandoverEnabled: !s.autoHandoverEnabled }));
                        showToast(
                          settings.autoHandoverEnabled
                            ? hi
                              ? 'ऑटो हैंडओवर रोका गया।'
                              : 'Auto Handover paused.'
                            : hi
                              ? 'ऑटो हैंडओवर सक्रिय।'
                              : 'Auto Handover activated.'
                        );
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                        handoverTriggered
                          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                          : settings.autoHandoverEnabled
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {handoverTriggered
                          ? hi
                            ? 'कंडक्टर को हैंडओवर सक्रिय'
                            : 'Handed Over to Conductor'
                          : settings.autoHandoverEnabled
                            ? hi
                              ? 'ऑटो हैंडओवर: सक्रिय'
                              : 'Auto Handover: Active'
                            : hi
                              ? 'ऑटो हैंडओवर: बंद'
                              : 'Auto Handover: Paused'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (handoverTriggered) {
                          setHandoverTriggered(false);
                          showToast(hi ? 'नियंत्रण वापस लिया गया।' : 'Driver device control reclaimed.');
                        } else {
                          setHandoverTriggered(true);
                          showToast(
                            hi
                              ? `कंडक्टर (${settings.conductorName}) को मैनुअल हैंडओवर भेजा गया।`
                              : `Manual handover linked to Conductor (${settings.conductorName}).`,
                            'warning'
                          );
                        }
                      }}
                      className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                    >
                      {handoverTriggered
                        ? hi
                          ? 'नियंत्रण वापस लें'
                          : 'Reclaim'
                        : hi
                          ? 'टेस्ट हैंडओवर'
                          : 'Handover Now'}
                    </button>
                  </div>
                </div>

                {/* Notifications */}
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-5 h-5 text-[#092766] dark:text-[#79aaff]" />
                      <h3 className="text-base font-bold text-[#092766] dark:text-white">
                        {hi ? 'सूचनाएँ' : 'Notifications'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('notifications')}
                      className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                    >
                      {hi ? 'सभी देखें →' : 'View All →'}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {notifications.slice(0, 2).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() =>
                          setNotifications((prev) =>
                            prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
                          )
                        }
                        className={`w-full text-left p-3 rounded-xl border flex items-start justify-between gap-2 transition-opacity ${
                          n.severity === 'warning'
                            ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
                            : n.severity === 'success'
                              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                              : 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900'
                        } ${n.read ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {n.severity === 'warning' ? (
                            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-[#1769df] dark:text-[#79aaff] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {hi ? n.titleHi : n.title}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                              {hi ? n.subtitleHi : n.subtitle}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {n.timeLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. TRIP CONTROL SECTION ==================== */}
          {section === 'trip-control' && (
            <div className="grid lg:grid-cols-[0.95fr_1.35fr] gap-6 items-stretch">
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'विस्तृत यात्रा नियंत्रण' : 'Live Trip & GPS Control'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {hi
                      ? 'यात्रा शुरू करें, लाइव GPS साझा करें और मार्ग स्टॉप देखें।'
                      : 'Start or end your trip, broadcast GPS coordinates, and monitor corridor checkpoints.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{hi ? 'कंपनी / मालिक' : 'Company / Owner'}</span>
                    <span className="font-bold text-[#092766] dark:text-white">
                      {confirmedCompany}
                    </span>
                  </div>
                  <label className="block space-y-1">
                  <div className="flex justify-between items-center gap-3">
  <span className="text-slate-500">Assigned Bus</span>
  <span className="font-mono-tabular font-bold text-[#092766] dark:text-white">
    {selectedDriverBus || 'Not assigned'}
  </span>
</div>
                  </label>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Corridor</span>
                    <span className="font-semibold">{routeDisplayLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">GPS Signal</span>
                    <span className="font-mono-tabular font-semibold text-[#1769df] dark:text-[#79aaff]">
                      {gpsStatus}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Elapsed</span>
                    <span className="font-mono-tabular font-bold">{elapsedText}</span>
                  </div>
                </div>

                {/* Mandatory Enable GPS option before Start Trip */}
                <button
                  type="button"
                  onClick={toggleDriverGps}
                  className={`w-full h-11 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                    gpsEnabled
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-[#0f2544]'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                  <span>
                    {gpsEnabled
                      ? hi
                        ? 'GPS सक्रिय (यात्रा शुरू करने के लिए तैयार)'
                        : 'GPS Enabled (Ready to Start Trip)'
                      : hi
                        ? '1. पहले GPS चालू करें (अनिवार्य)'
                        : '1. Enable GPS (Required before Start Trip)'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={Boolean(driverTrip) || !gpsEnabled || !selectedDriverBus}
                    onClick={handleStartTrip}
                    className="h-11 rounded-xl bg-[#1769df] hover:bg-[#1154b8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>{hi ? '2. यात्रा शुरू करें' : '2. Start Trip'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!driverTrip}
                    onClick={handleEndTrip}
                    className="h-11 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Square className="w-4 h-4" />
                    <span>{hi ? 'यात्रा समाप्त करें' : 'End Trip'}</span>
                  </button>
                </div>
                </div>


              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[340px] sm:min-h-[440px] lg:min-h-[500px]">
                <InteractiveMap />
              </div>
            </div>
          )}

          {/* ==================== 3. BUS DETAILS ==================== */}
          {section === 'bus-details' && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'असाइन बस विवरण' : 'Assigned Vehicle Specifications'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => jumpToBusOnMap(activeBusNumber)}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                  >
                    {hi ? 'पूरा मैप देखें →' : 'View on Full Map →'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
    <div className="text-slate-500">Registration</div>
    <div className="font-mono-tabular font-bold text-base text-[#092766] dark:text-white mt-0.5">
      {driverProfile?.busNumber || 'Not assigned'}
    </div>
  </div>

  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
    <div className="text-slate-500">Bus Type</div>
    <div className="font-bold text-sm text-[#092766] dark:text-white mt-0.5">
      {driverProfile?.busType || 'Not available'}
    </div>
  </div>

  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
    <div className="text-slate-500">Route</div>
    <div className="font-semibold mt-0.5">
      {driverProfile?.route || 'Not assigned'}
    </div>
  </div>

  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
    <div className="text-slate-500">Capacity</div>
    <div className="font-semibold mt-0.5">
      {driverProfile?.capacity != null
        ? `${driverProfile.capacity} seats`
        : 'Not available'}
    </div>
  </div>

  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
    <div className="text-slate-500">Status</div>
    <div className="font-semibold mt-0.5">
      {driverProfile?.status || 'Not available'}
    </div>
  </div>
</div>
</div>

              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
  <h3 className="text-lg font-bold text-[#092766] dark:text-white">
    My Assigned Bus
  </h3>
  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
    Database Verified
  </span>
</div>

<div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
  {driverProfileLoading ? (
    <p className="text-xs text-slate-500">Loading assigned bus...</p>
  ) : driverProfileError ? (
    <p className="text-xs text-red-500">{driverProfileError}</p>
  ) : driverProfile ? (
    <div className="space-y-2">
      <div className="font-mono-tabular font-bold text-lg text-[#092766] dark:text-white">
        {driverProfile.busNumber}
      </div>
      <div className="text-xs text-slate-600 dark:text-slate-300">
        {driverProfile.companyName}
      </div>
      <div className="text-xs text-slate-600 dark:text-slate-300">
        Route: {driverProfile.route || 'Not specified'}
      </div>
      <div className="text-xs text-slate-600 dark:text-slate-300">
        Bus Type: {driverProfile.busType || 'Not specified'}
      </div>
      <div className="text-xs text-slate-600 dark:text-slate-300">
        Status: {driverProfile.status || 'Not specified'}
      </div>
    </div>
  ) : (
    <p className="text-xs text-slate-500">
      No verified bus assignment available.
    </p>
  )}
</div>
</div>
 </div>
          )}

          {/* ==================== 4. NOTIFICATIONS ==================== */}
          {section === 'notifications' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 bg-[#0f2544] text-white flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#79aaff]" />
                  <h2 className="text-sm font-bold">{hi ? 'चालक सूचनाएँ' : 'Driver Notifications'}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNotifFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      notifFilter === 'all' ? 'bg-[#1769df] text-white' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter('unread')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                      notifFilter === 'unread' ? 'bg-[#1769df] text-white' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                      className="text-xs font-semibold text-blue-200 hover:text-white ml-2"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>
              <div className="p-4 space-y-2.5">
                {notifications
                  .filter((n) => (notifFilter === 'unread' ? !n.read : true))
                  .map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                        n.severity === 'warning'
                          ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
                          : 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900'
                      } ${n.read ? 'opacity-65' : ''}`}
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {hi ? n.titleHi : n.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {hi ? n.subtitleHi : n.subtitle}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="font-mono-tabular text-[11px] text-slate-500">{n.timeLabel}</span>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() =>
                              setNotifications((prev) =>
                                prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
                              )
                            }
                            className="text-[11px] font-semibold text-[#1769df] hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ==================== 5. PROFILE, COMPANY/OWNER SELECTION & TRIP HISTORY ==================== */}
          {section === 'profile' && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-[0.9fr_1.3fr] gap-6">
                {/* Left Driver Profile Card */}
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#1769df] text-white font-bold text-xl flex items-center justify-center shrink-0">
                      {!avatarImgFailed ? (
                        <img
                          src={DRIVER_AVATAR_IMAGE}
                          alt={driverDisplayName}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{driverDisplayName.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-[#092766] dark:text-white">{driverDisplayName}</h2>
                      <p className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff]">
                        {confirmedCompany} · {activeBusNumber}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Company / Owner</span>
                      <span className="font-bold text-[#092766] dark:text-white">{confirmedCompany}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Email</span>
                      <span className="font-semibold break-all">{account?.email}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Mobile</span>
                      <span className="font-mono-tabular font-semibold">{account?.phone}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Completed Trips</span>
                      <span className="font-mono-tabular font-bold text-emerald-600 dark:text-emerald-400">
                        {tripHistory.length}
                      </span>
                    </div>
                  </div>
                </div>

                                {/* Right: Database-verified Driver Assignment */}
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1769df] dark:text-[#79aaff]">
                      <Building2 className="w-4 h-4" />
                      <span>Verified Company Assignment</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#092766] dark:text-white mt-1">
                      My Assigned Vehicle
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Your company and bus assignment are verified by the server.
                    </p>
                  </div>

                  {driverProfileLoading ? (
                    <p className="text-sm text-slate-500">Loading assignment...</p>
                  ) : driverProfileError ? (
                    <p className="text-sm text-red-500">{driverProfileError}</p>
                  ) : !driverProfile ? (
                    <p className="text-sm text-slate-500">No verified bus assignment available.</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                        <div className="text-xs text-slate-500">Company</div>
                        <div className="font-bold text-[#092766] dark:text-white mt-1">
                          {driverProfile.companyName}
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                        <div className="text-xs text-slate-500">Assigned Bus</div>
                        <div className="font-mono-tabular font-bold text-lg text-[#092766] dark:text-white mt-1">
                          {driverProfile.busNumber}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <div className="text-xs text-slate-500">Route</div>
                          <div className="text-sm font-semibold dark:text-white mt-1">
                            {driverProfile.route || 'Not specified'}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <div className="text-xs text-slate-500">Bus Type</div>
                          <div className="text-sm font-semibold dark:text-white mt-1">
                            {driverProfile.busType || 'Not specified'}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <div className="text-xs text-slate-500">Capacity</div>
                          <div className="text-sm font-semibold dark:text-white mt-1">
                            {driverProfile.capacity ?? 'Not specified'}
                            {driverProfile.capacity ? ' Seats' : ''}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <div className="text-xs text-slate-500">Bus Status</div>
                          <div className="text-sm font-semibold dark:text-white mt-1">
                            {driverProfile.status || 'Not specified'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSection('trip-control')}
                        className="w-full h-11 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-sm font-bold"
                      >
                        Enable GPS & Start Trip
                      </button>
                    </div>
                  )}
                </div>
                </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3.5 bg-[#0f2544] text-white text-sm font-bold">
                  {hi ? 'यात्रा इतिहास' : 'Completed Trip History'} ({tripHistory.length})
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tripHistory.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      {hi
                        ? 'कोई समाप्त यात्रा दर्ज नहीं है। जब आप यात्रा समाप्त करेंगे तो वह यहाँ दिखेगी।'
                        : 'No completed trips recorded yet. Start and end a trip to log it here.'}
                    </div>
                  ) : (
                    tripHistory.map((item, idx) => (
                      <div key={idx} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono-tabular font-bold text-[#092766] dark:text-white">
                            {item.busNumber}
                          </span>
                          <span className="mx-2 text-slate-400">·</span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {formatShortDate(new Date(item.startedAt))}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-slate-600 dark:text-slate-300">
                          {formatClock(item.startedAt)} → {item.endedAt ? formatClock(item.endedAt) : '—'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. SETTINGS & BATTERY HANDOVER TEST ==================== */}
          {section === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5"
            >
              <div>
                <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                  {hi ? 'ड्राइवर व स्वचालित हैंडओवर सेटिंग्स' : 'Driver & Auto Handover Settings'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {hi
                    ? 'कंडक्टर बैकअप डिवाइस और बैटरी सीमा कॉन्फ़िगर करें।'
                    : 'Configure Conductor fallback device details and battery handover threshold.'}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'कंडक्टर का नाम' : 'Conductor Name'}
                  </span>
                  <input
                    type="text"
                    required
                    value={settings.conductorName}
                    onChange={(e) => setSettings((s) => ({ ...s, conductorName: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'कंडक्टर मोबाइल नंबर' : 'Conductor Phone'}
                  </span>
                  <input
                    type="tel"
                    required
                    value={settings.conductorPhone}
                    onChange={(e) => setSettings((s) => ({ ...s, conductorPhone: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'हैंडओवर बैटरी सीमा (%)' : 'Auto Handover Threshold (%)'}
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={40}
                    value={settings.handoverThreshold}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, handoverThreshold: Number(e.target.value) || 15 }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? `बैटरी सिम्युलेटर टेस्ट (${batteryLevel}%)` : `Test Battery Level (${batteryLevel}%)`}
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={batteryLevel}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBatterySource('simulated');
                      setBatteryAvailable(true);
                      setBatteryLevel(val);
                      if (val >= settings.handoverThreshold) {
                        setHandoverTriggered(false);
                      }
                    }}
                    className="w-full h-10 accent-[#1769df]"
                  />
                </label>
              </div>

              <div className="space-y-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={settings.autoHandoverEnabled}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, autoHandoverEnabled: e.target.checked }))
                    }
                  />
                  <span>
                    {hi
                      ? 'कम बैटरी पर स्वचालित कंडक्टर हैंडओवर सक्षम करें'
                      : 'Enable automatic Conductor handover on low battery'}
                  </span>
                </label>

                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={settings.highAccuracyGps}
                    onChange={(e) => setSettings((s) => ({ ...s, highAccuracyGps: e.target.checked }))}
                  />
                  <span>{hi ? 'उच्च-सटीकता GPS उपयोग करें' : 'Use high-accuracy device GPS'}</span>
                </label>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold transition-colors"
              >
                {hi ? 'सेटिंग्स सहेजें' : 'Save Settings'}
              </button>
            </form>
          )}

          {/* ==================== 7. HELP & SUPPORT ==================== */}
          {section === 'support' && (
            <div className="grid md:grid-cols-2 gap-6">
              <form
                onSubmit={handleSendSupportAlert}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'डिस्पैच सहायता व अलर्ट' : 'Dispatch Alert & Road Support'}
                  </h2>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'समस्या चुनें' : 'Issue Type'}
                  </span>
                  <select
                    value={supportIssue}
                    onChange={(e) => setSupportIssue(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <option value="Traffic / Route Delay">Traffic / Route Delay</option>
                    <option value="Mechanical / Breakdown">Mechanical / Breakdown</option>
                    <option value="Low Battery Handover">Low Battery Handover</option>
                    <option value="Passenger Emergency">Passenger Emergency</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'विवरण' : 'Details for Operator / Admin'}
                  </span>
                  <textarea
                    rows={3}
                    value={supportNote}
                    onChange={(e) => setSupportNote(e.target.value)}
                    placeholder={hi ? 'स्थिति या स्थान लिखें…' : 'Describe location or assistance needed…'}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
                >
                  {hi ? 'डिस्पैच अलर्ट भेजें' : 'Send Alert to Operator & Admin'}
                </button>
              </form>

              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-5 h-5 text-[#1769df]" />
                  <h3 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'कंट्रोल रूम संपर्क' : 'Control Room & Helpline'}
                  </h3>
                </div>
                <div className="space-y-3 text-xs">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Operator Dispatch Desk</div>
                    <div className="font-mono-tabular font-bold text-base text-[#092766] dark:text-white mt-0.5">
                      +91 98765 33445
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Conductor Fallback Contact</div>
                    <div className="font-mono-tabular font-bold text-base text-[#092766] dark:text-white mt-0.5">
                      {settings.conductorName} · {settings.conductorPhone}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
