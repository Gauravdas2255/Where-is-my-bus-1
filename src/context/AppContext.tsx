import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isSignupInProgress } from '../authFlow';
import { INITIAL_ROUTES, INITIAL_SIMULATED_BUSES, INITIAL_STOPS } from '../data/transitData';
import {
  Account,
  BusRoute,
  CityId,
  DriverTrip,
  Language,
  OperatorData,
  PageView,
  SimulatedBus,
  StopLocation,
  Theme,
  UserRole,
} from '../types/transit';
import { computeBusNextStop, getPointAlongRoute } from '../utils/transitEngine';

interface AppContextValue {
  authLoading: boolean;
  theme: Theme;
  toggleTheme: () => void;
  language: Language;
  toggleLanguage: () => void;
  activePage: PageView;
  setActivePage: (page: PageView) => void;
  isSiteMaximized: boolean;
  setSiteMaximized: (maximized: boolean) => void;
  toggleSiteMaximize: () => void;
  cityId: CityId;
  setCityId: (cityId: CityId) => void;
  stops: StopLocation[];
  routes: BusRoute[];
  buses: SimulatedBus[];
  isSimRunning: boolean;
  setIsSimRunning: (running: boolean) => void;
  selectedRouteId: string | null;
  setSelectedRouteId: (id: string | null) => void;
  selectedStopId: string | null;
  setSelectedStopId: (id: string | null) => void;
  selectedBusId: string | null;
  setSelectedBusId: (id: string | null) => void;
  originStopId: string;
  setOriginStopId: (id: string) => void;
  destinationStopId: string;
  setDestinationStopId: (id: string) => void;
  followSelectedBus: boolean;
  setFollowSelectedBus: (follow: boolean) => void;
  account: Account | null;
  setAccount: (account: Account | null) => void;
  logout: () => Promise<void>;
  operatorData: OperatorData;
  saveOperatorData: (data: OperatorData) => void;
  driverTrip: DriverTrip | null;
  startDriverTrip: (busNumber: string) => void;
  endDriverTrip: () => void;
  driverGpsCoords: { lat: number; lng: number } | null;
  setDriverGpsCoords: (coords: { lat: number; lng: number } | null) => void;
  completedTripCount: number;
  jumpToBusOnMap: (busNumber: string) => void;
  selectBusByNumber: (busNumber: string) => void;
  authPrompt: boolean;
  setAuthPrompt: (show: boolean) => void;
  authRole: UserRole | null;
  setAuthRole: (role: UserRole | null) => void;
  authMode: 'login' | 'signup';
  setAuthMode: (mode: 'login' | 'signup') => void;
  openLoginForRole: (role: UserRole) => void;
  openAuthPage: (mode: 'login' | 'signup', role?: UserRole | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const OPERATOR_PREFIX = 'wmb-operator-data:';

function readAllOperatorRecords(): OperatorData[] {
  const records: OperatorData[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(OPERATOR_PREFIX)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      if (parsed && Array.isArray(parsed.buses) && Array.isArray(parsed.schedules)) {
        records.push(parsed);
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return records;
}

function countCompletedTrips(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('wmb-trip-history:')) continue;
      const hist = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(hist)) total += hist.length;
    }
  } catch {
    // ignore
  }
  return total;
}

function normalizePhone(val: string): string {
  return val.replace(/\D/g, '');
}

const KNOWN_CITY_COORDS: Record<string, { lat: number; lng: number; code: string }> = {
  ranchi: { lat: 23.3522, lng: 85.3347, code: 'RNC' },
  dhanbad: { lat: 23.7957, lng: 86.4304, code: 'DHN' },
  patna: { lat: 25.5941, lng: 85.1376, code: 'PAT' },
  hazaribagh: { lat: 23.9925, lng: 85.3637, code: 'HZB' },
  bokaro: { lat: 23.6693, lng: 86.1511, code: 'BKR' },
  giridih: { lat: 24.1913, lng: 86.3009, code: 'GRD' },
  jamshedpur: { lat: 22.8046, lng: 86.2029, code: 'TAT' },
  tata: { lat: 22.8046, lng: 86.2029, code: 'TAT' },
  ramgarh: { lat: 23.6302, lng: 85.5125, code: 'RMG' },
  deoghar: { lat: 24.4852, lng: 86.6948, code: 'DGR' },
  daltonganj: { lat: 24.0419, lng: 84.0706, code: 'DTO' },
  chaibasa: { lat: 22.5513, lng: 85.8042, code: 'CBS' },
  saraikela: { lat: 22.6993, lng: 85.9289, code: 'SRK' },
};

export function createStarterOperatorData(): OperatorData {
  const now = Date.now();
  return {
    companyName: 'Jharkhand Express Fleet',
    buses: [
      {
        number: 'JH01PA7421',
        route: 'Ranchi â†’ Dhanbad',
        capacity: 45,
        isActive: true,
        driverName: 'Rohit Kumar',
        driverPhone: '9876511221',
        status: 'On Trip',
        busType: 'AC Sleeper Coach',
      },
      {
        number: 'JH05BS1187',
        route: 'Ranchi â†’ Patna',
        capacity: 50,
        isActive: true,
        driverName: 'Amit Singh',
        driverPhone: '9876511222',
        status: 'On Trip',
        busType: 'Volvo B9R Express',
      },
      {
        number: 'JH01CT6699',
        route: 'Ranchi â†’ Hazaribagh',
        capacity: 40,
        isActive: true,
        driverName: 'Suresh Yadav',
        driverPhone: '9876511223',
        status: 'Idle',
        busType: 'Non-AC Deluxe',
      },
      {
        number: 'JH01XY3021',
        route: 'Ranchi â†’ Bokaro',
        capacity: 42,
        isActive: true,
        driverName: 'Manoj Kumar',
        driverPhone: '9876511224',
        status: 'On Trip',
        busType: 'AC Semi-Sleeper',
      },
      {
        number: 'JH05RT7765',
        route: 'Ranchi â†’ Giridih',
        capacity: 38,
        isActive: true,
        driverName: 'Vikash Sharma',
        driverPhone: '9876511225',
        status: 'Idle',
        busType: 'Intercity Express',
      },
    ],
    drivers: [
      { name: 'Rohit Kumar', phone: '+91 98765 11221', phoneDigits: '919876511221', license: 'JH01-2019-4410', assignedBusNumber: 'JH01PA7421' },
      { name: 'Amit Singh', phone: '+91 98765 11222', phoneDigits: '919876511222', license: 'JH05-2018-8821', assignedBusNumber: 'JH05BS1187' },
      { name: 'Suresh Yadav', phone: '+91 98765 11223', phoneDigits: '919876511223', license: 'JH01-2020-1190', assignedBusNumber: 'JH01CT6699' },
      { name: 'Manoj Kumar', phone: '+91 98765 11224', phoneDigits: '919876511224', license: 'JH01-2017-5532', assignedBusNumber: 'JH01XY3021' },
      { name: 'Vikash Sharma', phone: '+91 98765 11225', phoneDigits: '919876511225', license: 'JH05-2021-3349', assignedBusNumber: 'JH05RT7765' },
    ],
    routes: [
      {
        id: 'op-rt-1',
        code: 'OP-101',
        name: 'Ranchi â†’ Dhanbad Express',
        origin: 'Ranchi',
        destination: 'Dhanbad',
        stopsCount: 6,
        distanceKm: 152,
        fare: 240,
        color: '#1769df',
        isActive: true,
      },
      {
        id: 'op-rt-2',
        code: 'OP-102',
        name: 'Ranchi â†’ Patna Intercity',
        origin: 'Ranchi',
        destination: 'Patna',
        stopsCount: 9,
        distanceKm: 325,
        fare: 480,
        color: '#0d9488',
        isActive: true,
      },
      {
        id: 'op-rt-3',
        code: 'OP-103',
        name: 'Ranchi â†’ Hazaribagh Highway',
        origin: 'Ranchi',
        destination: 'Hazaribagh',
        stopsCount: 4,
        distanceKm: 93,
        fare: 150,
        color: '#7c3aed',
        isActive: true,
      },
      {
        id: 'op-rt-4',
        code: 'OP-104',
        name: 'Ranchi â†’ Bokaro Steel Link',
        origin: 'Ranchi',
        destination: 'Bokaro',
        stopsCount: 5,
        distanceKm: 112,
        fare: 180,
        color: '#d97706',
        isActive: true,
      },
      {
        id: 'op-rt-5',
        code: 'OP-105',
        name: 'Ranchi â†’ Giridih Corridor',
        origin: 'Ranchi',
        destination: 'Giridih',
        stopsCount: 7,
        distanceKm: 185,
        fare: 290,
        color: '#059669',
        isActive: true,
      },
    ],
    schedules: [
      {
        id: 'op-sch-1',
        busNumber: 'JH01PA7421',
        from: 'Ranchi',
        to: 'Dhanbad',
        departure: '06:30',
        reachTime: '10:15',
        destinationArrival: '10:15',
        frequency: 60,
        driverPhone: '9876511221',
        isActive: true,
      },
      {
        id: 'op-sch-2',
        busNumber: 'JH05BS1187',
        from: 'Ranchi',
        to: 'Patna',
        departure: '07:00',
        reachTime: '14:30',
        destinationArrival: '14:30',
        frequency: 120,
        driverPhone: '9876511222',
        isActive: true,
      },
      {
        id: 'op-sch-3',
        busNumber: 'JH01CT6699',
        from: 'Ranchi',
        to: 'Hazaribagh',
        departure: '08:15',
        reachTime: '10:45',
        destinationArrival: '10:45',
        frequency: 45,
        driverPhone: '9876511223',
        isActive: true,
      },
      {
        id: 'op-sch-4',
        busNumber: 'JH01XY3021',
        from: 'Ranchi',
        to: 'Bokaro',
        departure: '09:00',
        reachTime: '11:50',
        destinationArrival: '11:50',
        frequency: 60,
        driverPhone: '9876511224',
        isActive: true,
      },
      {
        id: 'op-sch-5',
        busNumber: 'JH05RT7765',
        from: 'Ranchi',
        to: 'Giridih',
        departure: '10:00',
        reachTime: '14:15',
        destinationArrival: '14:15',
        frequency: 90,
        driverPhone: '9876511225',
        isActive: true,
      },
    ],
    activities: [
      {
        id: 'act-1',
        text: 'Bus JH01PA7421 started its trip on Route Ranchi â†’ Dhanbad',
        textHi: 'à¤¬à¤¸ JH01PA7421 à¤¨à¥‡ à¤°à¤¾à¤à¤šà¥€ â†’ à¤§à¤¨à¤¬à¤¾à¤¦ à¤®à¤¾à¤°à¥à¤— à¤ªà¤° à¤¯à¤¾à¤¤à¥à¤°à¤¾ à¤¶à¥à¤°à¥‚ à¤•à¥€',
        timeLabel: '10:15 AM',
        timestamp: now - 5 * 60_000,
        type: 'trip',
      },
      {
        id: 'act-2',
        text: 'Bus JH05BS1187 reached Kanke Stand checkpoint',
        textHi: 'à¤¬à¤¸ JH05BS1187 à¤•à¤¾à¤‚à¤•à¥‡ à¤¸à¥à¤Ÿà¥ˆà¤‚à¤¡ à¤šà¥‡à¤•à¤ªà¥‰à¤‡à¤‚à¤Ÿ à¤ªà¤° à¤ªà¤¹à¥à¤à¤šà¥€',
        timeLabel: '09:50 AM',
        timestamp: now - 30 * 60_000,
        type: 'arrival',
      },
      {
        id: 'act-3',
        text: 'Bus JH01CT6699 is currently idle at Khadgarha Bay 4',
        textHi: 'à¤¬à¤¸ JH01CT6699 à¤–à¤¾à¤¦à¤—à¤¢à¤¼à¤¾ à¤¬à¥‡ 4 à¤ªà¤° à¤ªà¥à¤°à¤¤à¥€à¤•à¥à¤·à¤¾à¤°à¤¤ à¤¹à¥ˆ',
        timeLabel: '09:30 AM',
        timestamp: now - 50 * 60_000,
        type: 'idle',
      },
      {
        id: 'act-4',
        text: 'New bus JH05RT7765 registered to Ranchi â†’ Giridih',
        textHi: 'à¤¨à¤ˆ à¤¬à¤¸ JH05RT7765 à¤°à¤¾à¤à¤šà¥€ â†’ à¤—à¤¿à¤°à¤¿à¤¡à¥€à¤¹ à¤®à¤¾à¤°à¥à¤— à¤ªà¤° à¤ªà¤‚à¤œà¥€à¤•à¥ƒà¤¤ à¤¹à¥à¤ˆ',
        timeLabel: '09:20 AM',
        timestamp: now - 60 * 60_000,
        type: 'register',
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        title: 'Bus JH01XY3021 is running behind schedule by 15 mins.',
        titleHi: 'à¤¬à¤¸ JH01XY3021 à¤¨à¤¿à¤°à¥à¤§à¤¾à¤°à¤¿à¤¤ à¤¸à¤®à¤¯ à¤¸à¥‡ 15 à¤®à¤¿à¤¨à¤Ÿ à¤¦à¥‡à¤°à¥€ à¤¸à¥‡ à¤šà¤² à¤°à¤¹à¥€ à¤¹à¥ˆà¥¤',
        subtitle: 'Route: Ranchi â†’ Bokaro',
        subtitleHi: 'à¤®à¤¾à¤°à¥à¤—: à¤°à¤¾à¤à¤šà¥€ â†’ à¤¬à¥‹à¤•à¤¾à¤°à¥‹',
        timeLabel: '10:10 AM',
        severity: 'warning',
        read: false,
        busNumber: 'JH01XY3021',
      },
      {
        id: 'notif-2',
        title: 'Bus JH01CT6699 is idle for more than 30 mins.',
        titleHi: 'à¤¬à¤¸ JH01CT6699 30 à¤®à¤¿à¤¨à¤Ÿ à¤¸à¥‡ à¤…à¤§à¤¿à¤• à¤¸à¤®à¤¯ à¤¸à¥‡ à¤¨à¤¿à¤·à¥à¤•à¥à¤°à¤¿à¤¯ à¤¹à¥ˆà¥¤',
        subtitle: 'Please check driver readiness or bay dispatch.',
        subtitleHi: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤šà¤¾à¤²à¤• à¤•à¥€ à¤¤à¥ˆà¤¯à¤¾à¤°à¥€ à¤”à¤° à¤ªà¥à¤°à¤¸à¥à¤¥à¤¾à¤¨ à¤¸à¥à¤¥à¤¿à¤¤à¤¿ à¤•à¥€ à¤œà¤¾à¤à¤š à¤•à¤°à¥‡à¤‚à¥¤',
        timeLabel: '09:45 AM',
        severity: 'info',
        read: false,
        busNumber: 'JH01CT6699',
      },
    ],
    settings: {
      delayAlertMin: 15,
      offlineAlertMin: 30,
      autoSyncMap: true,
      dispatchPhone: '+91 98765 33445',
    },
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('wmb-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('wmb-language');
    return saved === 'hi' ? 'hi' : 'en';
  });


  const [account, setAccountState] = useState<Account | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activePage, setActivePageState] = useState<PageView>('home');
  const [isSiteMaximized, setSiteMaximized] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const [authRole, setAuthRole] = useState<UserRole | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [cityId, setCityId] = useState<CityId>('jharkhand');
  const [isSimRunning, setIsSimRunning] = useState(true);

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [originStopId, setOriginStopId] = useState<string>('');
  const [destinationStopId, setDestinationStopId] = useState<string>('');
  const [followSelectedBus, setFollowSelectedBus] = useState<boolean>(false);

  const [operatorData, setOperatorData] = useState<OperatorData>(() => {
    if (!account) return { companyName: '', buses: [], drivers: [], schedules: [] };
    try {
      const saved = JSON.parse(localStorage.getItem(`${OPERATOR_PREFIX}${account.email}`) || 'null');
      if (saved) return saved;
      if (account.role === 'Operator' && account.email === 'operator@whereismybus.in') {
        const starter = createStarterOperatorData();
        localStorage.setItem(`${OPERATOR_PREFIX}${account.email}`, JSON.stringify(starter));
        return starter;
      }
      return { companyName: '', buses: [], drivers: [], schedules: [] };
    } catch {
      return { companyName: '', buses: [], drivers: [], schedules: [] };
    }
  });

  const [driverTrip, setDriverTrip] = useState<DriverTrip | null>(() => {
    if (!account) return null;
    try {
      return JSON.parse(localStorage.getItem(`wmb-active-trip:${account.email}`) || 'null');
    } catch {
      return null;
    }
  });

  const [driverGpsCoords, setDriverGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [completedTripCount, setCompletedTripCount] = useState<number>(() => countCompletedTrips());
  const [operatorVersion, setOperatorVersion] = useState(0);

  // Sync theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    localStorage.setItem('wmb-theme', theme);
  }, [theme]);

  // Sync language on <html>
  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('wmb-language', language);
  }, [language]);

  // Sync native fullscreen exit (e.g. Escape key) with isSiteMaximized
  useEffect(() => {
    let wasNativeFs = Boolean(document.fullscreenElement);
    const onFullscreenChange = () => {
      const isFs = Boolean(document.fullscreenElement);
      if (wasNativeFs && !isFs) {
        setSiteMaximized(false);
      }
      wasNativeFs = isFs;
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleSiteMaximize = () => {
    const next = !isSiteMaximized;
    setSiteMaximized(next);

    if (account) {
      if (next && activePage === 'workspace') {
        setActivePageState('map');
      } else if (!next && activePage === 'map') {
        setActivePageState('workspace');
      }
    }

    try {
      if (next) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          const maybePromise = document.documentElement.requestFullscreen();
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              // Ignore iframe / browser permissions rejection; visual maximize still applies
            });
          }
        }
      } else if (document.fullscreenElement && document.exitFullscreen) {
        const maybePromise = document.exitFullscreen();
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {
            // Ignore exitFullscreen rejection
          });
        }
      }
    } catch {
      // Ignore fullscreen API errors in restricted iframes
    }
  };

  const setActivePage = (page: PageView) => {
    if ((page === 'map' || page === 'workspace') && !account) {
      setAuthPrompt(true);
      setActivePageState('auth');
      return;
    }
    if (account && page !== 'map') {
      setAuthPrompt(false);
      setActivePageState('workspace');
      return;
    }
    if (page !== 'auth') {
      setAuthPrompt(false);
    }
    setActivePageState(page);
  };

  const setAccount = (next: Account | null) => {
    setAccountState(next);
    if (next) {
      setAuthPrompt(false);
      localStorage.setItem('wmb-account', JSON.stringify(next));
      try {
        let op = JSON.parse(localStorage.getItem(`${OPERATOR_PREFIX}${next.email}`) || 'null');
        if (!op && next.role === 'Operator' && next.email === 'operator@whereismybus.in') {
          op = createStarterOperatorData();
          localStorage.setItem(`${OPERATOR_PREFIX}${next.email}`, JSON.stringify(op));
        }
        setOperatorData(op || { companyName: '', buses: [], drivers: [], schedules: [] });
        setOperatorVersion((v) => v + 1);
        const trip = JSON.parse(localStorage.getItem(`wmb-active-trip:${next.email}`) || 'null');
        setDriverTrip(trip || null);
      } catch {
        // ignore
      }
    } else {
      localStorage.removeItem('wmb-account');
    }
  };

  const logout = async () => {
    await signOut(auth);
    setAccount(null);
    setDriverGpsCoords(null);
    setDriverTrip(null);
    setOperatorData({ companyName: '', buses: [], drivers: [], schedules: [] });
    setAuthPrompt(false);
    setAuthRole(null);
    setActivePageState('home');
  };


  // Restore and validate the Firebase session whenever the app loads.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
  if (isSignupInProgress()) return;

  try {
        if (!firebaseUser) {
          setAccount(null);
          setActivePageState('home');
          return;
        }

        const profileSnapshot = await getDoc(
          doc(db, 'users', firebaseUser.uid)
        );

        if (!profileSnapshot.exists()) {
          await signOut(auth);
          setAccount(null);
          setActivePageState('home');
          return;
        }

        const profile = profileSnapshot.data();

        const allowedRoles: UserRole[] = [
          'Passenger',
          'Driver',
          'Operator',
          'Admin'
        ];

        if (
          !allowedRoles.includes(profile.role as UserRole) ||
          profile.status !== 'active'
        ) {
          await signOut(auth);
          setAccount(null);
          setActivePageState('home');
          return;
        }

        const restoredAccount: Account = {
          uid: firebaseUser.uid,
          name: typeof profile.name === 'string' ? profile.name : '',
          email: firebaseUser.email || '',
          phone: typeof profile.phone === 'string' ? profile.phone : '',
          phoneDigits: typeof profile.phoneDigits === 'string'
            ? profile.phoneDigits
            : '',
          role: profile.role as UserRole,
          ...(typeof profile.companyName === 'string'
            ? { companyName: profile.companyName }
            : {})
        };

        setAccount(restoredAccount);
        setActivePageState('workspace');

      } catch (error) {
        console.error('Firebase session restoration failed:', error);

        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error('Firebase sign-out failed:', signOutError);
        }

        setAccount(null);
        setActivePageState('home');

      } finally {
        setAuthLoading(false);
      }
    });

    return unsubscribe;
  }, []);


  const openLoginForRole = (role: UserRole) => {
    setAuthRole(role);
    setAuthMode('login');
    setAuthPrompt(false);
    setActivePageState('auth');
  };

  const openAuthPage = (mode: 'login' | 'signup', role: UserRole | null = null) => {
    setAuthMode(mode);
    setAuthRole(role);
    setAuthPrompt(false);
    setActivePageState('auth');
  };

  const saveOperatorData = (data: OperatorData) => {
    setOperatorData(data);
    if (account) {
      localStorage.setItem(`${OPERATOR_PREFIX}${account.email}`, JSON.stringify(data));
      setOperatorVersion((v) => v + 1);
    }
  };

  const startDriverTrip = (busNumber: string) => {
    if (!account) return;
    const trip: DriverTrip = { busNumber, startedAt: Date.now() };
    localStorage.setItem(`wmb-active-trip:${account.email}`, JSON.stringify(trip));
    localStorage.setItem(`wmb-selected-bus:${account.email}`, busNumber);
    setDriverTrip(trip);

    // Automatically ensure driver is listed under all operator rosters for this bus
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('wmb-operator-data:')) continue;
        const op = JSON.parse(localStorage.getItem(key) || 'null');
        if (op && Array.isArray(op.buses) && Array.isArray(op.drivers)) {
          const ownsBus = op.buses.some((b: { number: string }) => b.number === busNumber);
          if (ownsBus) {
            const phoneDigits = account.phoneDigits || normalizePhone(account.phone);
            const existingDriver = op.drivers.find((d: { phoneDigits?: string; phone?: string }) =>
              (d.phoneDigits && d.phoneDigits === phoneDigits) || d.phone === account.phone
            );
            if (existingDriver) {
              existingDriver.assignedBusNumber = busNumber;
            } else {
              op.drivers.push({
                name: account.name,
                phone: account.phone,
                phoneDigits,
                license: 'DL-' + phoneDigits.slice(-6),
                assignedBusNumber: busNumber,
              });
            }
            localStorage.setItem(key, JSON.stringify(op));
          }
        }
      }
    } catch {
      // ignore
    }
  };

  const endDriverTrip = () => {
    if (!account || !driverTrip) return;
    const completed = { ...driverTrip, endedAt: Date.now() };
    const key = `wmb-trip-history:${account.email}`;
    try {
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const list = Array.isArray(existing) ? existing : [];
      list.unshift(completed);
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // ignore
    }
    localStorage.removeItem(`wmb-active-trip:${account.email}`);
    setDriverTrip(null);
    setDriverGpsCoords(null);
    setCompletedTripCount(countCompletedTrips());
  };

  // Merge initial stops & routes with any operator-created schedules
  const { stops, routes, extraSimBuses } = useMemo(() => {
    const allStops = [...INITIAL_STOPS];
    const allRoutes = [...INITIAL_ROUTES];
    const extraBuses: Omit<
      SimulatedBus,
      'lat' | 'lng' | 'headingDeg' | 'nextStopId' | 'etaToNextStopMin' | 'lastUpdatedAt'
    >[] = [];

    const records = readAllOperatorRecords();
    const findOrCreateStop = (name: string, indexSeed: number): StopLocation => {
      const normalized = name.trim().toLowerCase();
      const existing = allStops.find(
        (s) => s.name.toLowerCase() === normalized || s.name.toLowerCase().startsWith(normalized)
      );
      if (existing) return existing;
      const known = KNOWN_CITY_COORDS[normalized];
      const offsetLat = known ? known.lat : 23.3522 + (((indexSeed * 37) % 100) - 50) * 0.004;
      const offsetLng = known ? known.lng : 85.3347 + (((indexSeed * 53) % 100) - 50) * 0.005;
      const customStop: StopLocation = {
        id: `op-stop-${normalized.replace(/[^a-z0-9]/g, '-')}`,
        cityId: 'jharkhand',
        name: name.trim(),
        nameHi: name.trim(),
        code: known ? known.code : name.trim().slice(0, 3).toUpperCase(),
        lat: offsetLat,
        lng: offsetLng,
        landmark: `${name.trim()} Central Bus Stand`,
        landmarkHi: `${name.trim()} à¤¬à¤¸ à¤¸à¥à¤Ÿà¥ˆà¤‚à¤¡`,
      };
      allStops.push(customStop);
      return customStop;
    };

    let seed = 1;
    for (const rec of records) {
      for (const sched of rec.schedules) {
        if (!sched.isActive) continue;
        const bus = rec.buses.find((b) => b.number === sched.busNumber && b.isActive);
        if (!bus) continue;
        const fromStop = findOrCreateStop(sched.from, seed++);
        const toStop = findOrCreateStop(sched.to, seed++);
        const routeId = `op-route-${sched.id}`;
        const midLat = (fromStop.lat + toStop.lat) / 2 + 0.003;
        const midLng = (fromStop.lng + toStop.lng) / 2;

        allRoutes.push({
          id: routeId,
          cityId: fromStop.cityId,
          code: 'OP',
          name: `${bus.route} (${sched.from} â†’ ${sched.to})`,
          nameHi: `${bus.route} (${sched.from} â†’ ${sched.to})`,
          color: '#d97706',
          stopIds: [fromStop.id, toStop.id],
          path: [
            [fromStop.lat, fromStop.lng],
            [midLat, midLng],
            [toStop.lat, toStop.lng],
          ],
          headwayMinutes: sched.frequency,
          farePerSegment: 15,
          firstBus: sched.departure,
          lastBus: sched.reachTime || sched.destinationArrival || '23:30',
          isOperatorAdded: true,
        });

        extraBuses.push({
          id: `op-bus-${sched.id}`,
          busName: bus.route || bus.number,
          busNameHi: bus.route || bus.number,
          number: bus.number,
          routeId,
          cityId: fromStop.cityId,
          progress: 0.25,
          direction: 1,
          speedPerSec: 0.0045,
          speedKmh: 28,
          occupancy: 'Seats Available',
          status: 'On Time',
        });
      }
    }

    return { stops: allStops, routes: allRoutes, extraSimBuses: extraBuses };
  }, [operatorVersion]);

  const stopsById = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const routesById = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  // Live bus state
  const [buses, setBuses] = useState<SimulatedBus[]>(() => {
    const now = Date.now();
    return [...INITIAL_SIMULATED_BUSES].map((b) => {
      const route = INITIAL_ROUTES.find((r) => r.id === b.routeId)!;
      const pt = getPointAlongRoute(route.path, b.progress, b.direction);
      const next = computeBusNextStop(b, route, new Map(INITIAL_STOPS.map((s) => [s.id, s])));
      return {
        ...b,
        lat: pt.lat,
        lng: pt.lng,
        headingDeg: pt.headingDeg,
        nextStopId: next.nextStopId,
        etaToNextStopMin: next.etaMinutes,
        lastUpdatedAt: now,
      };
    });
  });

  // Sync extra operator buses when operator schedules change
  useEffect(() => {
    setBuses((prev) => {
      const baseBuses = prev.filter((b) => !b.id.startsWith('op-bus-'));
      const now = Date.now();
      const added: SimulatedBus[] = extraSimBuses.map((eb) => {
        const existing = prev.find((p) => p.id === eb.id);
        if (existing) return existing;
        const route = routesById.get(eb.routeId);
        if (!route) {
          return {
            ...eb,
            lat: 22.8046,
            lng: 86.2029,
            headingDeg: 0,
            nextStopId: '',
            etaToNextStopMin: 2,
            lastUpdatedAt: now,
          };
        }
        const pt = getPointAlongRoute(route.path, eb.progress, eb.direction);
        const next = computeBusNextStop(eb, route, stopsById);
        return {
          ...eb,
          lat: pt.lat,
          lng: pt.lng,
          headingDeg: pt.headingDeg,
          nextStopId: next.nextStopId,
          etaToNextStopMin: next.etaMinutes,
          lastUpdatedAt: now,
        };
      });
      return [...baseBuses, ...added];
    });
  }, [extraSimBuses, routesById, stopsById]);

  // Live simulation loop (updates every 900ms)
  useEffect(() => {
    if (!isSimRunning) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setBuses((prev) =>
        prev.map((bus) => {
          const route = routesById.get(bus.routeId);
          if (!route) return bus;

          // Check if driver is actively broadcasting GPS for this bus
          const isDriverActive = Boolean(driverTrip && driverTrip.busNumber === bus.number);
          if (isDriverActive && driverGpsCoords) {
            return {
              ...bus,
              lat: driverGpsCoords.lat,
              lng: driverGpsCoords.lng,
              status: 'Live GPS',
              isDriverLive: true,
              lastUpdatedAt: now,
            };
          }

          let nextProg = bus.progress + bus.direction * bus.speedPerSec * 0.9;
          let nextDir = bus.direction;
          if (nextProg >= 1) {
            nextProg = 1;
            nextDir = -1;
          } else if (nextProg <= 0) {
            nextProg = 0;
            nextDir = 1;
          }

          const pt = getPointAlongRoute(route.path, nextProg, nextDir);
          const next = computeBusNextStop(
            { progress: nextProg, direction: nextDir, speedKmh: bus.speedKmh, routeId: bus.routeId },
            route,
            stopsById
          );

          return {
            ...bus,
            progress: nextProg,
            direction: nextDir,
            lat: pt.lat,
            lng: pt.lng,
            headingDeg: pt.headingDeg,
            nextStopId: next.nextStopId,
            etaToNextStopMin: next.etaMinutes,
            status: isDriverActive ? 'Live GPS' : 'On Time',
            isDriverLive: isDriverActive,
            lastUpdatedAt: now,
          };
        })
      );
    }, 900);
    return () => window.clearInterval(interval);
  }, [isSimRunning, routesById, stopsById, driverTrip, driverGpsCoords]);

  const jumpToBusOnMap = (busNumber: string) => {
    if (!account) {
      setAuthPrompt(true);
      setActivePageState('auth');
      return;
    }
    const target = buses.find((b) => b.number === busNumber);
    if (target) {
      setCityId(target.cityId);
      setSelectedRouteId(target.routeId);
      setSelectedBusId(target.id);
      setFollowSelectedBus(true);
    }
    setActivePageState('map');
  };

  const selectBusByNumber = (busNumber: string) => {
    const target = buses.find((b) => b.number === busNumber);
    if (target) {
      setCityId(target.cityId);
      setSelectedRouteId(target.routeId);
      setSelectedBusId(target.id);
      setFollowSelectedBus(true);
    }
  };

  // Reset city-specific selections when switching cities
  const handleSetCityId = (nextCity: CityId) => {
    setCityId(nextCity);
    setSelectedRouteId(null);
    setSelectedStopId(null);
    setSelectedBusId(null);
    setOriginStopId('');
    setDestinationStopId('');
    setFollowSelectedBus(false);
  };

  return (
    <AppContext.Provider
      value={{
    authLoading,
    theme,
        toggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
        language,
        toggleLanguage: () => setLanguage((l) => (l === 'en' ? 'hi' : 'en')),
        activePage,
        setActivePage,
        isSiteMaximized,
        setSiteMaximized,
        toggleSiteMaximize,
        cityId,
        setCityId: handleSetCityId,
        stops,
        routes,
        buses,
        isSimRunning,
        setIsSimRunning,
        selectedRouteId,
        setSelectedRouteId,
        selectedStopId,
        setSelectedStopId,
        selectedBusId,
        setSelectedBusId,
        originStopId,
        setOriginStopId,
        destinationStopId,
        setDestinationStopId,
        followSelectedBus,
        setFollowSelectedBus,
        account,
        setAccount,
        logout,
        operatorData,
        saveOperatorData,
        driverTrip,
        startDriverTrip,
        endDriverTrip,
        driverGpsCoords,
        setDriverGpsCoords,
        completedTripCount,
        jumpToBusOnMap,
        selectBusByNumber,
        authPrompt,
        setAuthPrompt,
        authRole,
        setAuthRole,
        authMode,
        setAuthMode,
        openLoginForRole,
        openAuthPage,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
