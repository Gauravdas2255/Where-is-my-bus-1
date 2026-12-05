export type Language = 'en' | 'hi';
export type Theme = 'light' | 'dark';
export type PageView = 'map' | 'home' | 'services' | 'about' | 'workspace' | 'auth';
export type UserRole = 'Passenger' | 'Driver' | 'Conductor' | 'Operator' | 'Admin';
export type CityId = 'jharkhand';

export interface StopLocation {
  id: string;
  cityId: CityId;
  name: string;
  nameHi: string;
  code: string;
  lat: number;
  lng: number;
  landmark: string;
  landmarkHi: string;
}

export interface BusRoute {
  id: string;
  cityId: CityId;
  code: string;
  name: string;
  nameHi: string;
  color: string;
  stopIds: string[];
  /** Detailed [lat, lng] polyline path passing through each stop in order */
  path: [number, number][];
  headwayMinutes: number;
  farePerSegment: number;
  firstBus: string;
  lastBus: string;
  isOperatorAdded?: boolean;
}

export interface SimulatedBus {
  id: string;
  busName: string;
  busNameHi: string;
  number: string;
  routeId: string;
  cityId: CityId;
  /** Normalized progress along route path in [0, 1] */
  progress: number;
  /** 1 = forward along stopIds, -1 = return trip */
  direction: 1 | -1;
  /** Speed factor in normalized route units per second */
  speedPerSec: number;
  lat: number;
  lng: number;
  headingDeg: number;
  speedKmh: number;
  nextStopId: string;
  etaToNextStopMin: number;
  occupancy: 'Seats Available' | 'Moderate' | 'Crowded';
  status: 'On Time' | 'At Stop' | 'Live GPS';
  lastUpdatedAt: number;
  isDriverLive?: boolean;
}

export interface Account {
  uid: string;
  name: string;
  email: string;
  phone: string;
  phoneDigits: string;
  role: UserRole;
  companyName?: string;
}

export interface OperatorBus {
  id?: string;
  number: string;
  route: string;
  capacity: number;
  isActive: boolean;
  driverUid?: string;
  driverName?: string;
  driverPhone?: string;
  status?: 'On Trip' | 'Idle' | 'Delayed' | 'Maintenance';
  busType?: string;
}


export interface OperatorDriver {
  name: string;
  phone: string;
  phoneDigits: string;
  license: string;
  assignedBusNumber?: string;
}

export interface OperatorSchedule {
  id: string;
  busNumber: string;
  from: string;
  to: string;
  departure: string;
  reachTime?: string;
  routeId?: string;
  destinationArrival?: string;
  frequency: number;
  driverPhone: string;
  isActive: boolean;
}

export interface OperatorRoute {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  stopsCount: number;
  distanceKm: number;
  fare: number;
  color: string;
  isActive: boolean;
}

export interface OperatorActivity {
  id: string;
  text: string;
  textHi?: string;
  timeLabel: string;
  timestamp: number;
  type: 'trip' | 'arrival' | 'idle' | 'register' | 'route' | 'schedule';
}

export interface OperatorNotification {
  id: string;
  title: string;
  titleHi?: string;
  subtitle: string;
  subtitleHi?: string;
  timeLabel: string;
  severity: 'warning' | 'info' | 'success';
  read: boolean;
  busNumber?: string;
}

export interface OperatorSettings {
  delayAlertMin: number;
  offlineAlertMin: number;
  autoSyncMap: boolean;
  dispatchPhone: string;
}

export interface OperatorData {
  companyName: string;
  buses: OperatorBus[];
  drivers: OperatorDriver[];
  schedules: OperatorSchedule[];
  routes?: OperatorRoute[];
  activities?: OperatorActivity[];
  notifications?: OperatorNotification[];
  settings?: OperatorSettings;
}

export interface DriverTrip {
  busNumber: string;
  startedAt: number;
  endedAt?: number;
}
