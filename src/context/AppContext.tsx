import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isSignupInProgress } from '../authFlow';
import { INITIAL_STOPS } from '../data/transitData';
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
export interface PassengerLiveTrip {
  busId: string;
  busNumber: string;
  route: string;
  lat: number;
  lng: number;
  speed: number | null;
  heading: number | null;
  isActive: true;
  startedAt: number | null;
  updatedAt: number;
}

export interface PassengerScheduledBus {
  companyId: string;
  companyName: string;
  busNumber: string;
  busName: string;
  busType: string;
  capacity: number | null;
  busStatus: string;
  routeId: string;
  routeCode: string;
  routeName: string;
  origin: string;
  destination: string;
  stops: string[];
  fare: number | null;
  stopsCount: number | null;
  routeColor: string;
  distanceKm: number | null;

  scheduleId: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  frequency: number | null;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000';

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
  liveTrips: PassengerLiveTrip[];
  scheduledBuses: PassengerScheduledBus[];
  logout: () => Promise<void>;
  operatorData: OperatorData;
  saveOperatorData: (data: OperatorData) => void;
  driverTrip: DriverTrip | null;
  startDriverTrip: (busNumber: string) => void;
  endDriverTrip: () => void;
  driverGpsCoords: { lat: number; lng: number } | null;
  setDriverGpsCoords: (coords: { lat: number; lng: number } | null) => void;
  gpsEnabled: boolean;
  gpsAcquiring: boolean;
  gpsStatus: string;
  gpsLastUpdatedAt: number | null;
  gpsFixReceived: boolean;
  startDriverGps: (highAccuracy: boolean) => void;
  stopDriverGps: () => void;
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
  const [gpsEnabled, setGpsEnabled] = useState(false);
const [gpsAcquiring, setGpsAcquiring] = useState(false);
const [gpsStatus, setGpsStatus] = useState('GPS off');
const [gpsLastUpdatedAt, setGpsLastUpdatedAt] = useState<number | null>(null);
const [gpsFixReceived, setGpsFixReceived] = useState(false);

const gpsWatchIdRef = useRef<number | null>(null);
const gpsTripActiveRef = useRef(false);
const gpsUploadInFlightRef = useRef(false);
const gpsLastSentAtRef = useRef(0);
  const [completedTripCount, setCompletedTripCount] = useState<number>(() => countCompletedTrips());
  const [operatorVersion, setOperatorVersion] = useState(0);
  const [liveTrips, setLiveTrips] = useState<PassengerLiveTrip[]>([]);
  const [scheduledBuses, setScheduledBuses] = useState<PassengerScheduledBus[]>([]);

  useEffect(() => {
  const canViewLiveTrips =
    account?.role === 'Passenger' ||
    account?.role === 'Admin';

  if (!account || !canViewLiveTrips) {
    setLiveTrips([]);
    return;
  }

  let isMounted = true;
  let requestInFlight = false;

  const loadLiveTrips = async () => {
    if (requestInFlight) return;

    requestInFlight = true;

    try {
      const user = auth.currentUser;

      if (!user || user.uid !== account.uid) {
        if (isMounted) setLiveTrips([]);
        return;
      }

      const token = await user.getIdToken();

      const response = await fetch(
        `${API_BASE_URL}/api/passenger/live-trips`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Live trips request failed (${response.status}).`
        );
      }

      if (isMounted) {
        setLiveTrips(Array.isArray(data.trips) ? data.trips : []);
      }
    } catch (error) {
      console.error('Unable to load passenger live trips:', error);
    } finally {
      requestInFlight = false;
    }
  };

  void loadLiveTrips();

  const intervalId = window.setInterval(() => {
    void loadLiveTrips();
  }, 3000);

  return () => {
    isMounted = false;
    window.clearInterval(intervalId);
  };
}, [account?.uid, account?.role]);

  // Load published Operator schedules for Passenger search.
  useEffect(() => {
    const canViewSchedules =
      account?.role === 'Passenger' ||
      account?.role === 'Admin';

    if (!account || !canViewSchedules) {
      setScheduledBuses([]);
      return;
    }

    let isMounted = true;
    let requestInFlight = false;

    const loadScheduledBuses = async () => {
      if (requestInFlight) return;

      requestInFlight = true;

      try {
        const user = auth.currentUser;

        if (!user || user.uid !== account.uid) {
          if (isMounted) setScheduledBuses([]);
          return;
        }

        const token = await user.getIdToken();

        const response = await fetch(
          `${API_BASE_URL}/api/passenger/scheduled-buses`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.error ||
              `Scheduled buses request failed (${response.status}).`
          );
        }

        if (isMounted) {
          setScheduledBuses(
            Array.isArray(data.buses) ? data.buses : []
          );
        }
      } catch (error) {
        console.error('Unable to load passenger scheduled buses:', error);
      } finally {
        requestInFlight = false;
      }
    };

    void loadScheduledBuses();

    const intervalId = window.setInterval(() => {
      void loadScheduledBuses();
    }, 60000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [account?.uid, account?.role]);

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
        const op = JSON.parse(localStorage.getItem(`${OPERATOR_PREFIX}${next.email}`) || 'null');
setOperatorData(op || { companyName: '', buses: [], drivers: [], schedules: [] });
        setOperatorVersion((v) => v + 1);
        const trip = JSON.parse(localStorage.getItem(`wmb-active-trip:${next.email}`) || 'null');
        setDriverTrip(trip || null);
      } catch {
        // ignore
      }
    } else {
      stopDriverGps();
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

  const stopDriverGps = () => {
  if (gpsWatchIdRef.current !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(gpsWatchIdRef.current);
  }

  gpsWatchIdRef.current = null;
  gpsTripActiveRef.current = false;
  gpsUploadInFlightRef.current = false;
  gpsLastSentAtRef.current = 0;

  setGpsEnabled(false);
  setGpsAcquiring(false);
  setGpsFixReceived(false);
  setGpsLastUpdatedAt(null);
  setDriverGpsCoords(null);
  setGpsStatus('GPS off');
};

const sendProviderGpsUpdate = async (
  lat: number,
  lng: number,
  speed: number | null,
  heading: number | null,
  force = false
) => {
  if (!gpsTripActiveRef.current || gpsUploadInFlightRef.current) return;

  if (!force && Date.now() - gpsLastSentAtRef.current < 3000) {
    return;
  }

  const user = auth.currentUser;
  if (!user) return;

  gpsUploadInFlightRef.current = true;
  gpsLastSentAtRef.current = Date.now();

  try {
    const token = await user.getIdToken();

    const response = await fetch(`${API_BASE_URL}/api/driver/trips/location`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ lat, lng, speed, heading }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `GPS update failed (${response.status}).`);
    }
  } catch (error) {
    console.error('Provider GPS update failed:', error);
    setGpsStatus(
      error instanceof Error ? error.message : 'Unable to update live GPS.'
    );
  } finally {
    gpsUploadInFlightRef.current = false;
  }
};

const startDriverGps = (highAccuracy: boolean) => {
  if (gpsWatchIdRef.current !== null) return;

  if (!navigator.geolocation) {
    setGpsEnabled(false);
    setGpsAcquiring(false);
    setGpsFixReceived(false);
    setGpsStatus('Geolocation is not supported by this browser.');
    return;
  }

  setGpsFixReceived(false);
  setGpsEnabled(false);
  setGpsAcquiring(true);
  setGpsLastUpdatedAt(null);
  setDriverGpsCoords(null);
  setGpsStatus('Acquiring genuine GPS location...');

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      setDriverGpsCoords({ lat, lng });
      setGpsLastUpdatedAt(Date.now());
      setGpsFixReceived(true);
      setGpsEnabled(true);
      setGpsAcquiring(false);
      setGpsStatus(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);

      if (gpsTripActiveRef.current) {
        void sendProviderGpsUpdate(
          lat,
          lng,
          position.coords.speed,
          position.coords.heading
        );
      }
    },
    (error) => {
      if (gpsWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }

      gpsWatchIdRef.current = null;
      setGpsEnabled(false);
      setGpsAcquiring(false);
      setGpsFixReceived(false);
      setGpsLastUpdatedAt(null);
      setDriverGpsCoords(null);

      setGpsStatus(
        error.code === error.PERMISSION_DENIED
          ? 'Location permission denied'
          : 'Unable to obtain GPS location'
      );
    },
    {
      enableHighAccuracy: highAccuracy,
      maximumAge: 0,
      timeout: 15000,
    }
  );

  gpsWatchIdRef.current = watchId;
};

  const startDriverTrip = (busNumber: string) => {
    if (!account) return;
    const trip: DriverTrip = { busNumber, startedAt: Date.now() };
    localStorage.setItem(`wmb-active-trip:${account.email}`, JSON.stringify(trip));
    localStorage.setItem(`wmb-selected-bus:${account.email}`, busNumber);
    setDriverTrip(trip);
    gpsTripActiveRef.current = true;
gpsLastSentAtRef.current = 0;

if (driverGpsCoords) {
  void sendProviderGpsUpdate(
    driverGpsCoords.lat,
    driverGpsCoords.lng,
    null,
    null,
    true
  );
}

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
    stopDriverGps();
    setDriverTrip(null);
    setDriverGpsCoords(null);
    setCompletedTripCount(countCompletedTrips());
  };

  // Merge initial stops & routes with any operator-created schedules
  const { stops, routes,} = useMemo(() => {
    const allStops = [...INITIAL_STOPS];
    const allRoutes: BusRoute[] = [];
    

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

        
      }
    }

    return { stops: allStops, routes: allRoutes};
  }, [operatorVersion]);

  const stopsById = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const routesById = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  // Live bus state
  const [buses, setBuses] = useState<SimulatedBus[]>([]);

  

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
        liveTrips,
        scheduledBuses,
        logout,
        operatorData,
        saveOperatorData,
        driverTrip,
        startDriverTrip,
        endDriverTrip,
        driverGpsCoords,
        setDriverGpsCoords,
        gpsEnabled,
        gpsAcquiring,
        gpsStatus,
        gpsLastUpdatedAt,
        gpsFixReceived,
        startDriverGps,
        stopDriverGps,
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
