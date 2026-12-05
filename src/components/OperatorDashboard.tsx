import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crosshair,
  Download,
  FileText,
  Home,
  Info,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Plus,
  Route as RouteIcon,
  Search,
  Settings,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  OperatorActivity,
  OperatorBus,
  OperatorData,
  OperatorDriver,
  OperatorNotification,
  OperatorRoute,
} from '../types/transit';

import { InteractiveMap } from './InteractiveMap';
import { auth } from '../firebase';

type OperatorSection =
  | 'dashboard'
  | 'register-bus'
  | 'add-route'
  | 'manage-schedule'
  | 'active-buses'
  | 'monitor-bus'
  | 'trip-details'
  | 'reports'
  | 'settings';

const SIDEBAR_BUS_IMAGE = '/src/assets/images/operator_sidebar_bus_1795852162387.jpg';
const OPERATOR_AVATAR_IMAGE = '/src/assets/images/operator_avatar_1795852161622.jpg';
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

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatHeaderDateTime(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const day = date.toLocaleDateString('en-US', { day: '2-digit' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${weekday}, ${day} ${month} ${year} · ${time}`;
}

export const OperatorDashboard: React.FC = () => {
  const {
    account,
    logout,
    language,
    buses,
    routes,
    isSimRunning,
    setIsSimRunning,
    selectedBusId,
    selectBusByNumber,
    jumpToBusOnMap,
    setActivePage,
    operatorData,
    saveOperatorData,
    driverTrip,
    completedTripCount,
  } = useApp();

  const hi = language === 'hi';
  const [section, setSection] = useState<OperatorSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [sidebarBusImgFailed, setSidebarBusImgFailed] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  // Filters & search
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetStatusFilter, setFleetStatusFilter] = useState<'All' | 'On Trip' | 'Idle' | 'Delayed'>('All');
  const [tripFilter, setTripFilter] = useState<'All' | 'Ongoing' | 'Completed' | 'Scheduled' | 'Delayed'>('All');
  const [tripSearch, setTripSearch] = useState('');

  // Register Bus form
  const [busNumber, setBusNumber] = useState('');
  const [busRouteInput, setBusRouteInput] = useState('');
  const [busCapacity, setBusCapacity] = useState(44);
  const [busType, setBusType] = useState('AC Deluxe Coach');
  const [busDriverName, setBusDriverName] = useState('');
  const [busDriverPhone, setBusDriverPhone] = useState('');
  const [busStatusInput, setBusStatusInput] = useState<'On Trip' | 'Idle' | 'Delayed'>('On Trip');

// Approved driver assignment
const [selectedDriverUid, setSelectedDriverUid] = useState('');
const [driverBusAssign, setDriverBusAssign] = useState('');
const [approvedDrivers, setApprovedDrivers] = useState<ApiOperatorDriver[]>([]);
const [apiLoading, setApiLoading] = useState(false);

  // Add Route form
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [routeOrigin, setRouteOrigin] = useState('');
  const [routeDest, setRouteDest] = useState('');
  const [routeStopsText, setRouteStopsText] = useState('');
  const [routeStopsCount, setRouteStopsCount] = useState(5);
  const [routeDistanceKm, setRouteDistanceKm] = useState(120);
  const [routeFare, setRouteFare] = useState(180);
  const [routeColor, setRouteColor] = useState('#1769df');

  // Schedule form
  const [schedBus, setSchedBus] = useState('');
  const [schedFrom, setSchedFrom] = useState('');
  const [schedTo, setSchedTo] = useState('');
  const [schedDeparture, setSchedDeparture] = useState('08:30');
  const [schedArrival, setSchedArrival] = useState('12:00');
  const [schedFrequency, setSchedFrequency] = useState(60);
  const [schedDriverPhone, setSchedDriverPhone] = useState('');

  // Settings form
  const [companyInput, setCompanyInput] = useState(operatorData.companyName);
  const [dispatchPhone, setDispatchPhone] = useState(
    operatorData.settings?.dispatchPhone || account?.phone || '+91 98765 33445'
  );
  const [delayThreshold, setDelayThreshold] = useState(operatorData.settings?.delayAlertMin ?? 15);
  const [offlineThreshold, setOfflineThreshold] = useState(operatorData.settings?.offlineAlertMin ?? 30);
  const [autoSyncMap, setAutoSyncMap] = useState(operatorData.settings?.autoSyncMap ?? true);

  // Selected bus focus for Fleet Overview & Live Tracking
  const [focusedBusNumber, setFocusedBusNumber] = useState<string>(
    operatorData.buses[0]?.number || buses[0]?.number || ''
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setCompanyInput(operatorData.companyName);
    if (operatorData.settings) {
      setDispatchPhone(operatorData.settings.dispatchPhone);
      setDelayThreshold(operatorData.settings.delayAlertMin);
      setOfflineThreshold(operatorData.settings.offlineAlertMin);
      setAutoSyncMap(operatorData.settings.autoSyncMap);
    }
  }, [operatorData]);

  useEffect(() => {
    if (!focusedBusNumber && operatorData.buses.length > 0) {
      setFocusedBusNumber(operatorData.buses[0].number);
    }
  }, [operatorData.buses, focusedBusNumber]);

  const showToast = (text: string, tone: 'success' | 'error' = 'success') => {
    setFeedback({ text, tone });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };


 
const loadOperatorResources = async () => {
  setApiLoading(true);

  try {
    const [busResult, driverResult, routeResult, scheduleResult] =
      await Promise.all([
        operatorApi<{
          success: boolean;
          buses: (OperatorBus & { id: string })[];
        }>('/api/operator/buses'),

        operatorApi<{
          success: boolean;
          drivers: ApiOperatorDriver[];
        }>('/api/operator/drivers'),

        operatorApi<{
          success: boolean;
          routes: (OperatorRoute & { id: string })[];
        }>('/api/operator/routes'),

        operatorApi<{
          success: boolean;
          schedules: (OperatorData['schedules'][number] & {
            routeId?: string;
          })[];
        }>('/api/operator/schedules'),
      ]);

    const mappedBuses: OperatorBus[] = busResult.buses.map((bus) => ({
      ...bus,
      id: bus.id,
      number: bus.number || bus.id,
      driverUid: bus.driverUid || undefined,
    }));

    const mappedDrivers: OperatorDriver[] = driverResult.drivers.map(
      (driver) => ({
        name: driver.name,
        phone: driver.phone || '',
        phoneDigits: (driver.phone || '').replace(/\D/g, ''),
        license: '',
        assignedBusNumber: driver.assignedBusId || undefined,
      })
    );

    setApprovedDrivers(driverResult.drivers);

    saveOperatorData({
      ...operatorData,
      buses: mappedBuses,
      drivers: mappedDrivers,
      routes: routeResult.routes,
      schedules: scheduleResult.schedules,
    });
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to load company resources.',
      'error'
    );
  } finally {
    setApiLoading(false);
  }
};


useEffect(() => {
  if (account?.role === 'Operator') {
    void loadOperatorResources();
  }
}, [account?.uid]);

  const opRoutes = operatorData.routes || [];
  const opActivities = operatorData.activities || [];
  const opNotifications = operatorData.notifications || [];
  const unreadNotifCount = opNotifications.filter((n) => !n.read).length;

  const pushActivity = (
    nextData: OperatorData,
    text: string,
    textHi: string,
    type: OperatorActivity['type']
  ): OperatorData => {
    const entry: OperatorActivity = {
      id: `act-${Date.now().toString(36)}`,
      text,
      textHi,
      timeLabel: formatClockTime(new Date()),
      timestamp: Date.now(),
      type,
    };

    return {
      ...nextData,
      activities: [entry, ...(nextData.activities || [])].slice(0, 20),
    };
  };

  // Derive live telemetry & unified bus rows
  const fleetRows = useMemo(() => {
    return operatorData.buses.map((b) => {
      const simMatch = buses.find((sb) => sb.number === b.number);
      const assignedDriver =
        b.driverName ||
        operatorData.drivers.find((d) => d.assignedBusNumber === b.number)?.name ||
        (hi ? 'असाइन नहीं' : 'Unassigned');
      const liveDriverActive = Boolean(driverTrip && driverTrip.busNumber === b.number);
      const derivedStatus: 'On Trip' | 'Idle' | 'Delayed' | 'Maintenance' = liveDriverActive
        ? 'On Trip'
        : b.status || (b.isActive ? 'On Trip' : 'Idle');
      const nextStopName = simMatch
        ? simMatch.nextStopId
        : b.route.split('→').pop()?.trim() || b.route;

      return {
        bus: b,
        driverName: assignedDriver,
        status: derivedStatus,
        simBus: simMatch || null,
        nextStopName,
      };
    });
  }, [operatorData.buses, operatorData.drivers, buses, driverTrip, hi]);

  const totalBusesCount = operatorData.buses.length;
  const activeBusesCount = fleetRows.filter((r) => r.bus.isActive && r.status === 'On Trip').length;
  const totalRoutesCount = opRoutes.length > 0 ? opRoutes.length : routes.length;
  const todaysTripsCount =
    operatorData.schedules.length + completedTripCount + (driverTrip ? 1 : 0);

  const delayedCount = fleetRows.filter((r) => r.status === 'Delayed').length;
  const ongoingCount = fleetRows.filter((r) => r.status === 'On Trip').length;
  const completedTodayCount = Math.max(
    completedTripCount,
    operatorData.schedules.filter((s) => s.isActive).length > 0
      ? Math.max(0, todaysTripsCount - ongoingCount - delayedCount)
      : 0
  );

  const filteredFleetRows = useMemo(() => {
    const q = fleetSearch.trim().toLowerCase();
    return fleetRows.filter((r) => {
      if (fleetStatusFilter !== 'All' && r.status !== fleetStatusFilter) return false;
      if (!q) return true;
      return (
        r.bus.number.toLowerCase().includes(q) ||
        r.driverName.toLowerCase().includes(q) ||
        r.bus.route.toLowerCase().includes(q)
      );
    });
  }, [fleetRows, fleetSearch, fleetStatusFilter]);

  const selectedFleetItem = useMemo(() => {
    if (selectedBusId) {
      const sim = buses.find((b) => b.id === selectedBusId);
      if (sim) {
        const match = fleetRows.find((r) => r.bus.number === sim.number);
        if (match) return match;
      }
    }
    return fleetRows.find((r) => r.bus.number === focusedBusNumber) || fleetRows[0] || null;
  }, [selectedBusId, buses, fleetRows, focusedBusNumber]);

  // Unified trips list for View Trip Details
  const tripRecords = useMemo(() => {
    const list: {
      id: string;
      busNumber: string;
      routeLabel: string;
      driverName: string;
      departure: string;
      arrival: string;
      status: 'Ongoing' | 'Completed' | 'Scheduled' | 'Delayed';
    }[] = [];

    if (driverTrip) {
      const busRow = fleetRows.find((r) => r.bus.number === driverTrip.busNumber);
      list.push({
        id: `live-${driverTrip.startedAt}`,
        busNumber: driverTrip.busNumber,
        routeLabel: busRow?.bus.route || 'Live Corridor',
        driverName: busRow?.driverName || 'Active Driver',
        departure: formatClockTime(new Date(driverTrip.startedAt)),
        arrival: hi ? 'जारी है' : 'In Progress',
        status: 'Ongoing',
      });
    }

    operatorData.schedules.forEach((s) => {
      const row = fleetRows.find((r) => r.bus.number === s.busNumber);
      const st: 'Ongoing' | 'Completed' | 'Scheduled' | 'Delayed' =
        row?.status === 'Delayed'
          ? 'Delayed'
          : row?.status === 'On Trip'
            ? 'Ongoing'
            : s.isActive
              ? 'Scheduled'
              : 'Completed';
      list.push({
        id: s.id,
        busNumber: s.busNumber,
        routeLabel: `${s.from} → ${s.to}`,
        driverName: row?.driverName || 'Assigned Driver',
        departure: s.departure,
        arrival: s.reachTime || s.destinationArrival || '—',
        status: st,
      });
    });

    // Read completed driver trips from localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('wmb-trip-history:')) continue;
        const hist = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(hist)) {
          hist.forEach((h: { busNumber: string; startedAt: number; endedAt?: number }, idx: number) => {
            const row = fleetRows.find((r) => r.bus.number === h.busNumber);
            list.push({
              id: `hist-${idx}-${h.startedAt}`,
              busNumber: h.busNumber,
              routeLabel: row?.bus.route || 'Completed Route',
              driverName: row?.driverName || 'Driver',
              departure: formatClockTime(new Date(h.startedAt)),
              arrival: h.endedAt ? formatClockTime(new Date(h.endedAt)) : '—',
              status: 'Completed',
            });
          });
        }
      }
    } catch {
      // ignore
    }

    return list;
  }, [driverTrip, operatorData.schedules, fleetRows, hi]);

  const filteredTrips = useMemo(() => {
    const q = tripSearch.trim().toLowerCase();
    return tripRecords.filter((tr) => {
      if (tripFilter !== 'All' && tr.status !== tripFilter) return false;
      if (!q) return true;
      return (
        tr.busNumber.toLowerCase().includes(q) ||
        tr.routeLabel.toLowerCase().includes(q) ||
        tr.driverName.toLowerCase().includes(q)
      );
    });
  }, [tripRecords, tripFilter, tripSearch]);

  // Handlers
  const handleSelectBusForMap = (busNum: string) => {
    setFocusedBusNumber(busNum);
    selectBusByNumber(busNum);
  };

  const handleRegisterBus = async (e: React.FormEvent) => {
  e.preventDefault();

  const cleaned = busNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const route = busRouteInput.trim();

  if (cleaned.length < 5 || !route) {
    showToast(
      hi ? 'मान्य बस नंबर और मार्ग दर्ज करें।' : 'Enter a valid bus number and route.',
      'error'
    );
    return;
  }

  if (operatorData.buses.some((b) => b.number === cleaned)) {
    showToast(
      hi ? 'यह बस नंबर पहले से पंजीकृत है।' : 'This bus number is already registered.',
      'error'
    );
    return;
  }

  try {
    setApiLoading(true);

    await operatorApi('/api/operator/buses', {
      method: 'POST',
      body: JSON.stringify({
        number: cleaned,
        route,
        capacity: Number(busCapacity) || 40,
        status: busStatusInput,
        isActive: busStatusInput !== 'Idle',
        busType: busType.trim() || 'Standard Coach',
      }),
    });

    await loadOperatorResources();

    setBusNumber('');
    setBusRouteInput('');
    setBusType('');
    setFocusedBusNumber(cleaned);

    showToast(
      hi
        ? `बस ${cleaned} सफलतापूर्वक पंजीकृत हुई।`
        : `Bus ${cleaned} registered successfully.`
    );
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to register bus.',
      'error'
    );
  } finally {
    setApiLoading(false);
  }
};

  const handleToggleBusStatus = async (
  busNum: string,
  nextStatus: 'On Trip' | 'Idle' | 'Delayed'
) => {
  try {
    setApiLoading(true);

    await operatorApi(
      `/api/operator/buses/${encodeURIComponent(busNum)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          isActive: nextStatus !== 'Idle',
        }),
      }
    );

    await loadOperatorResources();

    showToast(`${busNum} → ${nextStatus}`);
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to update bus status.',
      'error'
    );
  } finally {
    setApiLoading(false);
  }
};

  const handleDeleteBus = async (busNum: string) => {
  const confirmed = window.confirm(
    `Are you sure you want to delete bus ${busNum}?`
  );

  if (!confirmed) return;

  try {
    setApiLoading(true);

    await operatorApi(
      `/api/operator/buses/${encodeURIComponent(busNum)}`,
      {
        method: 'DELETE',
      }
    );

    await loadOperatorResources();

    showToast(
      hi ? `बस ${busNum} हटाई गई।` : `Bus ${busNum} removed.`
    );
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to delete bus.',
      'error'
    );
  } finally {
    setApiLoading(false);
  }
};

  const handleAddDriver = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!selectedDriverUid || !driverBusAssign) {
    showToast(
      hi
        ? 'कृपया स्वीकृत चालक और बस चुनें।'
        : 'Please select an approved driver and a bus.',
      'error'
    );
    return;
  }

  try {
    await operatorApi<{ success: boolean; message?: string }>(
      `/api/operator/buses/${encodeURIComponent(driverBusAssign)}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ driverUid: selectedDriverUid }),
      }
    );

    await loadOperatorResources();

    setSelectedDriverUid('');
    setDriverBusAssign('');

    showToast(
      hi ? 'चालक सफलतापूर्वक असाइन किया गया।' : 'Driver assigned successfully.'
    );
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to assign driver.',
      'error'
    );
  }
};
const handleUnassignDriver = async (busNum: string) => {
  try {
    await operatorApi(
      `/api/operator/buses/${encodeURIComponent(busNum)}/assign`,
      {
        method: 'DELETE',
      }
    );

    await loadOperatorResources();

    showToast(`Driver unassigned from ${busNum}.`);
  } catch (error) {
    showToast(
      error instanceof Error
        ? error.message
        : 'Unable to unassign driver.',
      'error'
    );
  }
};

const handleAddRoute = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!routeOrigin.trim() || !routeDest.trim()) {
    showToast('Enter route origin and destination.', 'error');
    return;
  }
  const orderedStops = routeStopsText
  .split(',')
  .map((stop) => stop.trim())
  .filter(Boolean);

const normalizeStop = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '');

const normalizedStops = orderedStops.map(normalizeStop);

if (
  orderedStops.length < 2 ||
  orderedStops.length > 40 ||
  new Set(normalizedStops).size !== normalizedStops.length ||
  normalizedStops[0] !== normalizeStop(routeOrigin) ||
  normalizedStops[orderedStops.length - 1] !== normalizeStop(routeDest)
) {
  showToast(
    'Enter 2–40 unique stops in order. First must match Origin and last must match Destination.',
    'error'
  );
  return;
}

  const code = (
    routeCode.trim() || `OP-${101 + opRoutes.length}`
  ).toUpperCase();

  const name =
    routeName.trim() ||
    `${routeOrigin.trim()} → ${routeDest.trim()}`;

  try {
    await operatorApi('/api/operator/routes', {
      method: 'POST',
      body: JSON.stringify({
        id: `route-${Date.now()}`,
        code,
        name,
        origin: routeOrigin.trim(),
        destination: routeDest.trim(),
        stops: orderedStops,
        stopsCount: orderedStops.length,
        distanceKm: Number(routeDistanceKm) || 80,
        fare: Number(routeFare) || 120,
        color: routeColor,
        isActive: true,
      }),
    });

    await loadOperatorResources();

    setRouteCode('');
    setRouteName('');
    setRouteOrigin('');
    setRouteStopsText('');
    setRouteDest('');

    showToast(`Route ${code} created successfully.`);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to create route.',
      'error'
    );
  }
};


  
const handleAddSchedule = async (e: React.FormEvent) => {
  e.preventDefault();

  if (
    !schedBus ||
    !schedFrom.trim() ||
    !schedTo.trim() ||
    schedFrom.trim() === schedTo.trim()
  ) {
    showToast('Choose a bus and distinct origin/destination.', 'error');
    return;
  }

  const selectedRoute = opRoutes.find(
    (route) =>
      route.isActive &&
      route.origin.trim().toLowerCase() === schedFrom.trim().toLowerCase() &&
      route.destination.trim().toLowerCase() === schedTo.trim().toLowerCase()
  );

  if (!selectedRoute) {
    showToast(
      'Create an active route with the same origin and destination first.',
      'error'
    );
    return;
  }

  try {
    const scheduleData = {
      busNumber: schedBus,
      id: `schedule-${Date.now()}`,
      routeId: selectedRoute.id,
      from: schedFrom.trim(),
      to: schedTo.trim(),
      departure: schedDeparture,
      reachTime: schedArrival,
      destinationArrival: schedArrival,
      frequency: Number(schedFrequency) || 60,
      driverPhone: schedDriverPhone.trim(),
      isActive: true,
    };

    await operatorApi('/api/operator/schedules', {
      method: 'POST',
      body: JSON.stringify(scheduleData),
    });

    await loadOperatorResources();

    setSchedFrom('');
    setSchedTo('');

    showToast('Schedule successfully published.');
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to publish schedule.',
      'error'
    );
  }
};


  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    saveOperatorData({
      ...operatorData,
      companyName: companyInput.trim() || operatorData.companyName,
      settings: {
        delayAlertMin: Number(delayThreshold) || 15,
        offlineAlertMin: Number(offlineThreshold) || 30,
        autoSyncMap,
        dispatchPhone: dispatchPhone.trim(),
      },
    });
    showToast(hi ? 'ऑपरेटर सेटिंग्स सहेजी गईं।' : 'Operator settings saved.');
  };

  const handleMarkNotificationRead = (id: string) => {
    saveOperatorData({
      ...operatorData,
      notifications: opNotifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    });
  };

  const handleMarkAllRead = () => {
    saveOperatorData({
      ...operatorData,
      notifications: opNotifications.map((n) => ({ ...n, read: true })),
    });
  };

  

  const handleExportCsv = () => {
    const headers = ['Bus Number', 'Driver', 'Route', 'Capacity', 'Status'];
    const csvRows = [
      headers.join(','),
      ...fleetRows.map((r) =>
        [
          r.bus.number,
          `"${r.driverName.replace(/"/g, '""')}"`,
          `"${r.bus.route.replace(/"/g, '""')}"`,
          r.bus.capacity,
          r.status,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fleet-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(hi ? 'CSV रिपोर्ट डाउनलोड की गई।' : 'Fleet report CSV downloaded.');
  };

  const navItems: { id: OperatorSection; label: string; labelHi: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', labelHi: 'डैशबोर्ड', icon: <Home className="w-4 h-4" /> },
    { id: 'register-bus', label: 'Register Bus', labelHi: 'बस पंजीकरण', icon: <Bus className="w-4 h-4" /> },
    { id: 'add-route', label: 'Add Bus Route', labelHi: 'मार्ग जोड़ें', icon: <Navigation className="w-4 h-4" /> },
    { id: 'manage-schedule', label: 'Manage Schedule', labelHi: 'समय-सारणी', icon: <Calendar className="w-4 h-4" /> },
    { id: 'active-buses', label: 'Active Buses', labelHi: 'सक्रिय बसें', icon: <Activity className="w-4 h-4" /> },
    { id: 'monitor-bus', label: 'Monitor Bus', labelHi: 'लाइव निगरानी', icon: <Crosshair className="w-4 h-4" /> },
    { id: 'trip-details', label: 'View Trip Details', labelHi: 'यात्रा विवरण', icon: <Clock className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', labelHi: 'रिपोर्ट्स', icon: <FileText className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', labelHi: 'सेटिंग्स', icon: <Settings className="w-4 h-4" /> },
  ];

  const statusTextClass = (st: string) => {
    if (st === 'On Trip' || st === 'Ongoing' || st === 'Completed') {
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900';
    }
    if (st === 'Delayed') {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900';
    }
    if (st === 'Scheduled') {
      return 'bg-blue-50 dark:bg-blue-950/50 text-[#1769df] dark:text-[#79aaff] border-blue-200 dark:border-blue-900';
    }
    return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  };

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
          {/* Sidebar Brand Header */}
          <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white text-[#0f2544] flex items-center justify-center shrink-0 shadow-sm">
                <Bus className="w-5 h-5 text-[#1769df]" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight truncate">Where Is My Bus</div>
                <div className="text-[11px] text-slate-300 truncate">Track · Manage · Grow</div>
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

          {/* Sidebar Nav List */}
          <nav className="px-3 py-3 space-y-1 overflow-y-auto flex-1" aria-label="Operator navigation">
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
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1769df] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{hi ? item.labelHi : item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold text-rose-300 hover:text-white hover:bg-rose-500/20 whitespace-nowrap transition-colors mt-2"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{hi ? 'लॉग आउट' : 'Logout'}</span>
            </button>
          </nav>
        </div>

        {/* Bottom Sidebar Coach Bus Visual */}
        <div className="relative h-32 shrink-0 overflow-hidden border-t border-white/10 bg-[#081326]">
          {!sidebarBusImgFailed ? (
            <img
              src={SIDEBAR_BUS_IMAGE}
              alt="Intercity bus fleet"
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

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Operator Header Bar */}
        <header className="px-4 sm:px-6 lg:px-8 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Open operator sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {hi ? 'वापसी पर स्वागत है,' : 'Welcome Back,'}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#092766] dark:text-white tracking-tight truncate">
                {operatorData.companyName || account?.name || (hi ? 'बस ऑपरेटर' : 'Bus Operator')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {hi
                  ? 'अपने बेड़े का प्रबंधन करें और रीयल-टाइम में बसों को ट्रैक करें।'
                  : 'Manage your fleet and track your buses in real-time.'}
              </p>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setIsSimRunning(!isSimRunning)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              title={hi ? 'लाइव ट्रैकिंग टॉगल करें' : 'Toggle live fleet tracking'}
            >
              <span
                className={`w-2 h-2 rounded-full ${isSimRunning ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden="true"
              />
              <span>{isSimRunning ? (hi ? 'ऑनलाइन' : 'Online') : hi ? 'रुका हुआ' : 'Paused'}</span>
            </button>

            <div className="hidden md:flex items-center gap-1.5 text-xs font-medium font-mono-tabular text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 pl-3">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatHeaderDateTime(nowClock)}</span>
            </div>

            <button
              type="button"
              onClick={() => setSection('dashboard')}
              className="relative w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#1769df]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((p) => !p)}
                className="flex items-center gap-1.5 p-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-[#1769df] transition-colors"
                aria-expanded={profileMenuOpen}
                aria-label="Operator profile menu"
              >
                <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1769df] text-white font-bold text-xs flex items-center justify-center">
                  {!avatarImgFailed ? (
                    <img
                      src={OPERATOR_AVATAR_IMAGE}
                      alt={account?.name || 'Operator'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(account?.name || 'O').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 mr-1" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30">
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-[#092766] dark:text-white truncate">
                      {account?.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {account?.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>{hi ? 'ऑपरेटर सेटिंग्स' : 'Operator Settings'}</span>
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

        {/* Feedback Toast Banner */}
        {feedback && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                feedback.tone === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              }`}
              role="status"
            >
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Section Body */}
        <div className="p-4 sm:p-6 lg:p-7 space-y-6 flex-1">
          {/* Empty Starter Banner for custom newly registered operators */}
          {totalBusesCount === 0 && section === 'dashboard' && (
            <div className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#092766] dark:text-white">
                  {hi ? 'आपका ऑपरेटर बेड़ा अभी खाली है' : 'Your operator fleet is currently empty'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {hi
                    ? 'अपनी पहली बस पंजीकृत करके अपना ऑपरेटर बेड़ा शुरू करें।'
                    : 'Register your first bus to start managing your operator fleet.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSection('register-bus')}
                  className="px-3.5 py-2 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold whitespace-nowrap"
                >
                  {hi ? '+ पहली बस जोड़ें' : '+ Register First Bus'}
                </button>
              </div>
            </div>
          )}

          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* Row 1: 4 KPI Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                      <Bus className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {hi ? 'कुल बसें' : 'Total Buses'}
                      </div>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                          {totalBusesCount}
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono-tabular">
                          +{Math.max(0, totalBusesCount > 0 ? 1 : 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('register-bus')}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline whitespace-nowrap shrink-0 self-end"
                  >
                    {hi ? 'सभी देखें →' : 'View All →'}
                  </button>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Navigation className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {hi ? 'सक्रिय बसें' : 'Active Buses'}
                      </div>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                          {activeBusesCount}
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono-tabular">
                          {isSimRunning ? (hi ? 'लाइव' : 'Live') : hi ? 'रुका' : 'Paused'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('active-buses')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 self-end"
                  >
                    {hi ? 'लाइव देखें →' : 'View Live →'}
                  </button>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                      <RouteIcon className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {hi ? 'कुल मार्ग' : 'Total Routes'}
                      </div>
                      <div className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white mt-0.5">
                        {totalRoutesCount}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('add-route')}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline whitespace-nowrap shrink-0 self-end"
                  >
                    {hi ? 'मार्ग देखें →' : 'View Routes →'}
                  </button>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Calendar className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {hi ? 'आज की यात्राएँ' : "Today's Trips"}
                      </div>
                      <div className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white mt-0.5">
                        {todaysTripsCount}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('manage-schedule')}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline whitespace-nowrap shrink-0 self-end"
                  >
                    {hi ? 'समय-सारणी →' : 'View Schedule →'}
                  </button>
                </div>
              </div>

              {/* Row 2: Fleet Overview (left) + Live Bus Tracking Map (right) */}
              <div className="grid xl:grid-cols-[1.35fr_1fr] gap-5 items-stretch">
                {/* Fleet Overview Table Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 bg-[#0f2544] text-white flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Bus className="w-4 h-4 text-[#79aaff]" />
                      <h2 className="text-sm font-bold">{hi ? 'फ्लीट अवलोकन' : 'Fleet Overview'}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
                      <div className="relative flex-1 sm:flex-initial">
                        <Search className="w-3.5 h-3.5 text-slate-300 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={fleetSearch}
                          onChange={(e) => setFleetSearch(e.target.value)}
                          placeholder={hi ? 'बस / चालक खोजें…' : 'Search bus/driver…'}
                          className="h-8 pl-8 pr-2.5 rounded-lg bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-300 focus:outline-none focus:border-[#79aaff] w-full sm:w-44"
                        />
                      </div>
                      <span className="text-xs font-semibold text-emerald-300 whitespace-nowrap">
                        {isSimRunning ? (hi ? 'लाइव स्थिति' : 'Live Status') : hi ? 'रुका हुआ' : 'Paused'}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4">{hi ? 'बस नंबर' : 'Bus No.'}</th>
                          <th className="py-3 px-3">{hi ? 'चालक' : 'Driver Name'}</th>
                          <th className="py-3 px-3">{hi ? 'मार्ग' : 'Route'}</th>
                          <th className="py-3 px-3">{hi ? 'स्थिति' : 'Status'}</th>
                          <th className="py-3 px-4 text-right">{hi ? 'कार्रवाई' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                        {filteredFleetRows.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                              {hi ? 'कोई बस नहीं मिली।' : 'No matching buses found.'}
                            </td>
                          </tr>
                        ) : (
                          filteredFleetRows.slice(0, 6).map((row) => {
                            const isSelected = selectedFleetItem?.bus.number === row.bus.number;
                            return (
                              <tr
                                key={row.bus.number}
                                className={`transition-colors ${
                                  isSelected
                                    ? 'bg-blue-50/70 dark:bg-slate-800/80'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                }`}
                              >
                                <td className="py-3 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white whitespace-nowrap">
                                  <div className="flex items-center gap-2">
                                    <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                                      <Bus className="w-3.5 h-3.5" />
                                    </span>
                                    <span>{row.bus.number}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                  {row.driverName}
                                </td>
                                <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {row.bus.route}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusTextClass(
                                      row.status
                                    )}`}
                                  >
                                    {row.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectBusForMap(row.bus.number)}
                                    className="px-3 py-1.5 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-[11px] font-semibold transition-colors"
                                  >
                                    {hi ? 'देखें' : 'View'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Live Bus Tracking Map Card */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#79aaff]" />
                      <h2 className="text-sm font-bold">
                        {hi ? 'लाइव बस ट्रैकिंग' : 'Live Bus Tracking'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('monitor-bus')}
                      className="text-xs font-semibold text-blue-200 hover:text-white whitespace-nowrap"
                    >
                      {hi ? 'पूरा मैप देखें →' : 'View Full Map →'}
                    </button>
                  </div>

                  <div className="relative h-[270px] flex-1">
                    <InteractiveMap compact />
                    {selectedFleetItem && (
                      <div className="absolute bottom-3 left-3 z-20 max-w-[230px] rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 p-2.5 shadow-md backdrop-blur-sm">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-[#1769df] text-white flex items-center justify-center shrink-0">
                            <Bus className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold font-mono-tabular text-[#092766] dark:text-white truncate">
                              {selectedFleetItem.bus.number}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              {hi ? 'चालक' : 'Driver'}: {selectedFleetItem.driverName}
                            </div>
                          </div>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {selectedFleetItem.status}
                          </span>
                          {selectedFleetItem.simBus && (
                            <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                              {selectedFleetItem.simBus.speedKmh} km/h
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 3: 4 Quick Action Cards + Today's Trip Summary */}
              <div className="grid xl:grid-cols-[1.35fr_1fr] gap-5 items-stretch">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setSection('register-bus')}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#1769df] transition-colors text-center flex flex-col items-center justify-between gap-2 group"
                  >
                    <span className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center">
                      <Bus className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-[#092766] dark:text-white">
                        {hi ? 'बस जोड़ें' : 'Register Bus'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {hi ? 'नई बस जोड़ें' : 'Add New Bus'}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1769df] self-end group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('add-route')}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#1769df] transition-colors text-center flex flex-col items-center justify-between gap-2 group"
                  >
                    <span className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <RouteIcon className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-[#092766] dark:text-white">
                        {hi ? 'मार्ग जोड़ें' : 'Add Bus Route'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {hi ? 'मार्ग विवरण सेट करें' : 'Set Route Details'}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1769df] self-end group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('manage-schedule')}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#1769df] transition-colors text-center flex flex-col items-center justify-between gap-2 group"
                  >
                    <span className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                      <Calendar className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-[#092766] dark:text-white">
                        {hi ? 'समय-सारणी' : 'Manage Schedule'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {hi ? 'समय निर्धारित करें' : 'Set Timings'}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1769df] self-end group-hover:translate-x-0.5 transition-transform" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('trip-details')}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#1769df] transition-colors text-center flex flex-col items-center justify-between gap-2 group"
                  >
                    <span className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <LayoutGrid className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-[#092766] dark:text-white">
                        {hi ? 'यात्रा विवरण' : 'View Trip Details'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {hi ? 'यात्रा इतिहास देखें' : 'Check Trip History'}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#1769df] self-end group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>

                {/* Today's Trip Summary */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#79aaff]" />
                    <h2 className="text-sm font-bold">
                      {hi ? 'आज की यात्रा का सारांश' : "Today's Trip Summary"}
                    </h2>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:gap-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800 flex-1 items-center py-4">
                    <div className="px-2 text-center space-y-1">
                      <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center mx-auto">
                        <Bus className="w-4 h-4" />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {hi ? 'कुल' : 'Total Trips'}
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {todaysTripsCount}
                      </div>
                    </div>

                    <div className="px-2 text-center space-y-1">
                      <div className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {hi ? 'पूर्ण' : 'Completed'}
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {completedTodayCount}
                      </div>
                    </div>

                    <div className="px-2 text-center space-y-1">
                      <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {hi ? 'जारी' : 'Ongoing'}
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {ongoingCount}
                      </div>
                    </div>

                    <div className="px-2 text-center space-y-1">
                      <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                        <XCircle className="w-4 h-4" />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {hi ? 'विलंबित' : 'Delayed'}
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {delayedCount}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 4: Recent Activity (left) + Notifications (right) */}
              <div className="grid xl:grid-cols-2 gap-5">
                {/* Recent Activity */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#79aaff]" />
                      <h2 className="text-sm font-bold">{hi ? 'हाल की गतिविधि' : 'Recent Activity'}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('trip-details')}
                      className="text-xs font-semibold text-blue-200 hover:text-white"
                    >
                      {hi ? 'सभी देखें →' : 'View All →'}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {opActivities.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        {hi ? 'अभी कोई गतिविधि दर्ज नहीं है।' : 'No recent fleet activity recorded yet.'}
                      </div>
                    ) : (
                      opActivities.slice(0, 5).map((act) => (
                        <div
                          key={act.id}
                          className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                act.type === 'trip' || act.type === 'register'
                                  ? 'bg-emerald-500'
                                  : act.type === 'arrival' || act.type === 'schedule'
                                    ? 'bg-[#1769df]'
                                    : 'bg-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="text-slate-700 dark:text-slate-200 truncate">
                              {hi && act.textHi ? act.textHi : act.text}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                            {act.timeLabel}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Notifications */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-bold">{hi ? 'सूचनाएँ' : 'Notifications'}</h2>
                      {unreadNotifCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular">
                          {unreadNotifCount}
                        </span>
                      )}
                    </div>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-blue-200 hover:text-white"
                      >
                        {hi ? 'सभी पढ़ा चिह्नित करें' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  <div className="p-4 space-y-2.5">
                    {opNotifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        {hi ? 'कोई नई सूचना नहीं है।' : 'All clear. No active alerts.'}
                      </div>
                    ) : (
                      opNotifications.map((notif: OperatorNotification) => (
                        <div
                          key={notif.id}
                          className={`p-3 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                            notif.severity === 'warning'
                              ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                              : 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900'
                          } ${notif.read ? 'opacity-65' : ''}`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {notif.severity === 'warning' ? (
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            ) : (
                              <Info className="w-4 h-4 text-[#1769df] dark:text-[#79aaff] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {hi && notif.titleHi ? notif.titleHi : notif.title}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                {hi && notif.subtitleHi ? notif.subtitleHi : notif.subtitle}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {notif.timeLabel}
                            </span>
                            <div className="flex items-center gap-2">
                              {notif.busNumber && (
                                <button
                                  type="button"
                                  onClick={() => handleSelectBusForMap(notif.busNumber!)}
                                  className="text-[11px] font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                                >
                                  {hi ? 'मैप देखें' : 'Locate'}
                                </button>
                              )}
                              {!notif.read && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkNotificationRead(notif.id)}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                >
                                  {hi ? 'पढ़ा' : 'Read'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. REGISTER BUS & DRIVERS ==================== */}
          {section === 'register-bus' && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Register Bus Form */}
                <form
                  onSubmit={handleRegisterBus}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <Bus className="w-5 h-5 text-[#1769df]" />
                    <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                      {hi ? 'नई बस पंजीकृत करें' : 'Register New Bus'}
                    </h2>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'बस नंबर' : 'Bus Number'}
                      </span>
                      <input
                        type="text"
                        required
                        value={busNumber}
                        onChange={(e) => setBusNumber(e.target.value)}
                        placeholder="e.g. JH01DX1024"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'बस प्रकार' : 'Bus Type / Model'}
                      </span>
                      <input
                        type="text"
                        value={busType}
                        onChange={(e) => setBusType(e.target.value)}
                        placeholder="AC Deluxe Coach"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'असाइन किया गया मार्ग' : 'Assigned Route'}
                      </span>
                      <input
                        type="text"
                        required
                        value={busRouteInput}
                        onChange={(e) => setBusRouteInput(e.target.value)}
                        placeholder="e.g. Ranchi → Dhanbad"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'सीट क्षमता' : 'Seat Capacity'}
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={busCapacity}
                        onChange={(e) => setBusCapacity(Number(e.target.value))}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'प्रारंभिक स्थिति' : 'Initial Status'}
                      </span>
                      <select
                        value={busStatusInput}
                        onChange={(e) => setBusStatusInput(e.target.value as 'On Trip' | 'Idle' | 'Delayed')}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="On Trip">On Trip</option>
                        <option value="Idle">Idle</option>
                        <option value="Delayed">Delayed</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'चालक का नाम' : 'Driver Name'}
                      </span>
                      <input
                        type="text"
                        value={busDriverName}
                        onChange={(e) => setBusDriverName(e.target.value)}
                        placeholder="e.g. Rohit Kumar"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hi ? 'चालक फ़ोन' : 'Driver Phone'}
                      </span>
                      <input
                        type="tel"
                        value={busDriverPhone}
                        onChange={(e) => setBusDriverPhone(e.target.value)}
                        placeholder="e.g. 9876511221"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular text-slate-900 dark:text-white"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{hi ? 'बस पंजीकृत करें' : 'Register Bus'}</span>
                  </button>
                </form>


{/* Add Driver Form */}
<form
  onSubmit={handleAddDriver}
  className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
>
  <div className="flex items-center gap-2">
    <UserPlus className="w-5 h-5 text-emerald-600" />
    <h2 className="text-lg font-bold text-[#092766] dark:text-white">
      {hi ? 'स्वीकृत चालक असाइन करें' : 'Assign Approved Driver'}
    </h2>
  </div>

  <div className="grid sm:grid-cols-2 gap-3">
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {hi ? 'स्वीकृत चालक चुनें' : 'Select Approved Driver'}
      </span>

      <select
        value={selectedDriverUid}
        onChange={(e) => setSelectedDriverUid(e.target.value)}
        required
        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
      >
        <option value="">
          {hi ? '-- चालक चुनें --' : '-- Select approved driver --'}
        </option>

        {approvedDrivers
          .filter((driver) => !driver.assignedBusId)
          .map((driver) => (
            <option key={driver.uid} value={driver.uid}>
              {driver.name} ({driver.phone || driver.email})
            </option>
          ))}
      </select>
    </label>

    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {hi ? 'बस असाइन करें' : 'Assign Bus'}
      </span>

      <select
        value={driverBusAssign}
        onChange={(e) => setDriverBusAssign(e.target.value)}
        required
        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
      >
        <option value="">
          {hi ? '-- बस चुनें --' : '-- Select bus --'}
        </option>

        {operatorData.buses.map((b) => (
          <option key={b.number} value={b.number}>
            {b.number} ({b.route})
          </option>
        ))}
      </select>
    </label>
  </div>

  <button
    type="submit"
    disabled={apiLoading || approvedDrivers.filter((d) => !d.assignedBusId).length === 0 || operatorData.buses.length === 0}
    className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
  >
    <UserPlus className="w-4 h-4" />
    <span>
      {apiLoading
        ? (hi ? 'लोड हो रहा है...' : 'Loading...')
        : (hi ? 'चालक असाइन करें' : 'Assign Driver')}
    </span>
  </button>

  {/* Approved Driver List */}
  {approvedDrivers.length > 0 && (
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 max-h-48 overflow-y-auto">
      <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
        {hi ? 'कंपनी के स्वीकृत चालक' : 'Company Approved Drivers'}
      </h3>

      {approvedDrivers.map((driver) => (
        <div
          key={driver.uid}
          className="flex items-center justify-between gap-2 text-xs py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/60"
        >
          <div className="min-w-0">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {driver.name}
            </p>
            <p className="text-slate-500 truncate">
              {driver.phone || driver.email}
            </p>
            <p className="text-slate-500">
              {driver.assignedBusId
                ? `Assigned: ${driver.assignedBusId}`
                : 'Unassigned'}
            </p>
          </div>

          {driver.assignedBusId && (
            <button
              type="button"
              onClick={() => handleUnassignDriver(driver.assignedBusId!)}
              className="shrink-0 text-rose-600 hover:text-rose-700 font-semibold"
            >
              {hi ? 'हटाएं' : 'Unassign'}
            </button>
          )}
        </div>
      ))}
    </div>
  )}
</form>
</div>

              {/* Complete Registered Fleet Table */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3.5 bg-[#0f2544] text-white flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold">
                    {hi ? 'पंजीकृत बसें' : 'Registered Fleet'} ({operatorData.buses.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    {(['All', 'On Trip', 'Idle', 'Delayed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFleetStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          fleetStatusFilter === st
                            ? 'bg-[#1769df] text-white'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4">Bus No.</th>
                        <th className="py-3 px-3">Model / Seats</th>
                        <th className="py-3 px-3">Driver</th>
                        <th className="py-3 px-3">Route</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredFleetRows.map((row) => (
                        <tr key={row.bus.number} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white">
                            {row.bus.number}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                            {row.bus.busType || 'Coach'} · {row.bus.capacity} seats
                          </td>
                          <td className="py-3 px-3 font-medium">{row.driverName}</td>
                          <td className="py-3 px-3">{row.bus.route}</td>
                          <td className="py-3 px-3">
                            <select
                              value={row.status}
                              onChange={(e) =>
                                handleToggleBusStatus(
                                  row.bus.number,
                                  e.target.value as 'On Trip' | 'Idle' | 'Delayed'
                                )
                              }
                              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${statusTextClass(
                                row.status
                              )}`}
                            >
                              <option value="On Trip">On Trip</option>
                              <option value="Idle">Idle</option>
                              <option value="Delayed">Delayed</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectBusForMap(row.bus.number);
                                setSection('monitor-bus');
                              }}
                              className="text-[#1769df] dark:text-[#79aaff] font-semibold hover:underline"
                            >
                              Track
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBus(row.bus.number)}
                              className="text-rose-600 dark:text-rose-400 hover:underline"
                              aria-label={`Remove ${row.bus.number}`}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. ADD BUS ROUTE ==================== */}
          {section === 'add-route' && (
            <div className="grid lg:grid-cols-[0.95fr_1.35fr] gap-6 items-start">
              <form
                onSubmit={handleAddRoute}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Navigation className="w-5 h-5 text-[#1769df]" />
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'नया बस मार्ग जोड़ें' : 'Add Bus Route'}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {hi ? 'मार्ग कोड' : 'Route Code'}
                    </span>
                    <input
                      type="text"
                      value={routeCode}
                      onChange={(e) => setRouteCode(e.target.value)}
                      placeholder="OP-106"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {hi ? 'रंग' : 'Corridor Color'}
                    </span>
                    <input
                      type="color"
                      value={routeColor}
                      onChange={(e) => setRouteColor(e.target.value)}
                      className="w-full h-10 px-1.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'मार्ग का नाम' : 'Route Name'}
                  </span>
                  <input
                    type="text"
                    value={routeName}
                    onChange={(e) => setRouteName(e.target.value)}
                    placeholder="e.g. Ranchi → Deoghar Express"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {hi ? 'प्रारंभिक स्टॉप' : 'Origin City / Stop'}
                    </span>
                    <input
                      type="text"
                      required
                      value={routeOrigin}
                      onChange={(e) => setRouteOrigin(e.target.value)}
                      placeholder="Ranchi"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {hi ? 'गंतव्य स्टॉप' : 'Destination City / Stop'}
                    </span>
                    <input
                      type="text"
                      required
                      value={routeDest}
                      onChange={(e) => setRouteDest(e.target.value)}
                      placeholder="Deoghar"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </label>
                </div>
                  <label className="block space-y-1">
  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
    Ordered Route Stops
  </span>

  <textarea
    required
    rows={3}
    value={routeStopsText}
    onChange={(e) => setRouteStopsText(e.target.value)}
    placeholder="Enter actual stops separated by commas, in travel order"
    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
  />

  <span className="text-[11px] text-slate-500">
    First stop must match Origin; last stop must match Destination.
  </span>
</label>
                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Stops</span>
                    <input
                      type="number"
                      min={2}
                      max={40}
                      value={routeStopsCount}
                      onChange={(e) => setRouteStopsCount(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Dist (km)</span>
                    <input
                      type="number"
                      min={5}
                      value={routeDistanceKm}
                      onChange={(e) => setRouteDistanceKm(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Fare (₹)</span>
                    <input
                      type="number"
                      min={10}
                      value={routeFare}
                      onChange={(e) => setRouteFare(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold transition-colors"
                >
                  {hi ? 'मार्ग सहेजें' : 'Save Bus Route'}
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center justify-between">
                  <h3 className="text-sm font-bold">
                    {hi ? 'ऑपरेटर बस मार्ग' : 'Operator Routes'} ({opRoutes.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSection('monitor-bus')}
                    className="text-xs font-semibold text-blue-200 hover:text-white"
                  >
                    {hi ? 'मैप पर देखें →' : 'View on Map →'}
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {opRoutes.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      {hi ? 'अभी कोई कस्टम मार्ग नहीं जोड़ा गया है।' : 'No routes defined yet. Add your first route.'}
                    </div>
                  ) : (
                    opRoutes.map((rt) => (
                      <div
                        key={rt.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="w-3 h-8 rounded-full shrink-0"
                            style={{ backgroundColor: rt.color }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-bold text-[#092766] dark:text-white">
                              <span className="font-mono-tabular text-[#1769df] dark:text-[#79aaff] mr-2">
                                {rt.code}
                              </span>
                              {rt.origin} → {rt.destination}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular mt-0.5">
                              {rt.stopsCount} stops · {rt.distanceKm} km · ₹{rt.fare}
                            </div>
                          </div>
                        </div>
                        
<div className="flex items-center gap-3">
  <button
    type="button"
    onClick={async () => {
      try {
        await operatorApi(
          `/api/operator/routes/${encodeURIComponent(rt.id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ isActive: !rt.isActive }),
          }
        );

        await loadOperatorResources();
        showToast(
          `Route ${rt.code} ${rt.isActive ? 'paused' : 'activated'}.`
        );
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : 'Unable to update route status.',
          'error'
        );
      }
    }}
    disabled={apiLoading}
    className={`px-2.5 py-1 rounded-lg border font-semibold ${
      rt.isActive
        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
    }`}
  >
    {rt.isActive ? 'Active' : 'Paused'}
  </button>

  <button
    type="button"
    onClick={async () => {
      if (
        !window.confirm(
          `Delete route ${rt.code} (${rt.origin} → ${rt.destination})?`
        )
      ) {
        return;
      }

      try {
        await operatorApi(
          `/api/operator/routes/${encodeURIComponent(rt.id)}`,
          { method: 'DELETE' }
        );

        await loadOperatorResources();
        showToast(`Route ${rt.code} deleted successfully.`);
      } catch (error) {
        showToast(
          error instanceof Error
            ? error.message
            : 'Unable to delete route.',
          'error'
        );
      }
    }}
    disabled={apiLoading}
    className="text-rose-600 dark:text-rose-400 disabled:opacity-50"
    aria-label={`Delete route ${rt.code}`}
  >
    <Trash2 className="w-4 h-4" />
  </button>
</div>

                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. MANAGE SCHEDULE ==================== */}
          {section === 'manage-schedule' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddSchedule}
                className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                      {hi ? 'मार्ग समय-सारणी प्रकाशित करें' : 'Create & Publish Schedule'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {hi
                        ? 'सक्रिय समय-सारणी तुरंत लाइव यात्री मैप पर दिखाई देती है।'
                        : 'Active schedules appear live on the passenger and operator tracking map.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('monitor-bus')}
                    className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                  >
                    {hi ? 'लाइव मैप देखें →' : 'View on Live Map →'}
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Select Bus</span>
                    <select
                      required
                      value={schedBus}
                      onChange={(e) => setSchedBus(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <option value="">-- Choose Bus --</option>
                      {operatorData.buses.map((b) => (
                        <option key={b.number} value={b.number}>
                          {b.number}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">From Stop</span>
                    <input
                      type="text"
                      required
                      value={schedFrom}
                      onChange={(e) => setSchedFrom(e.target.value)}
                      placeholder="Ranchi"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">To Stop</span>
                    <input
                      type="text"
                      required
                      value={schedTo}
                      onChange={(e) => setSchedTo(e.target.value)}
                      placeholder="Dhanbad"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Departure</span>
                    <input
                      type="time"
                      required
                      value={schedDeparture}
                      onChange={(e) => setSchedDeparture(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Arrival</span>
                    <input
                      type="time"
                      required
                      value={schedArrival}
                      onChange={(e) => setSchedArrival(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                    />
                  </label>
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    {hi ? 'प्रकाशित करें' : 'Publish'}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3.5 bg-[#0f2544] text-white flex items-center justify-between">
                  <h3 className="text-sm font-bold">
                    {hi ? 'प्रकाशन समय-सारणी' : 'Active & Scheduled Timetables'} ({operatorData.schedules.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {operatorData.schedules.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No schedules published yet.
                    </div>
                  ) : (
                    operatorData.schedules.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div>
                          <span className="font-mono-tabular font-bold text-[#092766] dark:text-white mr-2">
                            {s.busNumber}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {s.from} → {s.to}
                          </span>
                          <span className="mx-2 text-slate-400">·</span>
                          <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                            Dep {s.departure} · Arr {s.reachTime || s.destinationArrival || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => jumpToBusOnMap(s.busNumber)}
                            className="font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                          >
                            Track on map
                          </button>
                          <button
                            type="button"
                           onClick={async () => {
  try {
    await operatorApi(
      `/api/operator/schedules/${encodeURIComponent(s.id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !s.isActive }),
      }
    );

    await loadOperatorResources();
    showToast(`Schedule for ${s.busNumber} updated.`);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to update schedule.',
      'error'
    );
  }
}}
                            className={`px-2.5 py-1 rounded-lg border font-semibold ${
                              s.isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {s.isActive ? 'Published' : 'Paused'}
                          </button>
                          <button
                            type="button"
                           onClick={async () => {
  if (!window.confirm(`Delete schedule for ${s.busNumber}?`)) return;

  try {
    await operatorApi(
      `/api/operator/schedules/${encodeURIComponent(s.id)}`,
      { method: 'DELETE' }
    );

    await loadOperatorResources();
    showToast(`Schedule for ${s.busNumber} deleted.`);
  } catch (error) {
    showToast(
      error instanceof Error ? error.message : 'Unable to delete schedule.',
      'error'
    );
  }
}}
                            className="text-rose-600 dark:text-rose-400"
                            aria-label="Remove schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. ACTIVE BUSES ==================== */}
          {section === 'active-buses' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'सक्रिय बसें व रीयल-टाइम स्थिति' : 'Active Buses & Live Telemetry'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'सक्रिय रूप से चल रही सभी ऑपरेटर बसें।'
                      : 'All operator buses currently active on routes.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('monitor-bus')}
                  className="px-4 py-2 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold"
                >
                  {hi ? 'लाइव मैप खोलें' : 'Open Monitor Map'}
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {fleetRows
                  .filter((r) => r.bus.isActive)
                  .map((row) => (
                    <div
                      key={row.bus.number}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular font-bold text-base text-[#092766] dark:text-white">
                          {row.bus.number}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusTextClass(
                            row.status
                          )}`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        <div>
                          <span className="text-slate-400">Route:</span> {row.bus.route}
                        </div>
                        <div>
                          <span className="text-slate-400">Driver:</span> {row.driverName}
                        </div>
                        {row.simBus && (
                          <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            Speed: {row.simBus.speedKmh} km/h · ETA next stop: {row.simBus.etaToNextStopMin}m
                          </div>
                        )}
                      </div>
                      <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectBusForMap(row.bus.number);
                            setSection('monitor-bus');
                          }}
                          className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                        >
                          Monitor Live →
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBusStatus(row.bus.number, 'Idle')}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          Set Idle
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ==================== 6. MONITOR BUS (FULL LIVE MAP) ==================== */}
          {section === 'monitor-bus' && (
            <div className="grid lg:grid-cols-[280px_1fr] gap-5 items-stretch">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                <div className="px-4 py-3.5 bg-[#0f2544] text-white flex items-center justify-between">
                  <span className="text-xs font-bold">{hi ? 'बस चुनें' : 'Select Bus to Track'}</span>
                  <button
                    type="button"
                    onClick={() => setActivePage('map')}
                    className="text-[11px] font-semibold text-blue-200 hover:text-white"
                  >
                    Fullscreen →
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto max-h-[500px]">
                  {fleetRows.map((row) => {
                    const active = selectedFleetItem?.bus.number === row.bus.number;
                    return (
                      <button
                        key={row.bus.number}
                        type="button"
                        onClick={() => handleSelectBusForMap(row.bus.number)}
                        className={`w-full p-3.5 text-left transition-colors ${
                          active
                            ? 'bg-blue-50 dark:bg-slate-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular font-bold text-xs text-[#092766] dark:text-white">
                            {row.bus.number}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${statusTextClass(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 truncate">
                          {row.bus.route}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Driver: {row.driverName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-h-[360px] sm:min-h-[460px] lg:min-h-[520px] flex flex-col">
                <InteractiveMap />
              </div>
            </div>
          )}

          {/* ==================== 7. VIEW TRIP DETAILS ==================== */}
          {section === 'trip-details' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 bg-[#0f2544] text-white flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold">
                  {hi ? 'सभी यात्राओं का विवरण' : 'Trip Details & History'} ({filteredTrips.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={tripSearch}
                    onChange={(e) => setTripSearch(e.target.value)}
                    placeholder={hi ? 'खोजें…' : 'Search bus/route…'}
                    className="h-8 px-3 rounded-lg bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-300 focus:outline-none"
                  />
                  {(['All', 'Ongoing', 'Completed', 'Scheduled', 'Delayed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTripFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                        tripFilter === f ? 'bg-[#1769df] text-white' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Bus No.</th>
                      <th className="py-3 px-3">Route</th>
                      <th className="py-3 px-3">Driver</th>
                      <th className="py-3 px-3">Departure</th>
                      <th className="py-3 px-3">Arrival</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTrips.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No matching trips found.
                        </td>
                      </tr>
                    ) : (
                      filteredTrips.map((tr) => (
                        <tr key={tr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white">
                            {tr.busNumber}
                          </td>
                          <td className="py-3 px-3">{tr.routeLabel}</td>
                          <td className="py-3 px-3">{tr.driverName}</td>
                          <td className="py-3 px-3 font-mono-tabular">{tr.departure}</td>
                          <td className="py-3 px-3 font-mono-tabular">{tr.arrival}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusTextClass(
                                tr.status
                              )}`}
                            >
                              {tr.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 8. REPORTS ==================== */}
          {section === 'reports' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                    {hi ? 'फ्लीट प्रदर्शन रिपोर्ट' : 'Fleet Operations Report'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'पंजीकृत बसों, मार्गों और समय-सारणी से लाइव गणना।'
                      : 'Live summary calculated from your registered fleet, routes, and schedules.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2.5 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>{hi ? 'CSV डाउनलोड करें' : 'Export CSV Report'}</span>
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Fleet Seat Capacity</div>
                  <div className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white mt-1">
                    {operatorData.buses.reduce((sum, b) => sum + (b.capacity || 0), 0)}
                  </div>
                </div>
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Fleet Utilization</div>
                  <div className="text-2xl font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400 mt-1">
                    {totalBusesCount > 0 ? Math.round((activeBusesCount / totalBusesCount) * 100) : 0}%
                  </div>
                </div>
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Registered Drivers</div>
                  <div className="text-2xl font-bold font-mono-tabular text-[#1769df] dark:text-[#79aaff] mt-1">
                    {operatorData.drivers.length}
                  </div>
                </div>
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Published Schedules</div>
                  <div className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white mt-1">
                    {operatorData.schedules.filter((s) => s.isActive).length}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 9. SETTINGS ==================== */}
          {section === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5"
            >
              <div>
                <h2 className="text-lg font-bold text-[#092766] dark:text-white">
                  {hi ? 'ऑपरेटर व बेड़ा सेटिंग्स' : 'Operator & Dispatch Settings'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {hi
                    ? 'कंपनी विवरण, प्रेषण संपर्क और अलर्ट सीमा कॉन्फ़िगर करें।'
                    : 'Configure your company profile, dispatch contact, and delay alert thresholds.'}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'कंपनी / ऑपरेटर नाम' : 'Company / Operator Name'}
                  </span>
                  <input
                    type="text"
                    required
                    value={companyInput}
                    onChange={(e) => setCompanyInput(e.target.value)}
                    placeholder="Enter your registered company name"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'डिस्पैच हेल्पलाइन' : 'Dispatch Helpline'}
                  </span>
                  <input
                    type="tel"
                    value={dispatchPhone}
                    onChange={(e) => setDispatchPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'विलंब अलर्ट (मिनट)' : 'Delay Alert Threshold (min)'}
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={delayThreshold}
                    onChange={(e) => setDelayThreshold(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'निष्क्रिय अलर्ट (मिनट)' : 'Idle / Offline Alert (min)'}
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={offlineThreshold}
                    onChange={(e) => setOfflineThreshold(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-tabular"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={autoSyncMap}
                  onChange={(e) => setAutoSyncMap(e.target.checked)}
                  className="rounded border-slate-300 text-[#1769df]"
                />
                <span>
                  {hi
                    ? 'प्रकाशित समय-सारणी को स्वचालित रूप से लाइव मैप से सिंक करें'
                    : 'Automatically publish active schedules onto the Live Passenger Map'}
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-bold transition-colors"
                >
                  {hi ? 'सेटिंग्स सहेजें' : 'Save Settings'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
