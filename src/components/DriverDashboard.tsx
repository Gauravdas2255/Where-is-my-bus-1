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
import { getCompanyOwnerRosters } from '../utils/fleetRegistry';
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
    selectBusByNumber,
    jumpToBusOnMap,
    completedTripCount,
  } = useApp();

  const hi = language === 'hi';
  const [section, setSection] = useState<DriverSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [sidebarBusImgFailed, setSidebarBusImgFailed] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'warning' | 'error' } | null>(null);

  // Company / Fleet Owner rosters from shared registry
  const ownerRosters = useMemo(() => getCompanyOwnerRosters(), []);

  const [confirmedCompany, setConfirmedCompany] = useState<string>(() => {
    if (account?.companyName) return account.companyName;
    if (account) {
      const saved = localStorage.getItem(`wmb-driver-company:${account.email}`);
      if (saved) return saved;
    }
    return ownerRosters[0]?.companyName || 'Jharkhand Express Fleet';
  });
  const [draftCompany, setDraftCompany] = useState<string>(confirmedCompany);

  const selectedOwnerRoster = useMemo(
    () =>
      ownerRosters.find(
        (o) => o.companyName.toLowerCase() === confirmedCompany.toLowerCase()
      ) || ownerRosters[0],
    [ownerRosters, confirmedCompany]
  );

  // Strictly ONLY buses belonging to the selected Company / Owner
  const ownerBuses = useMemo(
    () => (selectedOwnerRoster ? selectedOwnerRoster.buses.filter((b) => b.isActive) : []),
    [selectedOwnerRoster]
  );

  const [selectedDriverBus, setSelectedDriverBus] = useState<string>(() => {
    if (driverTrip?.busNumber) return driverTrip.busNumber;
    if (account) {
      const saved = localStorage.getItem(`wmb-selected-bus:${account.email}`);
      if (saved) return saved;
    }
    return ownerBuses[0]?.number || 'JH01PA7421';
  });

  // Ensure selectedDriverBus always belongs to the selected owner when no trip is running
  useEffect(() => {
    if (driverTrip) return;
    if (ownerBuses.length === 0) {
      setSelectedDriverBus('');
      return;
    }
    const belongs = ownerBuses.some(
      (b) => b.number.replace(/-/g, '').toUpperCase() === selectedDriverBus.replace(/-/g, '').toUpperCase()
    );
    if (!belongs) {
      setSelectedDriverBus(ownerBuses[0].number);
    }
  }, [ownerBuses, selectedDriverBus, driverTrip]);

const [elapsedText, setElapsedText] = useState('00:00:00');
const [lastGpsUpdatedAt, setLastGpsUpdatedAt] = useState<number | null>(null);

const [gpsEnabled, setGpsEnabled] = useState(false);
const [isAcquiringGps, setIsAcquiringGps] = useState(false);
const [gpsStatus, setGpsStatus] = useState<string>(
  hi ? 'GPS बंद है' : 'GPS off'
);

const watchIdRef = useRef<number | null>(null);
const gpsFixReceivedRef = useRef(false);

// Live trip tracking refs
const tripActiveRef = useRef(false);
const gpsUpdateInFlightRef = useRef(false);
const lastGpsSentAtRef = useRef(0);

  // Battery & Handover State
  const [batteryLevel, setBatteryLevel] = useState<number>(85);
  const [isCharging, setIsCharging] = useState<boolean>(false);
  const [batterySource, setBatterySource] = useState<'device' | 'simulated'>('simulated');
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
      conductorName: 'Sunil Mahto',
      conductorPhone: '+91 98765 22110',
      handoverThreshold: 15,
      autoHandoverEnabled: true,
      highAccuracyGps: true,
    };
  });

  // Notifications
  const [notifications, setNotifications] = useState<DriverNotification[]>([
    {
      id: 'drv-notif-1',
      title: 'Low Battery Alert (if below 15%)',
      titleHi: 'कम बैटरी चेतावनी (15% से कम होने पर)',
      subtitle: 'Auto handover will be triggered',
      subtitleHi: 'स्वचालित हैंडओवर सक्रिय हो जाएगा',
      timeLabel: '10:00 AM',
      severity: 'warning',
      read: false,
    },
    {
      id: 'drv-notif-2',
      title: 'Trip Reminder',
      titleHi: 'यात्रा अनुस्मारक',
      subtitle: 'Maintain scheduled corridor timing and stop checkpoints.',
      subtitleHi: 'निर्धारित मार्ग समय और स्टॉप चेकपॉइंट बनाए रखें।',
      timeLabel: '09:45 AM',
      severity: 'info',
      read: false,
    },
  ]);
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
          // keep fallback 85%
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
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Automatic Handover trigger when battery falls below threshold
  useEffect(() => {
    if (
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
  }, [batteryLevel, isCharging, settings.autoHandoverEnabled, settings.handoverThreshold, settings.conductorName, handoverTriggered, hi]);

  const showToast = (text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  // Focus selected bus on embedded map
  useEffect(() => {
    const activeNum = driverTrip?.busNumber || selectedDriverBus;
    if (activeNum) {
      selectBusByNumber(activeNum);
    }
  }, [driverTrip?.busNumber, selectedDriverBus]);

  const activeBusNumber = driverTrip?.busNumber || selectedDriverBus;
  const matchedSimBus = useMemo(
    () => buses.find((b) => b.number === activeBusNumber) || buses[0] || null,
    [buses, activeBusNumber]
  );
  const matchedRoute = useMemo(
    () => (matchedSimBus ? routes.find((r) => r.id === matchedSimBus.routeId) || null : null),
    [routes, matchedSimBus]
  );

  // Route display parts (e.g. Ranchi -> Tata)
  const routeStopsList = useMemo(() => {
    if (!matchedRoute) return [];
    return matchedRoute.stopIds
      .map((id) => stops.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [matchedRoute, stops]);

  const routeOriginLabel = routeStopsList[0]?.name || 'Ranchi';
  const routeDestLabel = routeStopsList[routeStopsList.length - 1]?.name || 'Tata (Jamshedpur)';
  const routeViaLabel =
    routeStopsList.length > 2
      ? `(Via ${routeStopsList[1]?.name})`
      : matchedRoute?.code
        ? `(${matchedRoute.code})`
        : '(Express Corridor)';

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

  const sendDriverGpsUpdate = async (
  lat: number,
  lng: number,
  speed: number | null = null,
  heading: number | null = null,
  force = false
) => {
  if (!tripActiveRef.current || gpsUpdateInFlightRef.current) {
    return;
  }

  // Send at most one update every 3 seconds.
  if (!force && Date.now() - lastGpsSentAtRef.current < 3000) {
    return;
  }

  gpsUpdateInFlightRef.current = true;
  lastGpsSentAtRef.current = Date.now();

  try {
    await operatorApi('/api/driver/trips/location', {
      method: 'PATCH',
      body: JSON.stringify({
        lat,
        lng,
        speed,
        heading,
      }),
    });
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to update live GPS location.',
      'warning'
    );
  } finally {
    gpsUpdateInFlightRef.current = false;
  }
};
const toggleDriverGps = () => {
  // Turn GPS off, unless a trip is active.
  if (gpsEnabled || watchIdRef.current !== null) {
    if (driverTrip) {
      showToast('GPS stays active while trip is running.', 'warning');
      return;
    }

    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = null;
    gpsFixReceivedRef.current = false;

    setGpsEnabled(false);
    setIsAcquiringGps(false);
    setDriverGpsCoords(null);
    setLastGpsUpdatedAt(null);
    setGpsStatus('GPS turned off');

    showToast('GPS turned off.');
    return;
  }

  // Never use simulated coordinates as genuine GPS.
  if (!navigator.geolocation) {
    gpsFixReceivedRef.current = false;
    setGpsEnabled(false);
    setIsAcquiringGps(false);
    setDriverGpsCoords(null);
    setLastGpsUpdatedAt(null);
    setGpsStatus('Geolocation is not supported by this browser.');

    showToast('Your browser does not support GPS location.', 'error');
    return;
  }

  gpsFixReceivedRef.current = false;
  setGpsEnabled(false);
  setIsAcquiringGps(true);
  setDriverGpsCoords(null);
  setLastGpsUpdatedAt(null);
  setGpsStatus('Acquiring genuine GPS location...');

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      // Confirm that an actual browser GPS position was received.
      gpsFixReceivedRef.current = true;

      setDriverGpsCoords({ lat, lng });
      setLastGpsUpdatedAt(Date.now());
      setGpsEnabled(true);
      setIsAcquiringGps(false);
      setGpsStatus(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      void sendDriverGpsUpdate(
  lat,
  lng,
  pos.coords.speed,
  pos.coords.heading
);
    },
    (error) => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }

      watchIdRef.current = null;
      gpsFixReceivedRef.current = false;

      setGpsEnabled(false);
      setIsAcquiringGps(false);
      setDriverGpsCoords(null);
      setLastGpsUpdatedAt(null);

      setGpsStatus(
        error.code === error.PERMISSION_DENIED
          ? 'Location permission denied'
          : 'Unable to obtain GPS location'
      );

      showToast(
        'Genuine GPS unavailable. Please allow location access and try again.',
        'warning'
      );
    },
    {
      enableHighAccuracy: settings.highAccuracyGps,
      maximumAge: 0,
      timeout: 15000,
    }
  );

  watchIdRef.current = watchId;
  showToast('Requesting genuine GPS location...');
};

  const handleSubmitCompanyOwner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCompany) return;
    setConfirmedCompany(draftCompany);
    const nextRoster = ownerRosters.find(
      (o) => o.companyName.toLowerCase() === draftCompany.toLowerCase()
    );
    const nextBuses = nextRoster ? nextRoster.buses.filter((b) => b.isActive) : [];
    if (!driverTrip && nextBuses.length > 0) {
      setSelectedDriverBus(nextBuses[0].number);
      if (account) {
        localStorage.setItem(`wmb-selected-bus:${account.email}`, nextBuses[0].number);
      }
    }
    if (account) {
      localStorage.setItem(`wmb-driver-company:${account.email}`, draftCompany);
      setAccount({ ...account, companyName: draftCompany });
    }
    showToast(
      hi
        ? `${draftCompany} सहेजा गया। केवल इस मालिक की ${nextBuses.length} बसें दिखाई जा रही हैं।`
        : `Submitted ${draftCompany}. Showing only ${nextBuses.length} bus(es) from this owner.`
    );
  };

  const handleStartTrip = async () => {
  if (
    !gpsEnabled ||
    !gpsFixReceivedRef.current ||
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
    setGpsEnabled(false);
    setGpsStatus(hi ? 'GPS लोकेशन पुरानी है' : 'GPS location is stale');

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

    tripActiveRef.current = true;
    lastGpsSentAtRef.current = 0;

    startDriverTrip(tripBusNumber);

    await sendDriverGpsUpdate(
      driverGpsCoords.lat,
      driverGpsCoords.lng,
      null,
      null,
      true
    );

    setNotifications((prev) => [
      {
        id: `trip-start-${Date.now()}`,
        title: `Trip Started · ${tripBusNumber}`,
        titleHi: `यात्रा शुरू · ${tripBusNumber}`,
        subtitle: `${confirmedCompany} · ${routeOriginLabel} → ${routeDestLabel}`,
        subtitleHi: `${confirmedCompany} · ${routeOriginLabel} → ${routeDestLabel}`,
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
    tripActiveRef.current = false;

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

    tripActiveRef.current = false;
    lastGpsSentAtRef.current = 0;

    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = null;
    gpsFixReceivedRef.current = false;

    endDriverTrip();

    setGpsEnabled(false);
    setIsAcquiringGps(false);
    setDriverGpsCoords(null);
    setLastGpsUpdatedAt(null);
    setGpsStatus(hi ? 'GPS बंद है' : 'GPS off');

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

  const isLowBattery = batteryLevel < settings.handoverThreshold && !isCharging;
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
                      {routeOriginLabel} → {routeDestLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {routeViaLabel}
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

                  {/* Selected Owner & Strictly Filtered Bus Selector */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">
                        {hi ? 'चयनित कंपनी / मालिक' : 'Selected Company / Owner'}
                      </span>
                      <div className="h-9 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{confirmedCompany}</span>
                        <button
                          type="button"
                          onClick={() => setSection('profile')}
                          className="text-[11px] font-bold text-[#79aaff] hover:underline shrink-0"
                        >
                          {hi ? 'बदलें' : 'Change'}
                        </button>
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">
                        {hi ? 'मालिक की बस चुनें' : 'Select Owner Bus'} ({ownerBuses.length})
                      </span>
                      <select
                        disabled={Boolean(driverTrip)}
                        value={selectedDriverBus}
                        onChange={(e) => {
                          setSelectedDriverBus(e.target.value);
                          if (account) {
                            localStorage.setItem(`wmb-selected-bus:${account.email}`, e.target.value);
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono-tabular text-white focus:outline-none focus:border-[#79aaff] disabled:opacity-60"
                      >
                        {ownerBuses.length === 0 ? (
                          <option value="" className="text-slate-900">
                            {hi ? 'कोई बस उपलब्ध नहीं' : 'No buses for this owner'}
                          </option>
                        ) : (
                          ownerBuses.map((b) => (
                            <option key={b.number} value={b.number} className="text-slate-900">
                              {b.number} · {b.route}
                            </option>
                          ))
                        )}
                      </select>
                    </label>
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
                      {batterySource === 'device' ? (hi ? 'डिवाइस' : 'Device') : hi ? 'सिस्टम' : 'Monitor'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-7 rounded-lg border-2 border-emerald-600 p-0.5 flex items-center">
                        <div
                          className={`h-full rounded-sm transition-all ${
                            isLowBattery ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(8, batteryLevel)}%` }}
                        />
                      </div>
                      <span className="text-3xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {batteryLevel}%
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
                        style={{ width: `${batteryLevel}%` }}
                      />
                    </div>
                  </div>

                  <div
                    className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                      isLowBattery
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isLowBattery ? (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {isLowBattery
                        ? hi
                          ? 'कम बैटरी! ऑटो हैंडओवर सक्रिय'
                          : 'Low battery! Auto handover active'
                        : hi
                          ? 'बैटरी पर्याप्त है'
                          : 'Battery is sufficient'}
                    </span>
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
                    <span className="text-[11px] font-semibold text-slate-500">
                      {hi ? 'मालिक की बस चुनें' : 'Select Owner Bus'} ({ownerBuses.length})
                    </span>
                    <select
                      disabled={Boolean(driverTrip)}
                      value={selectedDriverBus}
                      onChange={(e) => {
                        setSelectedDriverBus(e.target.value);
                        if (account) {
                          localStorage.setItem(`wmb-selected-bus:${account.email}`, e.target.value);
                        }
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-tabular font-bold"
                    >
                      {ownerBuses.map((b) => (
                        <option key={b.number} value={b.number}>
                          {b.number} · {b.route}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Corridor</span>
                    <span className="font-semibold">{routeOriginLabel} → {routeDestLabel}</span>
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

                {routeStopsList.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-[#092766] dark:text-white">
                      {hi ? 'मार्ग के स्टॉप' : 'Corridor Stops'}
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {routeStopsList.map((st, idx) => (
                        <div key={st.id} className="flex items-center gap-2.5 text-xs">
                          <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] font-mono-tabular font-bold text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {hi ? st.nameHi : st.name}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate">
                            · {hi ? st.landmarkHi : st.landmark}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                      {activeBusNumber}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Service Name</div>
                    <div className="font-bold text-sm text-[#092766] dark:text-white mt-0.5">
                      {matchedSimBus ? (hi ? matchedSimBus.busNameHi : matchedSimBus.busName) : 'Express Service'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Route</div>
                    <div className="font-semibold mt-0.5">
                      {routeOriginLabel} → {routeDestLabel}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Cruise Speed</div>
                    <div className="font-mono-tabular font-bold mt-0.5">
                      {matchedSimBus?.speedKmh || 44} km/h
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Schedule Window</div>
                    <div className="font-mono-tabular font-semibold mt-0.5">
                      {matchedRoute ? `${matchedRoute.firstBus} – ${matchedRoute.lastBus}` : '05:30 – 21:30'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="text-slate-500">Occupancy</div>
                    <div className="font-semibold mt-0.5">{matchedSimBus?.occupancy || 'Seats Available'}</div>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? `${confirmedCompany} की बसें` : `${confirmedCompany} Buses Only`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSection('profile')}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                  >
                    {hi ? 'मालिक बदलें →' : 'Change Owner →'}
                  </button>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {ownerBuses.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-500 text-center">
                      {hi ? 'चयनित मालिक के लिए कोई सक्रिय बस नहीं मिली।' : 'No active buses registered for this owner.'}
                    </div>
                  ) : (
                    ownerBuses.map((b) => {
                      const selected = b.number === activeBusNumber;
                      return (
                        <button
                          key={b.number}
                          type="button"
                          disabled={Boolean(driverTrip)}
                          onClick={() => {
                            setSelectedDriverBus(b.number);
                            if (account) {
                              localStorage.setItem(`wmb-selected-bus:${account.email}`, b.number);
                            }
                          }}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between text-xs transition-colors ${
                            selected
                              ? 'border-[#1769df] bg-blue-50/70 dark:bg-slate-800'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          } disabled:opacity-65`}
                        >
                          <div>
                            <span className="font-mono-tabular font-bold text-[#092766] dark:text-white mr-2">
                              {b.number}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {b.route}
                            </span>
                          </div>
                          <span className="font-semibold text-[#1769df] dark:text-[#79aaff]">
                            {selected ? (hi ? 'चयनित' : 'Selected') : hi ? 'चुनें' : 'Select'}
                          </span>
                        </button>
                      );
                    })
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

                {/* Right: Select Company Name / Owner Name + Submit + Owner Buses Only */}
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1769df] dark:text-[#79aaff]">
                      <Building2 className="w-4 h-4" />
                      <span>{hi ? 'कंपनी / बस मालिक चयन' : 'Company & Fleet Owner Selection'}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#092766] dark:text-white mt-1">
                      {hi ? 'कंपनी का नाम या बस मालिक चुनें' : 'Select Company Name or Owner Name'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {hi
                        ? 'सबमिट करने के बाद नीचे और डैशबोर्ड में केवल उसी मालिक की बसें दिखाई देंगी।'
                        : 'After submitting an owner, only buses registered under that owner are displayed for your trip.'}
                    </p>
                  </div>

                  <form onSubmit={handleSubmitCompanyOwner} className="flex flex-col sm:flex-row gap-3">
                    <select
                      disabled={Boolean(driverTrip)}
                      value={draftCompany}
                      onChange={(e) => setDraftCompany(e.target.value)}
                      className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df] disabled:opacity-60"
                    >
                      {ownerRosters.map((opt) => (
                        <option key={opt.companyName} value={opt.companyName}>
                          {opt.companyName} ({hi ? 'मालिक:' : 'Owner:'} {opt.ownerName})
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={Boolean(driverTrip)}
                      className="h-11 px-6 rounded-xl bg-[#1769df] hover:bg-[#1154b8] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-sm font-bold transition-colors shrink-0"
                    >
                      {hi ? 'सबमिट करें' : 'Submit'}
                    </button>
                  </form>

                  {/* Buses belonging ONLY to confirmedCompany */}
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#092766] dark:text-white">
                        {hi
                          ? `${confirmedCompany} की बसें (${ownerBuses.length})`
                          : `Buses Owned by ${confirmedCompany} (${ownerBuses.length})`}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('trip-control')}
                        className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                      >
                        {hi ? 'GPS और यात्रा नियंत्रण पर जाएँ →' : 'Enable GPS & Start Trip →'}
                      </button>
                    </div>

                    {ownerBuses.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 text-center">
                        {hi
                          ? 'इस मालिक के पास अभी कोई सक्रिय बस नहीं है।'
                          : 'No active buses registered under this owner yet.'}
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-2 gap-3">
                        {ownerBuses.map((b) => {
                          const isSelected =
                            b.number.replace(/-/g, '').toUpperCase() ===
                            selectedDriverBus.replace(/-/g, '').toUpperCase();
                          return (
                            <button
                              key={b.number}
                              type="button"
                              disabled={Boolean(driverTrip)}
                              onClick={() => {
                                setSelectedDriverBus(b.number);
                                if (account) {
                                  localStorage.setItem(`wmb-selected-bus:${account.email}`, b.number);
                                }
                                showToast(
                                  hi
                                    ? `बस ${b.number} चुनी गई। अब GPS चालू करके यात्रा शुरू करें।`
                                    : `Selected ${b.number}. Enable GPS to start your trip.`
                                );
                              }}
                              className={`p-3.5 rounded-xl border text-left space-y-1 transition-colors ${
                                isSelected
                                  ? 'border-[#1769df] bg-blue-50/70 dark:bg-slate-800'
                                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                              } disabled:opacity-65`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-tabular font-bold text-sm text-[#092766] dark:text-white">
                                  {b.number}
                                </span>
                                <span
                                  className={`text-[11px] font-bold ${
                                    isSelected
                                      ? 'text-[#1769df] dark:text-[#79aaff]'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {isSelected ? (hi ? 'चयनित' : 'Selected') : hi ? 'चुनें' : 'Select Bus'}
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-300">
                                {b.route}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {b.busType || 'Coach'} · {b.capacity} Seats
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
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
