import React, { useEffect, useMemo, useState } from 'react';
import { auth } from '../firebase';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  Bus,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Crown,
  Download,
  FileText,
  History,
  Home,
  Info,
  LogOut,
  MapPin,
  Menu,
  MessageSquareWarning,
  Navigation,
  Phone,
  Plus,
  Route as RouteIcon,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Account, OperatorData } from '../types/transit';
import { InteractiveMap } from './InteractiveMap';

type AdminSection =
  | 'dashboard'
  | 'passengers'
  | 'bus-owners'
  | 'registered-buses'
  | 'manage-routes'
  | 'active-trips'
  | 'drivers'
  | 'conductors'
  | 'complaints'
  | 'analytics'
  | 'notifications'
  | 'schedules'
  | 'trip-history'
  | 'settings'
  | 'activity-logs';

type AnalyticsRange = '7d' | '30d' | 'quarter';
// API configuration
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000'
).replace(/\/+$/, '');
// Firebase pending application type
interface FirebasePendingUser {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: 'Driver' | 'Operator';
  companyName: string;
  createdAt: string | null;
}

interface AdminPassenger {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  tripsCount: number;
  joinedDate: string;
  status: 'Active' | 'Suspended';
}

interface AdminBusOwner {
  id: string;
  companyName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  fleetSize: number;
  status: 'Approved' | 'Pending' | 'Suspended';
  joinedDate: string;
}

interface AdminFleetBus {
  number: string;
  driverName: string;
  driverPhone: string;
  route: string;
  ownerCompany: string;
  capacity: number;
  busType: string;
  status: 'On Trip' | 'Idle' | 'Delayed' | 'Maintenance';
}

interface AdminRoute {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  distanceKm: number;
  stopsCount: number;
  fare: number;
  isActive: boolean;
}

interface AdminDriver {
  id: string;
  name: string;
  phone: string;
  license: string;
  assignedBus: string;
  experienceYrs: number;
  status: 'On Duty' | 'Off Duty' | 'Verified';
}

interface AdminConductor {
  id: string;
  name: string;
  phone: string;
  assignedBus: string;
  shift: 'Morning' | 'Evening';
  handoverReady: boolean;
}

interface AdminComplaint {
  id: string;
  passengerName: string;
  busNumber: string;
  category: 'Delay' | 'Location' | 'Staff Behavior' | 'Safety';
  subject: string;
  description: string;
  createdAt: string;
  status: 'Open' | 'In Review' | 'Resolved';
  adminReply?: string;
}

interface AdminNotification {
  id: string;
  title: string;
  titleHi: string;
  timeLabel: string;
  severity: 'warning' | 'info' | 'success';
  read: boolean;
}

interface AdminSchedule {
  id: string;
  busNumber: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  frequencyMin: number;
  isActive: boolean;
}

interface AdminTripRecord {
  id: string;
  busNumber: string;
  route: string;
  driverName: string;
  date: string;
  durationLabel: string;
  passengers: number;
  status: 'Completed' | 'Ongoing' | 'Delayed';
}

interface AdminActivityLog {
  id: string;
  text: string;
  textHi: string;
  timeLabel: string;
  timestamp: number;
  tone: 'amber' | 'blue' | 'red' | 'green';
}

interface AdminSettingsState {
  platformName: string;
  supportPhone: string;
  delayAlertMin: number;
  autoApproveOperators: boolean;
  maintenanceMode: boolean;
}

interface AdminStoreData {
  passengers: AdminPassenger[];
  busOwners: AdminBusOwner[];
  buses: AdminFleetBus[];
  routes: AdminRoute[];
  drivers: AdminDriver[];
  conductors: AdminConductor[];
  complaints: AdminComplaint[];
  notifications: AdminNotification[];
  schedules: AdminSchedule[];
  tripHistory: AdminTripRecord[];
  activities: AdminActivityLog[];
  settings: AdminSettingsState;
}

const SIDEBAR_BUS_IMAGE = '/src/assets/images/operator_sidebar_bus_1795852162387.jpg';

function formatHeaderDateTime(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const day = date.toLocaleDateString('en-US', { day: '2-digit' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return `${weekday}, ${day} ${month} ${year} · ${time}`;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function createStarterAdminData(): AdminStoreData {
  const now = Date.now();
  return {
    passengers: [
      {
        id: 'pas-1',
        name: 'Ananya Verma',
        email: 'ananya.verma@mail.in',
        phone: '+91 98351 22410',
        city: 'Ranchi',
        tripsCount: 38,
        joinedDate: '12 Jan 2025',
        status: 'Active',
      },
      {
        id: 'pas-2',
        name: 'Prashant Tirkey',
        email: 'prashant.t@mail.in',
        phone: '+91 94311 55209',
        city: 'Dhanbad',
        tripsCount: 24,
        joinedDate: '03 Feb 2025',
        status: 'Active',
      },
      {
        id: 'pas-3',
        name: 'Meera Kumari',
        email: 'meera.kumari@mail.in',
        phone: '+91 91234 78901',
        city: 'Bokaro',
        tripsCount: 19,
        joinedDate: '19 Feb 2025',
        status: 'Active',
      },
      {
        id: 'pas-4',
        name: 'Deepak Mahato',
        email: 'deepak.m@mail.in',
        phone: '+91 99051 64321',
        city: 'Jamshedpur',
        tripsCount: 42,
        joinedDate: '28 Dec 2024',
        status: 'Active',
      },
      {
        id: 'pas-5',
        name: 'Neha Singh',
        email: 'neha.singh@mail.in',
        phone: '+91 97081 31245',
        city: 'Hazaribagh',
        tripsCount: 7,
        joinedDate: '10 Apr 2025',
        status: 'Suspended',
      },
    ],
    busOwners: [
      {
        id: 'own-1',
        companyName: 'Jharkhand Express Fleet',
        ownerName: 'Rameshwar Prasad',
        email: 'operator@whereismybus.in',
        phone: '+91 98350 40112',
        city: 'Ranchi',
        fleetSize: 12,
        status: 'Approved',
        joinedDate: '15 Nov 2024',
      },
      {
        id: 'own-2',
        companyName: 'Star Travels',
        ownerName: 'Vikramjit Sinha',
        email: 'dispatch@startravels.in',
        phone: '+91 94312 67890',
        city: 'Dhanbad',
        fleetSize: 9,
        status: 'Approved',
        joinedDate: '05 Jan 2025',
      },
      {
        id: 'own-3',
        companyName: 'Fast Travels',
        ownerName: 'Arvind Tiwari',
        email: 'ops@fasttravels.in',
        phone: '+91 91990 11234',
        city: 'Bokaro',
        fleetSize: 6,
        status: 'Pending',
        joinedDate: '27 Apr 2025',
      },
      {
        id: 'own-4',
        companyName: 'Chotanagpur Coach Lines',
        ownerName: 'Sandeep Oraon',
        email: 'contact@cclcoach.in',
        phone: '+91 98355 90123',
        city: 'Jamshedpur',
        fleetSize: 8,
        status: 'Approved',
        joinedDate: '18 Feb 2025',
      },
    ],
    buses: [
      {
        number: 'JH-01-PA-7421',
        driverName: 'Rohit Kumar',
        driverPhone: '+91 98765 11221',
        route: 'Ranchi → Dhanbad',
        ownerCompany: 'Jharkhand Express Fleet',
        capacity: 45,
        busType: 'AC Sleeper Coach',
        status: 'On Trip',
      },
      {
        number: 'JH-05-BS-1187',
        driverName: 'Amit Singh',
        driverPhone: '+91 98765 11222',
        route: 'Ranchi → Patna',
        ownerCompany: 'Star Travels',
        capacity: 50,
        busType: 'Volvo B9R Express',
        status: 'On Trip',
      },
      {
        number: 'BR-01-CT-6699',
        driverName: 'Suresh Yadav',
        driverPhone: '+91 98765 11223',
        route: 'Ranchi → Hazaribagh',
        ownerCompany: 'Chotanagpur Coach Lines',
        capacity: 40,
        busType: 'Non-AC Deluxe',
        status: 'Idle',
      },
      {
        number: 'JH-01-XY-3021',
        driverName: 'Manoj Kumar',
        driverPhone: '+91 98765 11224',
        route: 'Ranchi → Bokaro',
        ownerCompany: 'Jharkhand Express Fleet',
        capacity: 42,
        busType: 'AC Semi-Sleeper',
        status: 'On Trip',
      },
      {
        number: 'BR-05-RT-7765',
        driverName: 'Vikash Sharma',
        driverPhone: '+91 98765 11225',
        route: 'Ranchi → Giridih',
        ownerCompany: 'Fast Travels',
        capacity: 38,
        busType: 'Intercity Express',
        status: 'Idle',
      },
    ],
    routes: [
      {
        id: 'adm-rt-1',
        code: 'JH-101',
        name: 'Ranchi → Dhanbad Express',
        origin: 'Ranchi',
        destination: 'Dhanbad',
        distanceKm: 152,
        stopsCount: 6,
        fare: 240,
        isActive: true,
      },
      {
        id: 'adm-rt-2',
        code: 'JH-102',
        name: 'Ranchi → Patna Intercity',
        origin: 'Ranchi',
        destination: 'Patna',
        distanceKm: 325,
        stopsCount: 9,
        fare: 480,
        isActive: true,
      },
      {
        id: 'adm-rt-3',
        code: 'JH-103',
        name: 'Ranchi → Hazaribagh Highway',
        origin: 'Ranchi',
        destination: 'Hazaribagh',
        distanceKm: 93,
        stopsCount: 4,
        fare: 150,
        isActive: true,
      },
      {
        id: 'adm-rt-4',
        code: 'JH-104',
        name: 'Ranchi → Bokaro Steel Link',
        origin: 'Ranchi',
        destination: 'Bokaro',
        distanceKm: 112,
        stopsCount: 5,
        fare: 180,
        isActive: true,
      },
      {
        id: 'adm-rt-5',
        code: 'JH-105',
        name: 'Ranchi → Giridih Corridor',
        origin: 'Ranchi',
        destination: 'Giridih',
        distanceKm: 185,
        stopsCount: 7,
        fare: 290,
        isActive: true,
      },
    ],
    drivers: [
      {
        id: 'drv-1',
        name: 'Rohit Kumar',
        phone: '+91 98765 11221',
        license: 'JH01-2019-4410',
        assignedBus: 'JH-01-PA-7421',
        experienceYrs: 8,
        status: 'On Duty',
      },
      {
        id: 'drv-2',
        name: 'Amit Singh',
        phone: '+91 98765 11222',
        license: 'JH05-2018-8821',
        assignedBus: 'JH-05-BS-1187',
        experienceYrs: 10,
        status: 'On Duty',
      },
      {
        id: 'drv-3',
        name: 'Suresh Yadav',
        phone: '+91 98765 11223',
        license: 'JH01-2020-1190',
        assignedBus: 'BR-01-CT-6699',
        experienceYrs: 6,
        status: 'Verified',
      },
      {
        id: 'drv-4',
        name: 'Manoj Kumar',
        phone: '+91 98765 11224',
        license: 'JH01-2017-5532',
        assignedBus: 'JH-01-XY-3021',
        experienceYrs: 11,
        status: 'On Duty',
      },
      {
        id: 'drv-5',
        name: 'Vikash Sharma',
        phone: '+91 98765 11225',
        license: 'JH05-2021-3349',
        assignedBus: 'BR-05-RT-7765',
        experienceYrs: 5,
        status: 'Off Duty',
      },
    ],
    conductors: [
      {
        id: 'con-1',
        name: 'Ramesh Mahto',
        phone: '+91 98350 11442',
        assignedBus: 'JH-01-PA-7421',
        shift: 'Morning',
        handoverReady: true,
      },
      {
        id: 'con-2',
        name: 'Sunil Paswan',
        phone: '+91 94315 22310',
        assignedBus: 'JH-05-BS-1187',
        shift: 'Morning',
        handoverReady: true,
      },
      {
        id: 'con-3',
        name: 'Kailash Oraon',
        phone: '+91 99341 88760',
        assignedBus: 'JH-01-XY-3021',
        shift: 'Evening',
        handoverReady: true,
      },
      {
        id: 'con-4',
        name: 'Birendra Saw',
        phone: '+91 97092 45120',
        assignedBus: 'BR-01-CT-6699',
        shift: 'Evening',
        handoverReady: false,
      },
    ],
    complaints: [
      {
        id: 'cmp-1',
        passengerName: 'Ananya Verma',
        busNumber: 'JH-01-XY-3021',
        category: 'Delay',
        subject: 'Bus running 15 mins behind schedule at Ramgarh',
        description: 'ETA jumped by 15 minutes near Ramgarh bypass without alert.',
        createdAt: '09:40 AM',
        status: 'Open',
      },
      {
        id: 'cmp-2',
        passengerName: 'Prashant Tirkey',
        busNumber: 'BR-01-CT-6699',
        category: 'Location',
        subject: 'GPS ping paused at Hazaribagh stand',
        description: 'Live location marker stayed idle for 25 minutes before departure.',
        createdAt: '09:15 AM',
        status: 'Open',
      },
      {
        id: 'cmp-3',
        passengerName: 'Meera Kumari',
        busNumber: 'JH-05-BS-1187',
        category: 'Staff Behavior',
        subject: 'Luggage tag verification requested at Patna counter',
        description: 'Requesting clearer luggage receipt numbering for intercity coaches.',
        createdAt: 'Yesterday',
        status: 'In Review',
      },
    ],
    notifications: [
      {
        id: 'not-1',
        title: 'Bus JH-01-XY-3021 running 15 mins late.',
        titleHi: 'बस JH-01-XY-3021 15 मिनट देरी से चल रही है।',
        timeLabel: '10:10 AM',
        severity: 'warning',
        read: false,
      },
      {
        id: 'not-2',
        title: 'Bus BR-01-CT-6699 location not updated.',
        titleHi: 'बस BR-01-CT-6699 की लोकेशन अपडेट नहीं हुई है।',
        timeLabel: '09:45 AM',
        severity: 'info',
        read: false,
      },
      {
        id: 'not-3',
        title: 'New operator registration: Fast Travels',
        titleHi: 'नया ऑपरेटर पंजीकरण: Fast Travels',
        timeLabel: '09:20 AM',
        severity: 'success',
        read: false,
      },
    ],
    schedules: [
      {
        id: 'sch-1',
        busNumber: 'JH-01-PA-7421',
        from: 'Ranchi',
        to: 'Dhanbad',
        departure: '06:30',
        arrival: '10:15',
        frequencyMin: 60,
        isActive: true,
      },
      {
        id: 'sch-2',
        busNumber: 'JH-05-BS-1187',
        from: 'Ranchi',
        to: 'Patna',
        departure: '07:00',
        arrival: '14:30',
        frequencyMin: 120,
        isActive: true,
      },
      {
        id: 'sch-3',
        busNumber: 'BR-01-CT-6699',
        from: 'Ranchi',
        to: 'Hazaribagh',
        departure: '08:15',
        arrival: '10:45',
        frequencyMin: 45,
        isActive: true,
      },
      {
        id: 'sch-4',
        busNumber: 'JH-01-XY-3021',
        from: 'Ranchi',
        to: 'Bokaro',
        departure: '09:00',
        arrival: '11:30',
        frequencyMin: 60,
        isActive: true,
      },
    ],
    tripHistory: [
      {
        id: 'trp-1',
        busNumber: 'JH-01-PA-7421',
        route: 'Ranchi → Dhanbad',
        driverName: 'Rohit Kumar',
        date: '28 Apr 2025',
        durationLabel: 'Ongoing (2h 15m)',
        passengers: 41,
        status: 'Ongoing',
      },
      {
        id: 'trp-2',
        busNumber: 'JH-05-BS-1187',
        route: 'Ranchi → Patna',
        driverName: 'Amit Singh',
        date: '28 Apr 2025',
        durationLabel: 'Ongoing (3h 20m)',
        passengers: 46,
        status: 'Ongoing',
      },
      {
        id: 'trp-3',
        busNumber: 'JH-01-XY-3021',
        route: 'Ranchi → Bokaro',
        driverName: 'Manoj Kumar',
        date: '28 Apr 2025',
        durationLabel: '2h 45m (+15m)',
        passengers: 39,
        status: 'Delayed',
      },
      {
        id: 'trp-4',
        busNumber: 'BR-01-CT-6699',
        route: 'Ranchi → Hazaribagh',
        driverName: 'Suresh Yadav',
        date: '27 Apr 2025',
        durationLabel: '2h 20m',
        passengers: 37,
        status: 'Completed',
      },
      {
        id: 'trp-5',
        busNumber: 'BR-05-RT-7765',
        route: 'Ranchi → Giridih',
        driverName: 'Vikash Sharma',
        date: '27 Apr 2025',
        durationLabel: '4h 05m',
        passengers: 34,
        status: 'Completed',
      },
    ],
    activities: [
      {
        id: 'act-1',
        text: 'New bus registered: BR-05-RT-7765',
        textHi: 'नई बस पंजीकृत: BR-05-RT-7765',
        timeLabel: '10:15 AM',
        timestamp: now - 5 * 60_000,
        tone: 'amber',
      },
      {
        id: 'act-2',
        text: 'Trip started: JH-01-PA-7421 (Ranchi → Dhanbad)',
        textHi: 'यात्रा शुरू: JH-01-PA-7421 (रांची → धनबाद)',
        timeLabel: '09:50 AM',
        timestamp: now - 30 * 60_000,
        tone: 'blue',
      },
      {
        id: 'act-3',
        text: 'Complaint received from Passenger',
        textHi: 'यात्री से शिकायत प्राप्त हुई',
        timeLabel: '09:40 AM',
        timestamp: now - 40 * 60_000,
        tone: 'red',
      },
      {
        id: 'act-4',
        text: 'Operator approved: Star Travels',
        textHi: 'ऑपरेटर स्वीकृत: Star Travels',
        timeLabel: '09:20 AM',
        timestamp: now - 60 * 60_000,
        tone: 'green',
      },
    ],
    settings: {
      platformName: 'Where Is My Bus',
      supportPhone: '+91 1800-120-7421',
      delayAlertMin: 15,
      autoApproveOperators: false,
      maintenanceMode: false,
    },
  };
}

const ANALYTICS_SERIES: Record<
  AnalyticsRange,
  {
    labels: string[];
    trips: number[];
    passengers: number[];
    buses: number[];
  }
> = {
  '7d': {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    trips: [94, 128, 156, 138, 158, 190, 202],
    passengers: [58, 84, 102, 89, 104, 134, 148],
    buses: [26, 40, 52, 41, 61, 88, 96],
  },
  '30d': {
    labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Now'],
    trips: [112, 134, 145, 162, 174, 186, 198],
    passengers: [74, 92, 108, 118, 126, 141, 156],
    buses: [35, 48, 54, 68, 76, 84, 92],
  },
  quarter: {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
    trips: [88, 108, 126, 148, 166, 184, 204],
    passengers: [52, 70, 92, 114, 132, 149, 168],
    buses: [24, 34, 46, 58, 72, 84, 98],
  },
};

function buildSmoothSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const AdminDashboard: React.FC = () => {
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
    operatorData,
    saveOperatorData,
    driverTrip,
    completedTripCount,
  } = useApp();

  const hi = language === 'hi';
  const storageKey = account ? `wmb-admin-data:${account.email}` : 'wmb-admin-data:admin';

  const [store, setStore] = useState<AdminStoreData>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Array.isArray(saved.buses) && Array.isArray(saved.complaints)) {
        return saved;
      }
    } catch {
      // fallback to starter
    }
    const starter = createStarterAdminData();
    try {
      localStorage.setItem(storageKey, JSON.stringify(starter));
    } catch {
      // ignore storage errors
    }
    return starter;
  });

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [sidebarBusImgFailed, setSidebarBusImgFailed] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'warning' | 'error' } | null>(null);
const [firebaseApplications, setFirebaseApplications] = useState<FirebasePendingUser[]>([]);
const [applicationsLoading, setApplicationsLoading] = useState(false);
const [applicationsError, setApplicationsError] = useState('');
const [applicationActionUid, setApplicationActionUid] = useState<string | null>(null);
const [operatorMigrationUid, setOperatorMigrationUid] = useState('');
const [operatorMigrationLoading, setOperatorMigrationLoading] = useState(false);
const [operatorMigrationResult, setOperatorMigrationResult] = useState('');
  // Analytics chart state
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    trips: true,
    passengers: true,
    buses: true,
  });

  // Search / filters across views
  const [passengerSearch, setPassengerSearch] = useState('');
  const [passengerFilter, setPassengerFilter] = useState<'All' | 'Active' | 'Suspended'>('All');
  const [ownerFilter, setOwnerFilter] = useState<'All' | 'Approved' | 'Pending' | 'Suspended'>('All');
  const [busSearch, setBusSearch] = useState('');
  const [busStatusFilter, setBusStatusFilter] = useState<'All' | 'On Trip' | 'Idle' | 'Delayed' | 'Maintenance'>('All');
  const [complaintFilter, setComplaintFilter] = useState<'All' | 'Open' | 'In Review' | 'Resolved'>('All');
  const [notifFilter, setNotifFilter] = useState<'All' | 'Unread' | 'warning' | 'info' | 'success'>('All');
  const [historyFilter, setHistoryFilter] = useState<'All' | 'Completed' | 'Ongoing' | 'Delayed'>('All');
  const [historySearch, setHistorySearch] = useState('');
  const [activitySearch, setActivitySearch] = useState('');

  // Inline forms state
  const [newPassenger, setNewPassenger] = useState({ name: '', email: '', phone: '', city: 'Ranchi' });
  const [newOwner, setNewOwner] = useState({ companyName: '', ownerName: '', email: '', phone: '', city: 'Ranchi', fleetSize: 4 });
  const [newBus, setNewBus] = useState({
    number: '',
    driverName: '',
    driverPhone: '',
    route: 'Ranchi → Dhanbad',
    ownerCompany: 'Jharkhand Express Fleet',
    capacity: 44,
    busType: 'AC Sleeper Coach',
  });
  const [newRoute, setNewRoute] = useState({
    code: '',
    name: '',
    origin: 'Ranchi',
    destination: 'Jamshedpur',
    distanceKm: 130,
    stopsCount: 5,
    fare: 210,
  });
  const [newDriver, setNewDriver] = useState({ name: '', phone: '', license: '', assignedBus: 'JH-01-PA-7421', experienceYrs: 5 });
  const [newConductor, setNewConductor] = useState({ name: '', phone: '', assignedBus: 'JH-01-PA-7421', shift: 'Morning' as 'Morning' | 'Evening' });
  const [newSchedule, setNewSchedule] = useState({
    busNumber: 'JH-01-PA-7421',
    from: 'Ranchi',
    to: 'Dhanbad',
    departure: '06:30',
    arrival: '10:15',
    frequencyMin: 60,
  });
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastSeverity, setBroadcastSeverity] = useState<'info' | 'warning' | 'success'>('info');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notifyUser = (text: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ text, tone });
  };

  useEffect(() => {
  if (section !== 'bus-owners') return;

  const controller = new AbortController();

  const loadApplications = async () => {
    setApplicationsLoading(true);
    setApplicationsError('');

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error('Admin authentication is required.');
      }

      const token = await currentUser.getIdToken();

      const response = await fetch(
        `${API_BASE_URL}/api/admin/pending-users`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to load applications.');
      }

      setFirebaseApplications(
        Array.isArray(result.users) ? result.users : []
      );
    } catch (error) {
      if (controller.signal.aborted) return;

      setApplicationsError(
        error instanceof Error
          ? error.message
          : 'Unable to load Firebase applications.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setApplicationsLoading(false);
      }
    }
  };

  void loadApplications();

  return () => controller.abort();
}, [section, account?.uid]);

const handleFirebaseApplicationAction = async (
  uid: string,
  action: 'approve' | 'reject'
) => {
  if (applicationActionUid) return;

  if (
    action === 'reject' &&
    !window.confirm('Are you sure you want to reject this application?')
  ) {
    return;
  }

  setApplicationActionUid(uid);

  try {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Admin authentication is required.');
    }

    const token = await currentUser.getIdToken();

    const response = await fetch(
      `${API_BASE_URL}/api/admin/users/${encodeURIComponent(uid)}/${action}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        ...(action === 'reject'
          ? {
              body: JSON.stringify({
                reason: 'Rejected by Admin.',
              }),
            }
          : {}),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || `Unable to ${action} application.`);
    }

    setFirebaseApplications((previous) =>
      previous.filter((user) => user.uid !== uid)
    );

    notifyUser(
      result.message ||
        (action === 'approve'
          ? 'Application approved successfully.'
          : 'Application rejected successfully.'),
      'success'
    );
  } catch (error) {
    notifyUser(
      error instanceof Error
        ? error.message
        : `Unable to ${action} application.`,
      'error'
    );
  } finally {
    setApplicationActionUid(null);
  }
};

const handleApproveFirebaseApplication = (uid: string) =>
  handleFirebaseApplicationAction(uid, 'approve');

const handleRejectFirebaseApplication = (uid: string) =>
  handleFirebaseApplicationAction(uid, 'reject');

const handleProvisionOperatorCompany = async () => {
  const uid = operatorMigrationUid.trim();

  if (!uid || operatorMigrationLoading) {
    return;
  }

  if (!window.confirm('Provision a company for this existing Operator account?')) {
    return;
  }

  setOperatorMigrationLoading(true);
  setOperatorMigrationResult('');

  try {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Admin authentication is required.');
    }

    const token = await currentUser.getIdToken();

    const response = await fetch(
      `${API_BASE_URL}/api/admin/operators/${encodeURIComponent(uid)}/provision-company`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Company provisioning failed.');
    }

    setOperatorMigrationResult(result.message || 'Company provisioned successfully.');
    notifyUser('Operator company provisioning successful.', 'success');
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Company provisioning failed.';

    setOperatorMigrationResult(message);
    notifyUser(message, 'error');
  } finally {
    setOperatorMigrationLoading(false);
  }
};

  const commitStore = (updater: (prev: AdminStoreData) => AdminStoreData) => {
    setStore((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const prependActivity = (
    prev: AdminStoreData,
    text: string,
    textHi: string,
    tone: AdminActivityLog['tone'] = 'blue'
  ): AdminActivityLog[] => {
    const entry: AdminActivityLog = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      textHi,
      timeLabel: formatClock(new Date()),
      timestamp: Date.now(),
      tone,
    };
    return [entry, ...prev.activities].slice(0, 40);
  };

  // Merge real registered accounts from localStorage into passengers / owners count
  const registeredAccounts = useMemo<Account[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('wmb-accounts') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }, [store.passengers.length, store.busOwners.length]);

  const openComplaintsCount = useMemo(
    () => store.complaints.filter((c) => c.status !== 'Resolved').length,
    [store.complaints]
  );

  const unreadNotificationsCount = useMemo(
    () => store.notifications.filter((n) => !n.read).length,
    [store.notifications]
  );

  // Dynamic KPIs matching screenshot baselines + reflecting live CRUD changes
  const totalPassengersDisplay = 2445 + store.passengers.length + registeredAccounts.filter((a) => a.role === 'Passenger').length;
  const totalBusesDisplay = 120 + store.buses.length;
  const activeTripsDisplay =
    45 +
    store.buses.filter((b) => b.status === 'On Trip').length +
    (driverTrip ? 1 : 0);
  const totalOperatorsDisplay =
    31 + store.busOwners.length + registeredAccounts.filter((a) => a.role === 'Operator').length;

  // Selected bus info for the Live Bus Tracking overlay card
  const trackedBus = useMemo(() => {
    const fromSim = buses.find((b) => b.id === selectedBusId);
    const normalizedSim = fromSim?.number.replace(/-/g, '').toUpperCase();
    const matchFleet = store.buses.find(
      (b) => b.number.replace(/-/g, '').toUpperCase() === normalizedSim
    );
    if (matchFleet) return matchFleet;
    if (driverTrip) {
      const driverFleet = store.buses.find(
        (b) => b.number.replace(/-/g, '').toUpperCase() === driverTrip.busNumber.replace(/-/g, '').toUpperCase()
      );
      if (driverFleet) return { ...driverFleet, status: 'On Trip' as const };
    }
    return store.buses[0];
  }, [buses, selectedBusId, store.buses, driverTrip]);

  // Read live completed driver trips from localStorage
  const mergedTripHistory = useMemo(() => {
    const liveRecords: AdminTripRecord[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('wmb-trip-history:')) continue;
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(arr)) {
          arr.forEach((item, idx) => {
            if (item && item.busNumber) {
              const mins = Math.max(
                1,
                Math.round(((item.endedAt || Date.now()) - (item.startedAt || Date.now())) / 60000)
              );
              liveRecords.push({
                id: `live-trp-${key}-${idx}`,
                busNumber: item.busNumber,
                route: item.route || 'Jharkhand Live Corridor',
                driverName: item.driverName || 'Verified Driver',
                date: new Date(item.startedAt || Date.now()).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                }),
                durationLabel: `${mins} min`,
                passengers: 36,
                status: 'Completed',
              });
            }
          });
        }
      }
    } catch {
      // ignore
    }
    return [...liveRecords, ...store.tripHistory];
  }, [store.tripHistory, completedTripCount]);

  // Sync a newly registered bus/schedule with shared operatorData so it renders on the live map
  const syncFleetToLiveMap = (bus: AdminFleetBus, scheduleFrom?: string, scheduleTo?: string) => {
    const cleanNum = bus.number.replace(/-/g, '').toUpperCase();
    const parts = bus.route.split(/→|->|-/).map((s) => s.trim()).filter(Boolean);
    const fromCity = scheduleFrom || parts[0] || 'Ranchi';
    const toCity = scheduleTo || parts[1] || 'Dhanbad';

    const nextOp: OperatorData = {
      companyName: operatorData.companyName || bus.ownerCompany || 'Where Is My Bus Fleet',
      buses: [
        ...operatorData.buses.filter((b) => b.number.replace(/-/g, '').toUpperCase() !== cleanNum),
        {
          number: cleanNum,
          route: `${fromCity} → ${toCity}`,
          capacity: bus.capacity,
          isActive: true,
          driverName: bus.driverName,
          driverPhone: bus.driverPhone,
          status: bus.status,
          busType: bus.busType,
        },
      ],
      drivers: operatorData.drivers,
      schedules: [
        ...operatorData.schedules,
        {
          id: `adm-sync-${Date.now()}`,
          busNumber: cleanNum,
          from: fromCity,
          to: toCity,
          departure: '08:00',
          reachTime: '11:30',
          destinationArrival: '11:30',
          frequency: 60,
          driverPhone: bus.driverPhone,
          isActive: true,
        },
      ],
      routes: operatorData.routes,
      activities: operatorData.activities,
      notifications: operatorData.notifications,
      settings: operatorData.settings,
    };
    saveOperatorData(nextOp);
  };

  // Focus a bus inside the embedded Live Bus Tracking map
  const handleInspectBus = (busNumber: string) => {
    const stripped = busNumber.replace(/-/g, '').toUpperCase();
    const found = buses.find(
      (b) =>
        b.number.toUpperCase() === busNumber.toUpperCase() ||
        b.number.replace(/-/g, '').toUpperCase() === stripped
    );
    if (found) {
      selectBusByNumber(found.number);
      notifyUser(
        hi
          ? `लाइव मानचित्र पर ${busNumber} केंद्रित की गई`
          : `Focused ${busNumber} on Live Bus Tracking map`
      );
    } else {
      // Try matching by route city name if simulated bus uses compact plate
      selectBusByNumber(buses[0]?.number || busNumber);
      notifyUser(
        hi
          ? `${busNumber} बेड़े का विवरण लोड किया गया`
          : `Loaded telemetry for ${busNumber}`
      );
    }
  };

  const handleOpenFullMap = (busNumber?: string) => {
    if (busNumber) {
      const stripped = busNumber.replace(/-/g, '').toUpperCase();
      const found = buses.find(
        (b) =>
          b.number.toUpperCase() === busNumber.toUpperCase() ||
          b.number.replace(/-/g, '').toUpperCase() === stripped
      );
      jumpToBusOnMap(found?.number || buses[0]?.number || busNumber);
      return;
    }
    jumpToBusOnMap(buses[0]?.number || 'JH01PA7421');
  };

  // Export Analytics / History CSV
  const handleExportCsv = () => {
    const rows = [
      ['Bus Number', 'Route', 'Driver', 'Date', 'Duration', 'Passengers', 'Status'],
      ...mergedTripHistory.map((t) => [
        t.busNumber,
        t.route.replace(/,/g, ' '),
        t.driverName,
        t.date,
        t.durationLabel,
        String(t.passengers),
        t.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `where-is-my-bus-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    commitStore((prev) => ({
      ...prev,
      activities: prependActivity(
        prev,
        'Exported platform CSV telemetry report',
        'प्लेटफ़ॉर्म CSV रिपोर्ट डाउनलोड की गई',
        'blue'
      ),
    }));
    notifyUser(hi ? 'रिपोर्ट CSV डाउनलोड हो गई।' : 'Platform CSV report downloaded.');
  };

  // CRUD handlers
  const handleAddPassenger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassenger.name.trim() || !newPassenger.email.trim()) return;
    const item: AdminPassenger = {
      id: `pas-${Date.now()}`,
      name: newPassenger.name.trim(),
      email: newPassenger.email.trim(),
      phone: newPassenger.phone.trim() || '+91 98000 00000',
      city: newPassenger.city.trim() || 'Ranchi',
      tripsCount: 0,
      joinedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: 'Active',
    };
    commitStore((prev) => ({
      ...prev,
      passengers: [item, ...prev.passengers],
      activities: prependActivity(
        prev,
        `Added passenger account: ${item.name}`,
        `यात्री खाता जोड़ा गया: ${item.name}`,
        'green'
      ),
    }));
    setNewPassenger({ name: '', email: '', phone: '', city: 'Ranchi' });
    notifyUser(hi ? 'नया यात्री जोड़ा गया।' : `Passenger ${item.name} added.`);
  };

  const handleAddOwner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOwner.companyName.trim() || !newOwner.ownerName.trim()) return;
    const item: AdminBusOwner = {
      id: `own-${Date.now()}`,
      companyName: newOwner.companyName.trim(),
      ownerName: newOwner.ownerName.trim(),
      email: newOwner.email.trim() || 'owner@travels.in',
      phone: newOwner.phone.trim() || '+91 98350 00000',
      city: newOwner.city.trim() || 'Ranchi',
      fleetSize: Math.max(1, Number(newOwner.fleetSize) || 1),
      status: store.settings.autoApproveOperators ? 'Approved' : 'Pending',
      joinedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    commitStore((prev) => ({
      ...prev,
      busOwners: [item, ...prev.busOwners],
      activities: prependActivity(
        prev,
        `Registered operator: ${item.companyName}`,
        `नया बस मालिक पंजीकृत: ${item.companyName}`,
        'green'
      ),
    }));
    setNewOwner({ companyName: '', ownerName: '', email: '', phone: '', city: 'Ranchi', fleetSize: 4 });
    notifyUser(hi ? 'बस ऑपरेटर जोड़ा गया।' : `Operator ${item.companyName} registered.`);
  };

  const handleRegisterBus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBus.number.trim() || !newBus.driverName.trim()) return;
    const formattedNumber = newBus.number.trim().toUpperCase();
    const item: AdminFleetBus = {
      number: formattedNumber,
      driverName: newBus.driverName.trim(),
      driverPhone: newBus.driverPhone.trim() || '+91 98765 00000',
      route: newBus.route.trim() || 'Ranchi → Dhanbad',
      ownerCompany: newBus.ownerCompany.trim() || 'Jharkhand Express Fleet',
      capacity: Math.max(16, Number(newBus.capacity) || 44),
      busType: newBus.busType,
      status: 'On Trip',
    };
    commitStore((prev) => ({
      ...prev,
      buses: [item, ...prev.buses.filter((b) => b.number !== formattedNumber)],
      activities: prependActivity(
        prev,
        `New bus registered: ${formattedNumber}`,
        `नई बस पंजीकृत: ${formattedNumber}`,
        'amber'
      ),
      notifications: [
        {
          id: `not-${Date.now()}`,
          title: `Bus ${formattedNumber} added to live platform fleet.`,
          titleHi: `बस ${formattedNumber} लाइव बेड़े में जोड़ी गई।`,
          timeLabel: formatClock(new Date()),
          severity: 'success',
          read: false,
        },
        ...prev.notifications,
      ],
    }));
    syncFleetToLiveMap(item);
    setNewBus({
      number: '',
      driverName: '',
      driverPhone: '',
      route: 'Ranchi → Dhanbad',
      ownerCompany: 'Jharkhand Express Fleet',
      capacity: 44,
      busType: 'AC Sleeper Coach',
    });
    notifyUser(hi ? `बस ${formattedNumber} पंजीकृत हो गई।` : `Bus ${formattedNumber} registered.`);
  };

  const handleAddRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoute.origin.trim() || !newRoute.destination.trim()) return;
    const item: AdminRoute = {
      id: `adm-rt-${Date.now()}`,
      code: (newRoute.code.trim() || `JH-${106 + store.routes.length}`).toUpperCase(),
      name: newRoute.name.trim() || `${newRoute.origin.trim()} → ${newRoute.destination.trim()}`,
      origin: newRoute.origin.trim(),
      destination: newRoute.destination.trim(),
      distanceKm: Math.max(10, Number(newRoute.distanceKm) || 100),
      stopsCount: Math.max(2, Number(newRoute.stopsCount) || 4),
      fare: Math.max(20, Number(newRoute.fare) || 150),
      isActive: true,
    };
    commitStore((prev) => ({
      ...prev,
      routes: [item, ...prev.routes],
      activities: prependActivity(
        prev,
        `Added bus route ${item.code}: ${item.origin} → ${item.destination}`,
        `नया मार्ग जोड़ा गया ${item.code}: ${item.origin} → ${item.destination}`,
        'blue'
      ),
    }));
    setNewRoute({
      code: '',
      name: '',
      origin: 'Ranchi',
      destination: 'Jamshedpur',
      distanceKm: 130,
      stopsCount: 5,
      fare: 210,
    });
    notifyUser(hi ? `मार्ग ${item.code} जोड़ा गया।` : `Route ${item.code} added.`);
  };

  const handleAddDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriver.name.trim() || !newDriver.license.trim()) return;
    const item: AdminDriver = {
      id: `drv-${Date.now()}`,
      name: newDriver.name.trim(),
      phone: newDriver.phone.trim() || '+91 98765 99999',
      license: newDriver.license.trim().toUpperCase(),
      assignedBus: newDriver.assignedBus,
      experienceYrs: Math.max(1, Number(newDriver.experienceYrs) || 3),
      status: 'Verified',
    };
    commitStore((prev) => ({
      ...prev,
      drivers: [item, ...prev.drivers],
      activities: prependActivity(
        prev,
        `Driver verified: ${item.name} (${item.assignedBus})`,
        `चालक सत्यापित: ${item.name} (${item.assignedBus})`,
        'green'
      ),
    }));
    setNewDriver({ name: '', phone: '', license: '', assignedBus: 'JH-01-PA-7421', experienceYrs: 5 });
    notifyUser(hi ? `चालक ${item.name} जोड़ा गया।` : `Driver ${item.name} added.`);
  };

  const handleAddConductor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConductor.name.trim() || !newConductor.phone.trim()) return;
    const item: AdminConductor = {
      id: `con-${Date.now()}`,
      name: newConductor.name.trim(),
      phone: newConductor.phone.trim(),
      assignedBus: newConductor.assignedBus,
      shift: newConductor.shift,
      handoverReady: true,
    };
    commitStore((prev) => ({
      ...prev,
      conductors: [item, ...prev.conductors],
      activities: prependActivity(
        prev,
        `Conductor added: ${item.name} for ${item.assignedBus}`,
        `कंडक्टर जोड़ा गया: ${item.name} (${item.assignedBus})`,
        'blue'
      ),
    }));
    setNewConductor({ name: '', phone: '', assignedBus: 'JH-01-PA-7421', shift: 'Morning' });
    notifyUser(hi ? `कंडक्टर ${item.name} जोड़ा गया।` : `Conductor ${item.name} added.`);
  };

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchedule.from.trim() || !newSchedule.to.trim()) return;
    const item: AdminSchedule = {
      id: `sch-${Date.now()}`,
      busNumber: newSchedule.busNumber,
      from: newSchedule.from.trim(),
      to: newSchedule.to.trim(),
      departure: newSchedule.departure,
      arrival: newSchedule.arrival,
      frequencyMin: Math.max(15, Number(newSchedule.frequencyMin) || 60),
      isActive: true,
    };
    commitStore((prev) => ({
      ...prev,
      schedules: [item, ...prev.schedules],
      activities: prependActivity(
        prev,
        `Scheduled ${item.busNumber}: ${item.from} → ${item.to} at ${item.departure}`,
        `समय-सारणी जोड़ी गई: ${item.busNumber} (${item.from} → ${item.to})`,
        'blue'
      ),
    }));
    const matchingBus = store.buses.find((b) => b.number === item.busNumber);
    if (matchingBus) {
      syncFleetToLiveMap(matchingBus, item.from, item.to);
    }
    notifyUser(hi ? 'नई समय-सारणी सहेजी गई।' : `Schedule saved for ${item.busNumber}.`);
  };

  const handleBroadcastNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim()) return;
    const msg = broadcastTitle.trim();
    commitStore((prev) => ({
      ...prev,
      notifications: [
        {
          id: `not-${Date.now()}`,
          title: msg,
          titleHi: msg,
          timeLabel: formatClock(new Date()),
          severity: broadcastSeverity,
          read: false,
        },
        ...prev.notifications,
      ],
      activities: prependActivity(
        prev,
        `Platform broadcast sent: "${msg}"`,
        `प्लेटफ़ॉर्म सूचना भेजी गई: "${msg}"`,
        broadcastSeverity === 'warning' ? 'amber' : broadcastSeverity === 'success' ? 'green' : 'blue'
      ),
    }));
    setBroadcastTitle('');
    notifyUser(hi ? 'सूचना प्रसारित की गई।' : 'Platform notification broadcast sent.');
  };

  const navItems: {
    id: AdminSection;
    label: string;
    labelHi: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', labelHi: 'डैशबोर्ड', icon: Home },
    { id: 'passengers', label: 'Manage Passengers', labelHi: 'यात्री प्रबंधन', icon: Users },
    { id: 'bus-owners', label: 'Bus Owners', labelHi: 'बस मालिक', icon: Building2 },
    { id: 'registered-buses', label: 'Registered Buses', labelHi: 'पंजीकृत बसें', icon: Bus },
    { id: 'manage-routes', label: 'Manage Routes', labelHi: 'मार्ग प्रबंधन', icon: RouteIcon },
    { id: 'active-trips', label: 'Active Trips', labelHi: 'सक्रिय यात्राएँ', icon: Navigation },
    { id: 'drivers', label: 'Driver Details', labelHi: 'चालक विवरण', icon: UserCheck },
    { id: 'conductors', label: 'Conductor Details', labelHi: 'कंडक्टर विवरण', icon: ClipboardList },
    {
      id: 'complaints',
      label: 'Complaints',
      labelHi: 'शिकायतें',
      icon: MessageSquareWarning,
      badge: openComplaintsCount,
    },
    { id: 'analytics', label: 'Platform Analytics', labelHi: 'प्लेटफ़ॉर्म विश्लेषण', icon: BarChart3 },
    { id: 'notifications', label: 'Notifications', labelHi: 'सूचनाएँ', icon: Bell },
    { id: 'schedules', label: 'Manage Schedules', labelHi: 'समय-सारणी प्रबंधन', icon: CalendarClock },
    { id: 'trip-history', label: 'Trip History', labelHi: 'यात्रा इतिहास', icon: History },
    { id: 'settings', label: 'Settings', labelHi: 'सेटिंग्स', icon: Settings },
    { id: 'activity-logs', label: 'Activity Logs', labelHi: 'गतिविधि लॉग', icon: FileText },
  ];

  const analyticsSeries = ANALYTICS_SERIES[analyticsRange];

  // Filtered lists
  const filteredPassengers = useMemo(() => {
    const q = passengerSearch.trim().toLowerCase();
    return store.passengers.filter((p) => {
      const matchFilter = passengerFilter === 'All' || p.status === passengerFilter;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q);
      return matchFilter && matchQ;
    });
  }, [store.passengers, passengerSearch, passengerFilter]);

  const filteredOwners = useMemo(
    () => store.busOwners.filter((o) => ownerFilter === 'All' || o.status === ownerFilter),
    [store.busOwners, ownerFilter]
  );

  const filteredBuses = useMemo(() => {
    const q = busSearch.trim().toLowerCase();
    return store.buses.filter((b) => {
      const matchStatus = busStatusFilter === 'All' || b.status === busStatusFilter;
      const matchQ =
        !q ||
        b.number.toLowerCase().includes(q) ||
        b.driverName.toLowerCase().includes(q) ||
        b.route.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [store.buses, busSearch, busStatusFilter]);

  const filteredComplaints = useMemo(
    () => store.complaints.filter((c) => complaintFilter === 'All' || c.status === complaintFilter),
    [store.complaints, complaintFilter]
  );

  const filteredNotifications = useMemo(
    () =>
      store.notifications.filter((n) => {
        if (notifFilter === 'All') return true;
        if (notifFilter === 'Unread') return !n.read;
        return n.severity === notifFilter;
      }),
    [store.notifications, notifFilter]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return mergedTripHistory.filter((t) => {
      const matchStatus = historyFilter === 'All' || t.status === historyFilter;
      const matchQ =
        !q ||
        t.busNumber.toLowerCase().includes(q) ||
        t.route.toLowerCase().includes(q) ||
        t.driverName.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [mergedTripHistory, historyFilter, historySearch]);

  const filteredActivities = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    if (!q) return store.activities;
    return store.activities.filter(
      (a) => a.text.toLowerCase().includes(q) || a.textHi.toLowerCase().includes(q)
    );
  }, [store.activities, activitySearch]);

  // SVG Chart coordinate calculation (viewBox 560 x 210)
  const chartData = useMemo(() => {
    const w = 560;
    const h = 210;
    const padL = 38;
    const padR = 18;
    const padT = 16;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxY = 210;

    const toPoints = (vals: number[]) =>
      vals.map((v, idx) => ({
        x: padL + (idx / Math.max(1, vals.length - 1)) * plotW,
        y: padT + (1 - Math.min(maxY, v) / maxY) * plotH,
        value: v,
      }));

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      maxY,
      tripsPts: toPoints(analyticsSeries.trips),
      passengersPts: toPoints(analyticsSeries.passengers),
      busesPts: toPoints(analyticsSeries.buses),
    };
  }, [analyticsSeries]);

  const renderAnalyticsChart = (tall = false) => (
    <div className="space-y-3">
      {/* Legend toggles */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
        <button
          type="button"
          onClick={() => setVisibleSeries((s) => ({ ...s, trips: !s.trips }))}
          className={`inline-flex items-center gap-1.5 transition-opacity ${
            visibleSeries.trips ? 'opacity-100 text-slate-700 dark:text-slate-200' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#1769df]" />
          <span>{hi ? 'यात्राएँ' : 'Trips'}</span>
        </button>
        <button
          type="button"
          onClick={() => setVisibleSeries((s) => ({ ...s, passengers: !s.passengers }))}
          className={`inline-flex items-center gap-1.5 transition-opacity ${
            visibleSeries.passengers ? 'opacity-100 text-slate-700 dark:text-slate-200' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />
          <span>{hi ? 'यात्री' : 'Passengers'}</span>
        </button>
        <button
          type="button"
          onClick={() => setVisibleSeries((s) => ({ ...s, buses: !s.buses }))}
          className={`inline-flex items-center gap-1.5 transition-opacity ${
            visibleSeries.buses ? 'opacity-100 text-slate-700 dark:text-slate-200' : 'opacity-40 text-slate-400'
          }`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
          <span>{hi ? 'बसें' : 'Buses'}</span>
        </button>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${chartData.w} ${chartData.h}`}
          className={`w-full ${tall ? 'h-64 sm:h-72' : 'h-48 sm:h-52'} overflow-visible`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal gridlines + Y labels */}
          {[0, 50, 100, 150, 200].map((tick) => {
            const y = chartData.padT + (1 - tick / chartData.maxY) * chartData.plotH;
            return (
              <g key={tick}>
                <line
                  x1={chartData.padL}
                  x2={chartData.w - chartData.padR}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={chartData.padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono-tabular"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Vertical hover guide */}
          {hoveredIdx !== null && chartData.tripsPts[hoveredIdx] && (
            <line
              x1={chartData.tripsPts[hoveredIdx].x}
              x2={chartData.tripsPts[hoveredIdx].x}
              y1={chartData.padT}
              y2={chartData.padT + chartData.plotH}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          )}

          {/* Smooth splines */}
          {visibleSeries.trips && (
            <path
              d={buildSmoothSvgPath(chartData.tripsPts)}
              fill="none"
              stroke="#1769df"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}
          {visibleSeries.passengers && (
            <path
              d={buildSmoothSvgPath(chartData.passengersPts)}
              fill="none"
              stroke="#16a34a"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}
          {visibleSeries.buses && (
            <path
              d={buildSmoothSvgPath(chartData.busesPts)}
              fill="none"
              stroke="#7c3aed"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}

          {/* Points + X-axis labels */}
          {analyticsSeries.labels.map((label, idx) => {
            const tx = chartData.tripsPts[idx].x;
            return (
              <g key={label}>
                {visibleSeries.trips && (
                  <circle
                    cx={tx}
                    cy={chartData.tripsPts[idx].y}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill="#1769df"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}
                {visibleSeries.passengers && (
                  <circle
                    cx={tx}
                    cy={chartData.passengersPts[idx].y}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill="#16a34a"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}
                {visibleSeries.buses && (
                  <circle
                    cx={tx}
                    cy={chartData.busesPts[idx].y}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill="#7c3aed"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}
                <text
                  x={tx}
                  y={chartData.h - 6}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10.5px] font-medium"
                >
                  {label}
                </text>
                {/* Invisible hit column for clean hover */}
                <rect
                  x={tx - 24}
                  y={chartData.padT}
                  width={48}
                  height={chartData.plotH + 18}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="font-semibold text-[#092766] dark:text-white">
              {analyticsSeries.labels[hoveredIdx]}
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
              {visibleSeries.trips && (
                <span className="text-[#1769df] dark:text-[#79aaff] font-semibold">
                  Trips: {analyticsSeries.trips[hoveredIdx]}
                </span>
              )}
              {visibleSeries.passengers && (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Passengers: {analyticsSeries.passengers[hoveredIdx]}
                </span>
              )}
              {visibleSeries.buses && (
                <span className="text-violet-600 dark:text-violet-400 font-semibold">
                  Buses: {analyticsSeries.buses[hoveredIdx]}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const statusBadgeClass = (status: AdminFleetBus['status']) => {
    if (status === 'On Trip') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
    }
    if (status === 'Delayed') {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
    }
    if (status === 'Maintenance') {
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
    }
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  };

  return (
    <div className="min-h-[calc(100dvh-56px)] flex bg-[#f4f7fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* LEFT DARK NAVY SIDEBAR */}
      <aside
        className={`fixed lg:sticky top-0 lg:top-14 left-0 z-50 lg:z-20 w-64 h-[100dvh] lg:h-[calc(100dvh-56px)] shrink-0 flex flex-col justify-between bg-gradient-to-b from-[#0f2544] via-[#0c1d37] to-[#081326] text-white border-r border-slate-800/80 transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Sidebar Brand Header */}
          <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white text-[#0f2544] flex items-center justify-center shadow-sm shrink-0">
                <Bus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold leading-tight tracking-tight truncate">
                  Where Is My Bus
                </div>
                <div className="text-[10.5px] text-slate-300/80 truncate">
                  {hi ? 'ट्रैक · प्रबंधन · विकास' : 'Track · Manage · Grow'}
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

          {/* 15 Navigation Items (scrollable for smaller viewports) */}
          <nav className="flex-1 overflow-y-auto px-3 py-2.5 space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#1769df] text-white shadow-sm'
                      : 'text-slate-200/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{hi ? item.labelHi : item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 min-w-[20px] rounded-full bg-rose-500 text-white text-[10.5px] font-bold font-mono-tabular text-center">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Framed Red-Outline Logout Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-rose-500/45 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 text-[13px] font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{hi ? 'लॉग आउट' : 'Logout'}</span>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom Coach Artwork */}
        <div className="relative h-24 shrink-0 overflow-hidden border-t border-white/10 bg-[#081326]">
          {!sidebarBusImgFailed ? (
            <img
              src={SIDEBAR_BUS_IMAGE}
              alt="Highway transit coach"
              onError={() => setSidebarBusImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-90"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sky-400/50">
              <Bus className="w-10 h-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#081326]/90 via-transparent to-[#081326]/70 pointer-events-none" />
        </div>
      </aside>

      {/* MAIN WORKSPACE CONTENT */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Header Bar */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                  {hi ? 'वापसी पर स्वागत है,' : 'Welcome Back,'}
                </div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#092766] dark:text-white tracking-tight truncate">
                    {account?.name || (hi ? 'एडमिन' : 'Admin')}
                  </h1>
                  <Crown className="w-5 h-5 text-amber-500 shrink-0" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {hi
                    ? 'यहाँ आज आपके प्लेटफ़ॉर्म की संपूर्ण स्थिति है।'
                    : "Here's what's happening with your platform today."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
              {/* Online / Paused status button */}
              <button
                type="button"
                onClick={() => setIsSimRunning(!isSimRunning)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title={hi ? 'लाइव सिमुलेशन टॉगल करें' : 'Toggle live fleet status'}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSimRunning && !store.settings.maintenanceMode
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-amber-500'
                  }`}
                />
                <span className="text-slate-700 dark:text-slate-200">
                  {store.settings.maintenanceMode
                    ? hi
                      ? 'रखरखाव'
                      : 'Maintenance'
                    : isSimRunning
                      ? hi
                        ? 'ऑनलाइन'
                        : 'Online'
                      : hi
                        ? 'रुका हुआ'
                        : 'Paused'}
                </span>
              </button>

              {/* Date/Time clock */}
              <div className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 pl-3 font-mono-tabular">
                <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                <span>{formatHeaderDateTime(nowClock)}</span>
              </div>

              {/* Notification Bell */}
              <button
                type="button"
                onClick={() => setSection('notifications')}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="View notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* AD Avatar Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((o) => !o)}
                  className="flex items-center gap-1.5 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="w-9 h-9 rounded-full bg-[#0f2544] text-white text-xs font-bold flex items-center justify-center border border-slate-200 dark:border-slate-700">
                    AD
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                </button>

                {profileMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg py-1.5 z-30"
                    onMouseLeave={() => setProfileMenuOpen(false)}
                  >
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="text-xs font-bold text-[#092766] dark:text-white truncate">
                        {account?.name || 'System Admin'}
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
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>{hi ? 'प्लेटफ़ॉर्म सेटिंग्स' : 'Platform Settings'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('activity-logs');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{hi ? 'गतिविधि लॉग' : 'Activity Logs'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{hi ? 'लॉग आउट' : 'Logout'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Feedback Toast */}
        {toast && (
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4">
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
                toast.tone === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-900 dark:text-rose-200'
                  : toast.tone === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/50 dark:border-amber-900 dark:text-amber-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-900 dark:text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{toast.text}</span>
              </div>
              <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* VIEW ROUTER */}
        <div className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 space-y-5">
          {/* ===================== 1. DASHBOARD OVERVIEW ===================== */}
          {section === 'dashboard' && (
            <>
              {/* Row 1: 4 KPI Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* Total Passengers */}
                <button
                  type="button"
                  onClick={() => setSection('passengers')}
                  className="text-left relative overflow-hidden p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-[#1769df]/50 transition-colors flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'कुल यात्री' : 'Total Passengers'}
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {totalPassengersDisplay.toLocaleString('en-US')}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        ↑ +12%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {hi ? 'पंजीकृत उपयोगकर्ता' : 'Registered Users'}
                    </div>
                  </div>
                </button>

                {/* Total Buses */}
                <button
                  type="button"
                  onClick={() => setSection('registered-buses')}
                  className="text-left relative overflow-hidden p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-500/50 transition-colors flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Bus className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'कुल बसें' : 'Total Buses'}
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {totalBusesDisplay}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        ↑ +5%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {hi ? 'पंजीकृत बसें' : 'Registered Buses'}
                    </div>
                  </div>
                </button>

                {/* Active Trips */}
                <button
                  type="button"
                  onClick={() => setSection('active-trips')}
                  className="text-left relative overflow-hidden p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-violet-500/50 transition-colors flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <RouteIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'सक्रिय यात्राएँ' : 'Active Trips'}
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {activeTripsDisplay}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        ↑ +8%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {hi ? 'वर्तमान में चल रहीं' : 'Currently Running'}
                    </div>
                  </div>
                </button>

                {/* Bus Operators */}
                <button
                  type="button"
                  onClick={() => setSection('bus-owners')}
                  className="text-left relative overflow-hidden p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500/50 transition-colors flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {hi ? 'बस ऑपरेटर' : 'Bus Operators'}
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white">
                        {totalOperatorsDisplay}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        ↑ +6%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                      {hi ? 'पंजीकृत ऑपरेटर' : 'Registered Operators'}
                    </div>
                  </div>
                </button>
              </div>

              {/* Row 2: Platform Analytics + Live Bus Tracking */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Platform Analytics */}
                <div className="xl:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <BarChart3 className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'प्लेटफ़ॉर्म विश्लेषण' : 'Platform Analytics'}</span>
                    </div>
                    <select
                      value={analyticsRange}
                      onChange={(e) => setAnalyticsRange(e.target.value as AnalyticsRange)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white focus:outline-none cursor-pointer"
                      aria-label="Analytics timeframe"
                    >
                      <option value="7d" className="text-slate-900">
                        {hi ? 'पिछले 7 दिन' : 'Last 7 Days'}
                      </option>
                      <option value="30d" className="text-slate-900">
                        {hi ? 'पिछले 30 दिन' : 'Last 30 Days'}
                      </option>
                      <option value="quarter" className="text-slate-900">
                        {hi ? 'इस तिमाही' : 'This Quarter'}
                      </option>
                    </select>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-center">
                    {renderAnalyticsChart(false)}
                  </div>
                </div>

                {/* Live Bus Tracking */}
                <div className="xl:col-span-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <MapPin className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'लाइव बस ट्रैकिंग' : 'Live Bus Tracking'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenFullMap(trackedBus?.number)}
                      className="text-xs font-medium text-sky-200 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>{hi ? 'सभी देखें' : 'View All'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative h-64 sm:h-72 w-full">
                    <InteractiveMap compact />
                    {trackedBus && (
                      <div className="absolute top-3 left-3 z-20 pointer-events-auto max-w-[230px] p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-md backdrop-blur-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                          <span className="font-mono-tabular text-xs font-bold text-[#092766] dark:text-white truncate">
                            {trackedBus.number}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                          {hi ? 'चालक:' : 'Driver:'} {trackedBus.driverName}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${statusBadgeClass(
                              trackedBus.status
                            )}`}
                          >
                            {trackedBus.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenFullMap(trackedBus.number)}
                            className="text-[10.5px] font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                          >
                            {hi ? 'पूर्ण मैप' : 'Full Map'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 3: Bus Fleet Overview + Quick Actions */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Bus Fleet Overview Table */}
                <div className="xl:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Bus className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'बस बेड़ा अवलोकन' : 'Bus Fleet Overview'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('registered-buses')}
                      className="text-xs font-medium text-sky-200 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>{hi ? 'सभी देखें' : 'View All'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-4 font-semibold">{hi ? 'बस नं.' : 'Bus No.'}</th>
                          <th className="py-2.5 px-3 font-semibold">{hi ? 'चालक' : 'Driver Name'}</th>
                          <th className="py-2.5 px-3 font-semibold">{hi ? 'मार्ग' : 'Route'}</th>
                          <th className="py-2.5 px-3 font-semibold">{hi ? 'स्थिति' : 'Status'}</th>
                          <th className="py-2.5 px-4 font-semibold text-right">{hi ? 'क्रिया' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {store.buses.slice(0, 5).map((bus) => (
                          <tr
                            key={bus.number}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white whitespace-nowrap">
                              {bus.number}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {bus.driverName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {bus.route}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusBadgeClass(
                                  bus.status
                                )}`}
                              >
                                {bus.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleInspectBus(bus.number)}
                                className="px-3 py-1 rounded-md bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold transition-colors"
                              >
                                {hi ? 'देखें' : 'View'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="xl:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center gap-2 text-sm font-semibold">
                    <Zap className="w-4 h-4 text-sky-300" />
                    <span>{hi ? 'त्वरित कार्य' : 'Quick Actions'}</span>
                  </div>
                  <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1">
                    <button
                      type="button"
                      onClick={() => setSection('registered-buses')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-[#1769df] hover:bg-blue-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-500/20 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center">
                        <Bus className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'बस पंजीकृत करें' : 'Register Bus'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('manage-routes')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <RouteIcon className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'मार्ग जोड़ें' : 'Add Bus Route'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('schedules')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-violet-500 hover:bg-violet-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                        <CalendarClock className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'समय-सारणी प्रबंधन' : 'Manage Schedule'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('active-trips')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-amber-500 hover:bg-amber-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <MapPin className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'बस मॉनिटर करें' : 'Monitor Bus'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('trip-history')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-teal-100 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                        <FileText className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'यात्रा विवरण' : 'View Trip Details'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('analytics')}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-[#1769df] hover:bg-blue-50/40 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center gap-2"
                    >
                      <span className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-500/20 text-[#1769df] dark:text-[#79aaff] flex items-center justify-center">
                        <BarChart3 className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#092766] dark:text-white leading-tight">
                        {hi ? 'रिपोर्ट देखें' : 'View Reports'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 4: Recent Activities + Notifications + System Status */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Recent Activities */}
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <History className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'हाल की गतिविधियाँ' : 'Recent Activities'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('activity-logs')}
                      className="text-xs font-medium text-sky-200 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>{hi ? 'सभी देखें' : 'View All'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 p-2">
                    {store.activities.slice(0, 4).map((act) => (
                      <div key={act.id} className="px-2.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              act.tone === 'amber'
                                ? 'bg-amber-500'
                                : act.tone === 'red'
                                  ? 'bg-rose-500'
                                  : act.tone === 'green'
                                    ? 'bg-emerald-500'
                                    : 'bg-[#1769df]'
                            }`}
                          />
                          <span className="text-slate-700 dark:text-slate-200 truncate">
                            {hi ? act.textHi : act.text}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                          {act.timeLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Notifications */}
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Bell className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'सूचनाएँ' : 'Notifications'}</span>
                      {unreadNotificationsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-tabular">
                          {unreadNotificationsCount}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('notifications')}
                      className="text-xs font-medium text-sky-200 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>{hi ? 'सभी देखें' : 'View All'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-3 space-y-2">
                    {store.notifications.slice(0, 3).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setSection('notifications')}
                        className={`w-full text-left p-2.5 rounded-lg border flex items-center gap-2.5 text-xs transition-colors ${
                          n.severity === 'warning'
                            ? 'bg-amber-50/70 border-amber-200/80 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900/60 dark:text-amber-200'
                            : n.severity === 'success'
                              ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900/60 dark:text-emerald-200'
                              : 'bg-blue-50/70 border-blue-200/80 text-blue-900 dark:bg-blue-950/30 dark:border-blue-900/60 dark:text-blue-200'
                        }`}
                      >
                        {n.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                        ) : n.severity === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <Info className="w-4 h-4 text-[#1769df] shrink-0" />
                        )}
                        <span className="font-medium truncate">{hi ? n.titleHi : n.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* System Status */}
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                  <div className="bg-[#0f2544] text-white px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <ShieldCheck className="w-4 h-4 text-sky-300" />
                      <span>{hi ? 'सिस्टम स्थिति' : 'System Status'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('settings')}
                      className="text-xs font-medium text-sky-200 hover:text-white"
                    >
                      {hi ? 'प्रबंधन' : 'Configure'}
                    </button>
                  </div>
                  <div className="flex-1 p-5 flex flex-col items-center justify-center text-center">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm ${
                        store.settings.maintenanceMode
                          ? 'bg-amber-500 text-white'
                          : 'bg-emerald-500 text-white'
                      }`}
                    >
                      {store.settings.maintenanceMode ? (
                        <Wrench className="w-6 h-6" />
                      ) : (
                        <Check className="w-6 h-6 stroke-[2.5]" />
                      )}
                    </div>
                    <div className="text-base font-bold text-[#092766] dark:text-white mt-3">
                      {store.settings.maintenanceMode
                        ? hi
                          ? 'रखरखाव मोड सक्रिय'
                          : 'Maintenance Mode Active'
                        : hi
                          ? 'सभी सिस्टम ऑनलाइन हैं'
                          : 'All Systems Online'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {store.settings.maintenanceMode
                        ? hi
                          ? 'सिस्टम सेटिंग्स से सामान्य स्थिति बहाल की जा सकती है'
                          : 'Scheduled maintenance enabled in Settings'
                        : hi
                          ? 'प्लेटफ़ॉर्म सुचारू रूप से चल रहा है'
                          : 'Platform is running smoothly'}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ===================== 2. MANAGE PASSENGERS ===================== */}
          {section === 'passengers' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'यात्री प्रबंधन' : 'Manage Passengers'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'पंजीकृत यात्रियों को खोजें, जोड़ें या खाता स्थिति प्रबंधित करें।'
                      : 'Search, register, and moderate passenger accounts across the platform.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['All', 'Active', 'Suspended'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setPassengerFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        passengerFilter === f
                          ? 'bg-[#1769df] text-white border-[#1769df]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleAddPassenger}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder={hi ? 'यात्री का नाम' : 'Passenger Name'}
                  value={newPassenger.name}
                  onChange={(e) => setNewPassenger((p) => ({ ...p, name: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={newPassenger.email}
                  onChange={(e) => setNewPassenger((p) => ({ ...p, email: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="tel"
                  placeholder={hi ? 'फ़ोन नंबर' : 'Phone'}
                  value={newPassenger.phone}
                  onChange={(e) => setNewPassenger((p) => ({ ...p, phone: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  placeholder={hi ? 'शहर' : 'City'}
                  value={newPassenger.city}
                  onChange={(e) => setNewPassenger((p) => ({ ...p, city: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'यात्री जोड़ें' : 'Add Passenger'}</span>
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={hi ? 'नाम, ईमेल या शहर खोजें...' : 'Search passenger name, email, or city...'}
                    value={passengerSearch}
                    onChange={(e) => setPassengerSearch(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                        <th className="py-2.5 px-4">Passenger</th>
                        <th className="py-2.5 px-3">Contact</th>
                        <th className="py-2.5 px-3">City</th>
                        <th className="py-2.5 px-3">Trips</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredPassengers.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-[#092766] dark:text-white">{p.name}</div>
                            <div className="text-[11px] text-slate-400">Joined {p.joinedDate}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div>{p.email}</div>
                            <div className="text-[11px] font-mono-tabular text-slate-400">{p.phone}</div>
                          </td>
                          <td className="py-2.5 px-3">{p.city}</td>
                          <td className="py-2.5 px-3 font-mono-tabular font-semibold">{p.tripsCount}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                                p.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                const nextStatus = p.status === 'Active' ? 'Suspended' : 'Active';
                                commitStore((prev) => ({
                                  ...prev,
                                  passengers: prev.passengers.map((item) =>
                                    item.id === p.id ? { ...item, status: nextStatus } : item
                                  ),
                                  activities: prependActivity(
                                    prev,
                                    `${nextStatus} passenger ${p.name}`,
                                    `यात्री स्थिति अपडेट: ${p.name} (${nextStatus})`,
                                    nextStatus === 'Active' ? 'green' : 'amber'
                                  ),
                                }));
                                notifyUser(`${p.name} marked ${nextStatus}.`);
                              }}
                              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {p.status === 'Active' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                commitStore((prev) => ({
                                  ...prev,
                                  passengers: prev.passengers.filter((item) => item.id !== p.id),
                                }));
                                notifyUser(`Removed ${p.name}.`, 'warning');
                              }}
                              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              aria-label={`Remove ${p.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

          {/* ===================== 3. BUS OWNERS / OPERATORS ===================== */}
          {section === 'bus-owners' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'बस मालिक व ऑपरेटर' : 'Bus Owners & Operators'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'फ्लीट ऑपरेटरों को स्वीकृत, निलंबित या नया पंजीकृत करें।'
                      : 'Approve pending travel partners, review fleet sizes, or onboard new operators.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['All', 'Approved', 'Pending', 'Suspended'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOwnerFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        ownerFilter === f
                          ? 'bg-[#1769df] text-white border-[#1769df]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
{/* TEMPORARY EXISTING OPERATOR MIGRATION */}
<div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-slate-900 p-4 space-y-3">
  <div>
    <h3 className="text-base font-bold text-slate-800 dark:text-white">
      Existing Operator Company Migration
    </h3>
    <p className="text-xs text-slate-600 dark:text-slate-400">
      Link an already-approved Operator account to its company record.
    </p>
  </div>

  <input
    type="text"
    value={operatorMigrationUid}
    onChange={(e) => setOperatorMigrationUid(e.target.value)}
    placeholder="Enter Operator Firebase UID"
    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
  />

  <button
    type="button"
    onClick={handleProvisionOperatorCompany}
    disabled={!operatorMigrationUid.trim() || operatorMigrationLoading}
    className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
  >
    {operatorMigrationLoading ? 'Provisioning...' : 'Provision Operator Company'}
  </button>

  {operatorMigrationResult && (
    <p className="text-sm text-slate-700 dark:text-slate-300">
      {operatorMigrationResult}
    </p>
  )}
</div>
{/* REAL FIREBASE REGISTRATION APPLICATIONS */}
<div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-slate-900 p-4 space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h3 className="text-base font-bold text-[#092766] dark:text-white">
        Firebase Registration Applications
      </h3>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Real Driver and Operator applications awaiting Admin approval.
      </p>
    </div>

    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
      {firebaseApplications.length} Pending
    </span>
  </div>

  {applicationsLoading && (
    <p className="text-sm text-slate-500">
      Loading Firebase applications...
    </p>
  )}

  {applicationsError && (
    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300">
      {applicationsError}
    </div>
  )}

  {!applicationsLoading &&
    !applicationsError &&
    firebaseApplications.length === 0 && (
      <div className="p-4 rounded-lg bg-white dark:bg-slate-800 text-sm text-slate-500 dark:text-slate-400 text-center">
        No pending Firebase applications.
      </div>
    )}

  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
    {firebaseApplications.map((user) => (
      <div
        key={user.uid}
        className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="font-bold text-sm text-[#092766] dark:text-white">
              {user.name || 'Unnamed applicant'}
            </h4>
            <p className="text-xs text-slate-500">
              {user.role} Application
            </p>
          </div>

          <span className="px-2 py-1 rounded-md bg-amber-100 text-amber-800 text-xs font-semibold">
            Pending
          </span>
        </div>

        <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
          <p>
            <strong>Company:</strong>{' '}
            {user.companyName || 'Company information missing'}
          </p>
          <p>
            <strong>Email:</strong> {user.email}
          </p>
          <p>
            <strong>Phone:</strong> {user.phone || 'Not provided'}
          </p>
          <p>
            <strong>Applied:</strong>{' '}
            {user.createdAt
              ? new Date(user.createdAt).toLocaleString()
              : 'Date unavailable'}
          </p>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            disabled={
              applicationActionUid !== null ||
              !user.companyName.trim()
            }
            onClick={() => handleApproveFirebaseApplication(user.uid)}
            className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {applicationActionUid === user.uid
              ? 'Processing...'
              : 'Approve'}
          </button>

          <button
            type="button"
            disabled={applicationActionUid !== null}
            onClick={() => handleRejectFirebaseApplication(user.uid)}
            className="flex-1 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Reject
          </button>
        </div>
      </div>
    ))}
  </div>
</div>

              <form
                onSubmit={handleAddOwner}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder={hi ? 'ट्रैवल्स / कंपनी नाम' : 'Company / Travels Name'}
                  value={newOwner.companyName}
                  onChange={(e) => setNewOwner((o) => ({ ...o, companyName: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={hi ? 'मालिक का नाम' : 'Owner Name'}
                  value={newOwner.ownerName}
                  onChange={(e) => setNewOwner((o) => ({ ...o, ownerName: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={newOwner.email}
                  onChange={(e) => setNewOwner((o) => ({ ...o, email: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone"
                  value={newOwner.phone}
                  onChange={(e) => setNewOwner((o) => ({ ...o, phone: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Fleet Size"
                  value={newOwner.fleetSize}
                  onChange={(e) => setNewOwner((o) => ({ ...o, fleetSize: Number(e.target.value) }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'ऑपरेटर जोड़ें' : 'Add Operator'}</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredOwners.map((owner) => (
                  <div
                    key={owner.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[#092766] dark:text-white">
                          {owner.companyName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {owner.ownerName} · {owner.city}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                          owner.status === 'Approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                            : owner.status === 'Pending'
                              ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                        }`}
                      >
                        {owner.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span>{owner.email}</span>
                      <span className="font-mono-tabular font-semibold">{owner.fleetSize} Buses</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {owner.status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            commitStore((prev) => ({
                              ...prev,
                              busOwners: prev.busOwners.map((o) =>
                                o.id === owner.id ? { ...o, status: 'Approved' } : o
                              ),
                              activities: prependActivity(
                                prev,
                                `Operator approved: ${owner.companyName}`,
                                `ऑपरेटर स्वीकृत: ${owner.companyName}`,
                                'green'
                              ),
                            }));
                            notifyUser(`Operator approved: ${owner.companyName}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {owner.status !== 'Suspended' && (
                        <button
                          type="button"
                          onClick={() => {
                            commitStore((prev) => ({
                              ...prev,
                              busOwners: prev.busOwners.map((o) =>
                                o.id === owner.id ? { ...o, status: 'Suspended' } : o
                              ),
                              activities: prependActivity(
                                prev,
                                `Suspended operator: ${owner.companyName}`,
                                `ऑपरेटर निलंबित: ${owner.companyName}`,
                                'red'
                              ),
                            }));
                            notifyUser(`Suspended ${owner.companyName}`, 'warning');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          commitStore((prev) => ({
                            ...prev,
                            busOwners: prev.busOwners.filter((o) => o.id !== owner.id),
                          }));
                          notifyUser(`Removed ${owner.companyName}`, 'warning');
                        }}
                        className="ml-auto p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        aria-label={`Delete ${owner.companyName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 4. REGISTERED BUSES ===================== */}
          {section === 'registered-buses' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'पंजीकृत बसें' : 'Registered Buses'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'नई बस पंजीकृत करें और लाइव मानचित्र बेड़े से जोड़ें।'
                      : 'Register new coaches into the live map fleet and manage operating statuses.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['All', 'On Trip', 'Idle', 'Delayed', 'Maintenance'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setBusStatusFilter(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        busStatusFilter === s
                          ? 'bg-[#1769df] text-white border-[#1769df]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleRegisterBus}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder={hi ? 'बस नं. (JH-01-XX-1234)' : 'Bus No. (JH-01-XX-1234)'}
                  value={newBus.number}
                  onChange={(e) => setNewBus((b) => ({ ...b, number: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular uppercase"
                />
                <input
                  type="text"
                  required
                  placeholder={hi ? 'चालक का नाम' : 'Driver Name'}
                  value={newBus.driverName}
                  onChange={(e) => setNewBus((b) => ({ ...b, driverName: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  placeholder={hi ? 'मार्ग (Ranchi → Dhanbad)' : 'Route (Ranchi → Dhanbad)'}
                  value={newBus.route}
                  onChange={(e) => setNewBus((b) => ({ ...b, route: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  placeholder={hi ? 'ऑपरेटर कंपनी' : 'Operator Company'}
                  value={newBus.ownerCompany}
                  onChange={(e) => setNewBus((b) => ({ ...b, ownerCompany: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="number"
                  min={16}
                  max={80}
                  placeholder="Capacity"
                  value={newBus.capacity}
                  onChange={(e) => setNewBus((b) => ({ ...b, capacity: Number(e.target.value) }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'बस पंजीकृत करें' : 'Register Bus'}</span>
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={hi ? 'बस नंबर, चालक या मार्ग से खोजें...' : 'Search by bus number, driver, or route...'}
                    value={busSearch}
                    onChange={(e) => setBusSearch(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                        <th className="py-2.5 px-4">Bus No.</th>
                        <th className="py-2.5 px-3">Driver</th>
                        <th className="py-2.5 px-3">Route</th>
                        <th className="py-2.5 px-3">Operator</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredBuses.map((bus) => (
                        <tr key={bus.number}>
                          <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white whitespace-nowrap">
                            {bus.number}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{bus.driverName}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{bus.route}</td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {bus.ownerCompany}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <select
                              value={bus.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as AdminFleetBus['status'];
                                commitStore((prev) => ({
                                  ...prev,
                                  buses: prev.buses.map((b) =>
                                    b.number === bus.number ? { ...b, status: nextStatus } : b
                                  ),
                                  activities: prependActivity(
                                    prev,
                                    `Updated ${bus.number} status to ${nextStatus}`,
                                    `बस ${bus.number} की स्थिति ${nextStatus} की गई`,
                                    nextStatus === 'On Trip' ? 'green' : 'amber'
                                  ),
                                }));
                              }}
                              className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${statusBadgeClass(
                                bus.status
                              )}`}
                            >
                              <option value="On Trip">On Trip</option>
                              <option value="Idle">Idle</option>
                              <option value="Delayed">Delayed</option>
                              <option value="Maintenance">Maintenance</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => handleOpenFullMap(bus.number)}
                              className="px-2.5 py-1 rounded-md bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold"
                            >
                              Track
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                commitStore((prev) => ({
                                  ...prev,
                                  buses: prev.buses.filter((b) => b.number !== bus.number),
                                }));
                                notifyUser(`Removed ${bus.number}.`, 'warning');
                              }}
                              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              aria-label={`Delete ${bus.number}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

          {/* ===================== 5. MANAGE ROUTES ===================== */}
          {section === 'manage-routes' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'मार्ग प्रबंधन' : 'Manage Routes'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'अंतर-शहर मार्ग जोड़ें, किराया तय करें या मार्ग सक्रिय/निष्क्रिय करें।'
                    : 'Configure intercity bus corridors, distances, stops count, and standard fares.'}
                </p>
              </div>

              <form
                onSubmit={handleAddRoute}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
              >
                <input
                  type="text"
                  placeholder="Code (JH-106)"
                  value={newRoute.code}
                  onChange={(e) => setNewRoute((r) => ({ ...r, code: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular uppercase"
                />
                <input
                  type="text"
                  required
                  placeholder={hi ? 'प्रारंभ शहर' : 'Origin City'}
                  value={newRoute.origin}
                  onChange={(e) => setNewRoute((r) => ({ ...r, origin: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={hi ? 'गंतव्य शहर' : 'Destination City'}
                  value={newRoute.destination}
                  onChange={(e) => setNewRoute((r) => ({ ...r, destination: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="number"
                  min={10}
                  placeholder="Distance (km)"
                  value={newRoute.distanceKm}
                  onChange={(e) => setNewRoute((r) => ({ ...r, distanceKm: Number(e.target.value) }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <input
                  type="number"
                  min={20}
                  placeholder="Fare (₹)"
                  value={newRoute.fare}
                  onChange={(e) => setNewRoute((r) => ({ ...r, fare: Number(e.target.value) }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'मार्ग जोड़ें' : 'Add Route'}</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {store.routes.map((rt) => (
                  <div
                    key={rt.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-[#1769df] dark:text-[#79aaff] font-mono-tabular text-xs font-bold">
                        {rt.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          rt.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {rt.isActive ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-[#092766] dark:text-white">{rt.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {rt.origin} → {rt.destination} · {rt.stopsCount} Stops
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono-tabular pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span>{rt.distanceKm} km</span>
                      <span className="font-bold text-[#092766] dark:text-white">₹{rt.fare}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            routes: prev.routes.map((r) =>
                              r.id === rt.id ? { ...r, isActive: !r.isActive } : r
                            ),
                          }))
                        }
                        className="px-3 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {rt.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            routes: prev.routes.filter((r) => r.id !== rt.id),
                          }))
                        }
                        className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        aria-label={`Delete ${rt.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 6. ACTIVE TRIPS ===================== */}
          {section === 'active-trips' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'सक्रिय यात्राएँ व लाइव मॉनिटर' : 'Active Trips Monitor'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'प्रत्येक लाइव बस की रीयल-टाइम स्थिति और जीपीएस ट्रैक देखें।'
                      : 'Monitor live telemetry across all active buses and focus any coach on the map.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenFullMap()}
                  className="px-3.5 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{hi ? 'पूर्ण स्क्रीन मैप' : 'Open Full Screen Map'}</span>
                </button>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="h-72 sm:h-80 w-full">
                  <InteractiveMap compact />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {buses.map((simBus) => {
                  const r = routes.find((rt) => rt.id === simBus.routeId);
                  return (
                    <div
                      key={simBus.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular font-bold text-sm text-[#092766] dark:text-white">
                          {simBus.number}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                          {simBus.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        {r?.code} · {r?.name || simBus.busName}
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        <span>{simBus.speedKmh} km/h</span>
                        <span>ETA {simBus.etaToNextStopMin} min</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => selectBusByNumber(simBus.number)}
                          className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {hi ? 'यहाँ फ़ोकस करें' : 'Focus Map'}
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToBusOnMap(simBus.number)}
                          className="flex-1 py-1.5 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold"
                        >
                          {hi ? 'पूर्ण मैप' : 'Full Map'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===================== 7. DRIVER DETAILS ===================== */}
          {section === 'drivers' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'चालक विवरण' : 'Driver Details'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'लाइसेंस सत्यापन, बस असाइनमेंट और ड्यूटी स्थिति प्रबंधित करें।'
                    : 'Manage verified commercial driver licenses, bus assignments, and active duty status.'}
                </p>
              </div>

              <form
                onSubmit={handleAddDriver}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Driver Name"
                  value={newDriver.name}
                  onChange={(e) => setNewDriver((d) => ({ ...d, name: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={newDriver.phone}
                  onChange={(e) => setNewDriver((d) => ({ ...d, phone: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="License No. (JH01-...)"
                  value={newDriver.license}
                  onChange={(e) => setNewDriver((d) => ({ ...d, license: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular uppercase"
                />
                <select
                  value={newDriver.assignedBus}
                  onChange={(e) => setNewDriver((d) => ({ ...d, assignedBus: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                >
                  {store.buses.map((b) => (
                    <option key={b.number} value={b.number}>
                      {b.number}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'चालक जोड़ें' : 'Add Driver'}</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {store.drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-[#092766] dark:text-white">{drv.name}</h3>
                        <p className="text-xs font-mono-tabular text-slate-500">{drv.license}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                        {drv.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
                      <span>Bus: <strong className="font-mono-tabular">{drv.assignedBus}</strong></span>
                      <span>{drv.experienceYrs} yrs exp</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <a
                        href={`tel:${drv.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 text-[#1769df] dark:text-[#79aaff] font-semibold hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{drv.phone}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            drivers: prev.drivers.filter((d) => d.id !== drv.id),
                          }))
                        }
                        className="text-rose-500 hover:text-rose-600"
                        aria-label={`Remove ${drv.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 8. CONDUCTOR DETAILS ===================== */}
          {section === 'conductors' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'कंडक्टर विवरण व हैंडओवर सूची' : 'Conductor Details & Handover Roster'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'कम बैटरी ऑटो-हैंडओवर बैकअप के लिए कंडक्टर संपर्क प्रबंधित करें।'
                    : 'Manage onboard conductors paired with automatic low-battery driver GPS handover.'}
                </p>
              </div>

              <form
                onSubmit={handleAddConductor}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Conductor Name"
                  value={newConductor.name}
                  onChange={(e) => setNewConductor((c) => ({ ...c, name: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={newConductor.phone}
                  onChange={(e) => setNewConductor((c) => ({ ...c, phone: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <select
                  value={newConductor.assignedBus}
                  onChange={(e) => setNewConductor((c) => ({ ...c, assignedBus: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                >
                  {store.buses.map((b) => (
                    <option key={b.number} value={b.number}>
                      {b.number}
                    </option>
                  ))}
                </select>
                <select
                  value={newConductor.shift}
                  onChange={(e) =>
                    setNewConductor((c) => ({ ...c, shift: e.target.value as 'Morning' | 'Evening' }))
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                >
                  <option value="Morning">Morning Shift</option>
                  <option value="Evening">Evening Shift</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'कंडक्टर जोड़ें' : 'Add Conductor'}</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {store.conductors.map((con) => (
                  <div
                    key={con.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-sm text-[#092766] dark:text-white">{con.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Bus <strong className="font-mono-tabular">{con.assignedBus}</strong> · {con.shift} Shift
                      </div>
                      <div className="text-xs font-mono-tabular text-[#1769df] dark:text-[#79aaff]">
                        {con.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            conductors: prev.conductors.map((item) =>
                              item.id === con.id
                                ? { ...item, handoverReady: !item.handoverReady }
                                : item
                            ),
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                          con.handoverReady
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                        }`}
                      >
                        {con.handoverReady ? 'Handover Ready' : 'Standby'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            conductors: prev.conductors.filter((item) => item.id !== con.id),
                          }))
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        aria-label={`Remove ${con.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 9. COMPLAINTS ===================== */}
          {section === 'complaints' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'यात्री शिकायतें' : 'Passenger Complaints'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'खुली शिकायतों की समीक्षा करें, जवाब भेजें और समाधान दर्ज करें।'
                      : 'Investigate delay or GPS reports, send official replies, and resolve tickets.'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['All', 'Open', 'In Review', 'Resolved'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setComplaintFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        complaintFilter === st
                          ? 'bg-[#1769df] text-white border-[#1769df]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredComplaints.map((cmp) => (
                  <div
                    key={cmp.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#092766] dark:text-white">
                            {cmp.subject}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono-tabular text-[11px] font-semibold">
                            {cmp.busNumber}
                          </span>
                          <span className="text-[11px] text-slate-400">{cmp.category}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {cmp.description}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Submitted by {cmp.passengerName} · {cmp.createdAt}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${
                          cmp.status === 'Resolved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                            : cmp.status === 'In Review'
                              ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                        }`}
                      >
                        {cmp.status}
                      </span>
                    </div>

                    {cmp.adminReply && (
                      <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200">
                        <strong>Admin Resolution:</strong> {cmp.adminReply}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        placeholder={hi ? 'समाधान नोट लिखें...' : 'Write admin resolution note...'}
                        value={replyDrafts[cmp.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [cmp.id]: e.target.value }))
                        }
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const reply =
                            (replyDrafts[cmp.id] || '').trim() ||
                            'Dispatched fleet supervisor and verified live GPS telemetry.';
                          commitStore((prev) => ({
                            ...prev,
                            complaints: prev.complaints.map((c) =>
                              c.id === cmp.id ? { ...c, status: 'Resolved', adminReply: reply } : c
                            ),
                            activities: prependActivity(
                              prev,
                              `Resolved complaint on ${cmp.busNumber}`,
                              `${cmp.busNumber} की शिकायत का समाधान किया गया`,
                              'green'
                            ),
                          }));
                          notifyUser(`Marked complaint on ${cmp.busNumber} as Resolved.`);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Resolve
                      </button>
                      {cmp.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() =>
                            commitStore((prev) => ({
                              ...prev,
                              complaints: prev.complaints.map((c) =>
                                c.id === cmp.id ? { ...c, status: 'In Review' } : c
                              ),
                            }))
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Mark In Review
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 10. PLATFORM ANALYTICS ===================== */}
          {section === 'analytics' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'प्लेटफ़ॉर्म विश्लेषण व रिपोर्ट' : 'Platform Analytics & Reports'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'यात्रा, यात्री वृद्धि और मार्ग उपयोगिता रिपोर्ट डाउनलोड करें।'
                      : 'Inspect platform growth trends across trips, passengers, and active fleet capacity.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={analyticsRange}
                    onChange={(e) => setAnalyticsRange(e.target.value as AnalyticsRange)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  >
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                    <option value="quarter">This Quarter</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{hi ? 'CSV डाउनलोड' : 'Export CSV'}</span>
                  </button>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {renderAnalyticsChart(true)}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="font-bold text-sm text-[#092766] dark:text-white">
                    {hi ? 'शीर्ष व्यस्त मार्ग' : 'Top Corridor Utilization'}
                  </h3>
                  {store.routes.slice(0, 4).map((rt, idx) => {
                    const pct = [92, 84, 76, 68][idx] || 65;
                    return (
                      <div key={rt.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">{rt.name}</span>
                          <span className="font-mono-tabular font-bold text-[#1769df]">{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#1769df]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-xs text-slate-500">On-Time Punctuality</div>
                    <div className="text-2xl font-bold font-mono-tabular text-emerald-600 mt-1">
                      94.8%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-xs text-slate-500">GPS Signal Uptime</div>
                    <div className="text-2xl font-bold font-mono-tabular text-[#1769df] mt-1">
                      99.2%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-xs text-slate-500">Active Routes</div>
                    <div className="text-2xl font-bold font-mono-tabular text-[#092766] dark:text-white mt-1">
                      {store.routes.filter((r) => r.isActive).length}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-xs text-slate-500">Resolved Tickets</div>
                    <div className="text-2xl font-bold font-mono-tabular text-violet-600 mt-1">
                      {store.complaints.filter((c) => c.status === 'Resolved').length}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== 11. NOTIFICATIONS ===================== */}
          {section === 'notifications' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'प्लेटफ़ॉर्म सूचनाएँ' : 'Platform Notifications'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'अलर्ट की समीक्षा करें और ऑपरेटरों व यात्रियों को नई सूचना प्रसारित करें।'
                      : 'Review fleet warnings and broadcast real-time system notices.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    commitStore((prev) => ({
                      ...prev,
                      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {hi ? 'सभी पठित चिह्नित करें' : 'Mark All Read'}
                </button>
              </div>

              <form
                onSubmit={handleBroadcastNotification}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder={hi ? 'नई प्लेटफ़ॉर्म सूचना लिखें...' : 'Broadcast platform alert message...'}
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <select
                  value={broadcastSeverity}
                  onChange={(e) =>
                    setBroadcastSeverity(e.target.value as 'info' | 'warning' | 'success')
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="success">Success</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{hi ? 'प्रसारित करें' : 'Send Alert'}</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {(['All', 'Unread', 'warning', 'info', 'success'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNotifFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border capitalize ${
                      notifFilter === f
                        ? 'bg-[#1769df] text-white border-[#1769df]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredNotifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      n.read
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-75'
                        : 'bg-blue-50/40 dark:bg-slate-900 border-[#1769df]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {n.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      ) : n.severity === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Info className="w-4 h-4 text-[#1769df] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[#092766] dark:text-white truncate">
                          {hi ? n.titleHi : n.title}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-400">
                          {n.timeLabel}
                        </div>
                      </div>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() =>
                          commitStore((prev) => ({
                            ...prev,
                            notifications: prev.notifications.map((item) =>
                              item.id === n.id ? { ...item, read: true } : item
                            ),
                          }))
                        }
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold shrink-0"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== 12. MANAGE SCHEDULES ===================== */}
          {section === 'schedules' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'समय-सारणी प्रबंधन' : 'Manage Schedules'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'बस प्रस्थान व आगमन समय-सारणी जोड़ें और लाइव मैप से सिंक करें।'
                    : 'Schedule intercity departures, arrivals, and headway frequencies.'}
                </p>
              </div>

              <form
                onSubmit={handleAddSchedule}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
              >
                <select
                  value={newSchedule.busNumber}
                  onChange={(e) => setNewSchedule((s) => ({ ...s, busNumber: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                >
                  {store.buses.map((b) => (
                    <option key={b.number} value={b.number}>
                      {b.number}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="From City"
                  value={newSchedule.from}
                  onChange={(e) => setNewSchedule((s) => ({ ...s, from: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="To City"
                  value={newSchedule.to}
                  onChange={(e) => setNewSchedule((s) => ({ ...s, to: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
                />
                <input
                  type="time"
                  value={newSchedule.departure}
                  onChange={(e) => setNewSchedule((s) => ({ ...s, departure: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <input
                  type="time"
                  value={newSchedule.arrival}
                  onChange={(e) => setNewSchedule((s) => ({ ...s, arrival: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{hi ? 'शेड्यूल जोड़ें' : 'Add Schedule'}</span>
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                        <th className="py-2.5 px-4">Bus No.</th>
                        <th className="py-2.5 px-3">Corridor</th>
                        <th className="py-2.5 px-3">Departure</th>
                        <th className="py-2.5 px-3">Arrival</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {store.schedules.map((sch) => (
                        <tr key={sch.id}>
                          <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white">
                            {sch.busNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            {sch.from} → {sch.to}
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular">{sch.departure}</td>
                          <td className="py-2.5 px-3 font-mono-tabular">{sch.arrival}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                sch.isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {sch.isActive ? 'Active' : 'Paused'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                commitStore((prev) => ({
                                  ...prev,
                                  schedules: prev.schedules.map((item) =>
                                    item.id === sch.id
                                      ? { ...item, isActive: !item.isActive }
                                      : item
                                  ),
                                }))
                              }
                              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            >
                              {sch.isActive ? 'Pause' : 'Resume'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitStore((prev) => ({
                                  ...prev,
                                  schedules: prev.schedules.filter((item) => item.id !== sch.id),
                                }))
                              }
                              className="p-1.5 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              aria-label="Delete schedule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

          {/* ===================== 13. TRIP HISTORY ===================== */}
          {section === 'trip-history' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                    {hi ? 'यात्रा इतिहास' : 'Trip History'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? 'पूर्ण, चल रही और विलंबित यात्राओं का रिकॉर्ड देखें।'
                      : 'Audit completed driver journeys, active coaches, and passenger loads.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['All', 'Ongoing', 'Completed', 'Delayed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setHistoryFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        historyFilter === f
                          ? 'bg-[#1769df] text-white border-[#1769df]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3 py-1.5 rounded-lg bg-[#0f2544] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search trip by bus, route, or driver..."
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                        <th className="py-2.5 px-4">Bus No.</th>
                        <th className="py-2.5 px-3">Route</th>
                        <th className="py-2.5 px-3">Driver</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Duration</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredHistory.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 px-4 font-mono-tabular font-bold text-[#092766] dark:text-white whitespace-nowrap">
                            {item.busNumber}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{item.route}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{item.driverName}</td>
                          <td className="py-2.5 px-3 font-mono-tabular whitespace-nowrap">{item.date}</td>
                          <td className="py-2.5 px-3 font-mono-tabular whitespace-nowrap">
                            {item.durationLabel}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                                item.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                  : item.status === 'Delayed'
                                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                                    : 'bg-blue-50 text-[#1769df] border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ===================== 14. SETTINGS ===================== */}
          {section === 'settings' && (
            <div className="space-y-5 max-w-3xl">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'प्लेटफ़ॉर्म सेटिंग्स' : 'Platform Settings'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'अलर्ट थ्रेशोल्ड, ऑपरेटर स्वीकृति और सिस्टम रखरखाव मोड नियंत्रित करें।'
                    : 'Configure global alert thresholds, operator onboarding, and live system status.'}
                </p>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="space-y-1 text-xs font-semibold">
                    <span>Platform Name</span>
                    <input
                      type="text"
                      value={store.settings.platformName}
                      onChange={(e) =>
                        commitStore((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, platformName: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold">
                    <span>Dispatch Support Helpline</span>
                    <input
                      type="text"
                      value={store.settings.supportPhone}
                      onChange={(e) =>
                        commitStore((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, supportPhone: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-normal font-mono-tabular"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-semibold max-w-xs">
                  <span>Delay Alert Threshold (minutes)</span>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={store.settings.delayAlertMin}
                    onChange={(e) =>
                      commitStore((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          delayAlertMin: Math.max(5, Number(e.target.value) || 15),
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-tabular font-normal"
                  />
                </label>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <div className="text-sm font-semibold text-[#092766] dark:text-white">
                        Auto-Approve Verified Operators
                      </div>
                      <div className="text-xs text-slate-500">
                        Skip manual verification when adding new bus owner fleets
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={store.settings.autoApproveOperators}
                      onChange={(e) =>
                        commitStore((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, autoApproveOperators: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-[#1769df]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <div className="text-sm font-semibold text-[#092766] dark:text-white">
                        Platform Maintenance Mode
                      </div>
                      <div className="text-xs text-slate-500">
                        Switches the System Status widget to Maintenance Mode
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={store.settings.maintenanceMode}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        commitStore((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, maintenanceMode: enabled },
                          activities: prependActivity(
                            prev,
                            enabled ? 'Enabled Maintenance Mode' : 'Restored All Systems Online',
                            enabled ? 'रखरखाव मोड सक्रिय किया गया' : 'सभी सिस्टम पुनः ऑनलाइन',
                            enabled ? 'amber' : 'green'
                          ),
                        }));
                        notifyUser(
                          enabled ? 'Maintenance Mode enabled.' : 'All Systems Online restored.'
                        );
                      }}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => notifyUser(hi ? 'सेटिंग्स सहेजी गईं।' : 'Platform settings saved.')}
                    className="px-4 py-2 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-xs font-semibold"
                  >
                    {hi ? 'सेटिंग्स सहेजें' : 'Save Settings'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fresh = createStarterAdminData();
                      setStore(fresh);
                      localStorage.setItem(storageKey, JSON.stringify(fresh));
                      notifyUser(hi ? 'डेमो डेटा रीसेट हो गया।' : 'Admin demo data reset.');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    {hi ? 'डेटा रीसेट करें' : 'Reset Demo Data'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===================== 15. ACTIVITY LOGS ===================== */}
          {section === 'activity-logs' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#092766] dark:text-white">
                  {hi ? 'गतिविधि लॉग' : 'Activity Logs'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hi
                    ? 'प्रशासनिक कार्यों और प्लेटफ़ॉर्म घटनाओं का पूरा ऑडिट लॉग।'
                    : 'Chronological audit trail of administrative approvals, fleet registrations, and alerts.'}
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filter activity logs..."
                    value={activitySearch}
                    onChange={(e) => setActivitySearch(e.target.value)}
                    className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                  />
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredActivities.map((act) => (
                    <div
                      key={act.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            act.tone === 'amber'
                              ? 'bg-amber-500'
                              : act.tone === 'red'
                                ? 'bg-rose-500'
                                : act.tone === 'green'
                                  ? 'bg-emerald-500'
                                  : 'bg-[#1769df]'
                          }`}
                        />
                        <span className="text-slate-700 dark:text-slate-200">
                          {hi ? act.textHi : act.text}
                        </span>
                      </div>
                      <span className="text-xs font-mono-tabular text-slate-400 shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {act.timeLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
