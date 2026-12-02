import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  Polyline,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Crosshair,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CITIES } from '../data/transitData';
import { t } from '../i18n/translations';
import { BusRoute, CityId, SimulatedBus, StopLocation } from '../types/transit';

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  (typeof process !== 'undefined' ? process.env?.GOOGLE_MAPS_API_KEY : '') ||
  '';
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000';

async function fetchPassengerLiveTrips(): Promise<PassengerLiveTrip[]> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please log in to view live buses.');
  }

  const token = await user.getIdToken();

  const response = await fetch(`${API_BASE_URL}/api/passenger/live-trips`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Live trips request failed (${response.status}).`);
  }

  return Array.isArray(data.trips) ? data.trips : [];
}
interface LatLngPoint {
  lat: number;
  lng: number;
}
type PassengerLiveTrip = {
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
};

interface CameraCommand {
  type: 'fitAll' | 'panToUser' | 'zoomIn' | 'zoomOut';
  coords?: LatLngPoint;
  nonce: number;
}

interface TransitMapCanvasProps {
  cityId: CityId;
  theme: 'light' | 'dark';
  language: 'en' | 'hi';
  cityStops: StopLocation[];
  cityRoutes: BusRoute[];
  cityBuses: SimulatedBus[];
  liveTrips: PassengerLiveTrip[];
  routesById: Record<string, BusRoute>;
  selectedRouteId: string | null;
  selectedStopId: string | null;
  selectedBusId: string | null;
  originStopId: string | null;
  destinationStopId: string | null;
  followSelectedBus: boolean;
  userLocation: LatLngPoint | null;
  cameraCommand: CameraCommand | null;
  onSelectRoute: (routeId: string) => void;
  onSelectStop: (stopId: string) => void;
  onSelectBus: (bus: SimulatedBus) => void;
}

const MapCameraSync: React.FC<{
  cityId: CityId;
  cityRoutes: BusRoute[];
  cityBuses: SimulatedBus[];
  selectedRouteId: string | null;
  selectedBusId: string | null;
  followSelectedBus: boolean;
  cameraCommand: CameraCommand | null;
}> = ({
  cityId,
  cityRoutes,
  cityBuses,
  selectedRouteId,
  selectedBusId,
  followSelectedBus,
  cameraCommand,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const prevCityRef = useRef<CityId>(cityId);
  const prevSelectedRouteRef = useRef<string | null>(selectedRouteId);

  const fitCoords = useCallback(
    (coords: [number, number][], maxZoom: number) => {
      if (!map || !coreLib || coords.length === 0) return;
      const bounds = new coreLib.LatLngBounds();
      coords.forEach(([lat, lng]) => bounds.extend({ lat, lng }));
      map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
      const currentZoom = map.getZoom();
      if (typeof currentZoom === 'number' && currentZoom > maxZoom) {
        map.setZoom(maxZoom);
      }
    },
    [map, coreLib]
  );

  // Pan to city center when cityId changes
  useEffect(() => {
    if (!map) return;
    const meta = CITIES[cityId];
    if (prevCityRef.current !== cityId) {
      prevCityRef.current = cityId;
      map.panTo({ lat: meta.center[0], lng: meta.center[1] });
      map.setZoom(meta.zoom);
    }
  }, [map, cityId]);

  // Fit bounds when selectedRouteId changes
  useEffect(() => {
    if (!map || !coreLib) return;
    if (prevSelectedRouteRef.current !== selectedRouteId) {
      prevSelectedRouteRef.current = selectedRouteId;
      if (selectedRouteId && !followSelectedBus) {
        const activeRoute = cityRoutes.find((r) => r.id === selectedRouteId);
        if (activeRoute && activeRoute.path.length > 0) {
          fitCoords(activeRoute.path, 14);
        }
      }
    }
  }, [map, coreLib, selectedRouteId, cityRoutes, followSelectedBus, fitCoords]);

  const prevFollowRef = useRef<boolean>(false);
  const prevTrackedBusRef = useRef<string | null>(null);

  // Follow selected live bus smoothly and zoom in when tracking starts
  useEffect(() => {
    if (!map || !followSelectedBus || !selectedBusId) {
      prevFollowRef.current = false;
      prevTrackedBusRef.current = null;
      return;
    }
    const tracked = cityBuses.find((b) => b.id === selectedBusId);
    if (tracked) {
      const justActivated =
        !prevFollowRef.current || prevTrackedBusRef.current !== selectedBusId;
      prevFollowRef.current = true;
      prevTrackedBusRef.current = selectedBusId;
      map.panTo({ lat: tracked.lat, lng: tracked.lng });
      if (justActivated) {
        const currentZoom = map.getZoom() ?? 9;
        if (currentZoom < 13) {
          map.setZoom(13);
        }
      }
    }
  }, [map, cityBuses, selectedBusId, followSelectedBus]);

  // Execute imperative toolbar camera actions
  useEffect(() => {
    if (!map || !cameraCommand) return;
    if (cameraCommand.type === 'fitAll') {
      const allCoords = cityRoutes.flatMap((r) => r.path);
      if (allCoords.length > 0) {
        fitCoords(allCoords, 13);
      } else {
        const meta = CITIES[cityId];
        map.panTo({ lat: meta.center[0], lng: meta.center[1] });
        map.setZoom(meta.zoom);
      }
    } else if (cameraCommand.type === 'panToUser' && cameraCommand.coords) {
      map.panTo(cameraCommand.coords);
      map.setZoom(14);
    } else if (cameraCommand.type === 'zoomIn') {
      const z = map.getZoom() ?? 13;
      map.setZoom(Math.min(19, z + 1));
    } else if (cameraCommand.type === 'zoomOut') {
      const z = map.getZoom() ?? 13;
      map.setZoom(Math.max(4, z - 1));
    }
  }, [map, cameraCommand, cityRoutes, cityId, fitCoords]);

  return null;
};

const TransitMapCanvas: React.FC<TransitMapCanvasProps> = ({
  cityId,
  theme,
  language,
  cityStops,
  cityRoutes,
  cityBuses,
  liveTrips,
  routesById,
  selectedRouteId,
  selectedStopId,
  selectedBusId,
  originStopId,
  destinationStopId,
  followSelectedBus,
  userLocation,
  cameraCommand,
  onSelectRoute,
  onSelectStop,
  onSelectBus,
}) => {
  const apiStatus = useApiLoadingStatus();
  const map = useMap();

  const initialCenter = useMemo(
    () => ({ lat: CITIES[cityId].center[0], lng: CITIES[cityId].center[1] }),
    // Only used for initial mount via defaultCenter
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const activeRoute = useMemo(
    () => (selectedRouteId ? cityRoutes.find((r) => r.id === selectedRouteId) ?? null : null),
    [selectedRouteId, cityRoutes]
  );

  const handleStopClick = useCallback(
    (stop: StopLocation) => {
      onSelectStop(stop.id);
      if (map) {
        map.panTo({ lat: stop.lat, lng: stop.lng });
      }
    },
    [map, onSelectStop]
  );

  if (apiStatus === APILoadingStatus.AUTH_FAILURE || apiStatus === APILoadingStatus.FAILED) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-900 p-6">
        <div className="max-w-md rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-800 p-5 text-center shadow-sm">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2.5" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {language === 'hi'
              ? 'Google Maps लोड नहीं हो सका'
              : 'Unable to load Google Maps'}
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {language === 'hi'
              ? 'कृपया अपना नेटवर्क या Google Maps Platform API कुंजी और कोटा जांचें।'
              : 'Please verify your Google Maps Platform API key configuration, billing status, or daily quota.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={initialCenter}
      defaultZoom={CITIES[cityId].zoom}
      colorScheme={theme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
      gestureHandling="greedy"
      disableDefaultUI={true}
      clickableIcons={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
    >
      <MapCameraSync
        cityId={cityId}
        cityRoutes={cityRoutes}
        cityBuses={cityBuses}
        selectedRouteId={selectedRouteId}
        selectedBusId={selectedBusId}
        followSelectedBus={followSelectedBus}
        cameraCommand={cameraCommand}
      />

      {/* Route Polylines (Casing + Colored Path) */}
      {cityRoutes.map((route) => {
        const isSelected = selectedRouteId === route.id;
        const isDimmed = selectedRouteId !== null && !isSelected;
        const pathLiterals = route.path.map(([lat, lng]) => ({ lat, lng }));

        return (
          <React.Fragment key={route.id}>
            <Polyline
              path={pathLiterals}
              strokeColor={theme === 'dark' ? '#0f172a' : '#ffffff'}
              strokeWeight={isSelected ? 10 : isDimmed ? 5 : 7}
              strokeOpacity={isDimmed ? 0.35 : 0.88}
              clickable={false}
              zIndex={isSelected ? 20 : 10}
            />
            <Polyline
              path={pathLiterals}
              strokeColor={route.color}
              strokeWeight={isSelected ? 6 : isDimmed ? 3 : 4.5}
              strokeOpacity={isDimmed ? 0.28 : 0.95}
              clickable={true}
              zIndex={isSelected ? 21 : 11}
              onClick={() => onSelectRoute(route.id)}
            />
          </React.Fragment>
        );
      })}

      {/* Stop Advanced Markers */}
      {cityStops.map((stop) => {
        const onActiveRoute = !activeRoute || activeRoute.stopIds.includes(stop.id);
        const isSelected = selectedStopId === stop.id;
        const isOrigin = originStopId === stop.id;
        const isDest = destinationStopId === stop.id;

        const labelText = language === 'hi' ? stop.nameHi : stop.name;
        const dotColor = isOrigin
          ? '#1769df'
          : isDest
            ? '#65a30d'
            : isSelected
              ? '#092766'
              : activeRoute
                ? activeRoute.color
                : '#1e293b';

        const size = isSelected || isOrigin || isDest ? 20 : 14;
        const badgeLetter = isOrigin ? 'A' : isDest ? 'B' : '';

        return (
          <AdvancedMarker
            key={stop.id}
            position={{ lat: stop.lat, lng: stop.lng }}
            zIndex={isSelected || isOrigin || isDest ? 600 : 200}
            anchorLeft="-50%"
            anchorTop="-50%"
            title={labelText}
            onClick={() => handleStopClick(stop)}
          >
            <div
              className="relative flex items-center justify-center cursor-pointer select-none"
              style={{ opacity: onActiveRoute ? 1 : 0.38 }}
            >
              <div
                className="rounded-full flex items-center justify-center font-extrabold text-[10px] text-white shadow-md"
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                  backgroundColor: badgeLetter ? dotColor : '#ffffff',
                  border: `3px solid ${dotColor}`,
                }}
              >
                {badgeLetter}
              </div>
              <div
                className="absolute top-full mt-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-[5px] text-[10px] font-bold whitespace-nowrap shadow-sm border"
                style={{
                  backgroundColor:
                    isSelected || isOrigin || isDest
                      ? dotColor
                      : theme === 'dark'
                        ? 'rgba(15,23,42,0.92)'
                        : 'rgba(255,255,255,0.94)',
                  color:
                    isSelected || isOrigin || isDest
                      ? '#ffffff'
                      : theme === 'dark'
                        ? '#e2e8f0'
                        : '#0f172a',
                  borderColor:
                    theme === 'dark' ? 'rgba(51,65,85,0.85)' : 'rgba(203,213,225,0.95)',
                }}
              >
                {labelText}
              </div>
            </div>
          </AdvancedMarker>
        );
      })}
            {/* Real Fleet Buses - Passenger Live GPS */}
      {liveTrips.map((trip) => (
        <AdvancedMarker
          key={`fleet-live-${trip.busId}`}
          position={{ lat: trip.lat, lng: trip.lng }}
          zIndex={1100}
          anchorLeft="-50%"
          anchorTop="-50%"
          title={`Live Bus: ${trip.busNumber} | Route: ${trip.route || 'Not specified'}`}
        >
          <div className="relative flex flex-col items-center cursor-pointer select-none">
            <div
              className="w-10 h-10 rounded-full bg-green-600 border-[3px] border-white shadow-lg flex items-center justify-center"
              style={{
                transform: `rotate(${Number.isFinite(trip.heading) ? trip.heading : 0}deg)`,
              }}
            >
              <span className="text-xl leading-none">🚌</span>
            </div>

            <div className="mt-1 px-2 py-1 rounded-md bg-green-700 text-white text-[10px] font-bold whitespace-nowrap shadow-md">
              {trip.busNumber}
            </div>

            <div className="mt-0.5 px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-[9px] font-medium whitespace-nowrap shadow">
              {trip.route || 'Live GPS'}
            </div>
          </div>
        </AdvancedMarker>
      ))}

      {/* Live Moving Bus Advanced Markers */}
      {cityBuses
        .filter((bus) => !(followSelectedBus && selectedBusId && bus.id !== selectedBusId))
        .map((bus) => {
          const route = routesById[bus.routeId];
          const color = route?.color || '#1769df';
          const isSelected = selectedBusId === bus.id;
          const isTracked = isSelected && followSelectedBus;
          const isDimmed =
            !isTracked &&
            ((selectedRouteId !== null && bus.routeId !== selectedRouteId) ||
              (selectedBusId !== null && !isSelected));

          return (
            <AdvancedMarker
              key={bus.id}
              position={{ lat: bus.lat, lng: bus.lng }}
              zIndex={isTracked ? 1000 : isSelected ? 900 : 500}
              anchorLeft="-50%"
              anchorTop="-50%"
              title={`${language === 'hi' ? bus.busNameHi : bus.busName} (${bus.number}) · ${route?.code || 'BUS'}`}
              onClick={() => onSelectBus(bus)}
            >
              <div
                className="relative flex items-center justify-center cursor-pointer select-none"
                style={{ opacity: isDimmed ? 0.35 : 1 }}
              >
                {isTracked && (
                  <span
                    className="absolute rounded-full animate-ping"
                    style={{
                      width: '54px',
                      height: '54px',
                      backgroundColor: 'rgba(23, 105, 223, 0.3)',
                    }}
                  />
                )}
                <div
                  className="relative flex items-center justify-center transition-transform duration-300"
                  style={{
                    width: `${isTracked ? 44 : isSelected ? 40 : 34}px`,
                    height: `${isTracked ? 52 : isSelected ? 48 : 40}px`,
                    transform: `rotate(${Math.round(bus.headingDeg)}deg)`,
                    filter: isTracked
                      ? 'drop-shadow(0 0 8px rgba(23,105,223,0.65)) drop-shadow(0 6px 10px rgba(15,23,42,0.45))'
                      : isSelected
                        ? 'drop-shadow(0 0 6px rgba(23,105,223,0.45)) drop-shadow(0 4px 8px rgba(15,23,42,0.38))'
                        : 'drop-shadow(0 3px 6px rgba(15,23,42,0.34))',
                  }}
                >
                  <svg viewBox="0 0 40 48" className="w-full h-full overflow-visible">
                    {/* Side-view mirrors */}
                    <path d="M9 11 L5.5 10 L5.5 13.5 L9 13 Z" fill="#0f172a" />
                    <path d="M31 11 L34.5 10 L34.5 13.5 L31 13 Z" fill="#0f172a" />

                    {/* Outer Coach Shell */}
                    <rect
                      x="9"
                      y="3"
                      width="22"
                      height="42"
                      rx="6.5"
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth="2.2"
                    />

                    {/* Bright Roof Deck */}
                    <rect x="11.5" y="7" width="17" height="34" rx="4.5" fill="#f8fafc" fillOpacity="0.92" />

                    {/* Panoramic Front Windshield */}
                    <path
                      d="M 11.5 11.5 Q 20 7.5 28.5 11.5 L 27.5 15.5 Q 20 13.5 12.5 15.5 Z"
                      fill="#0f172a"
                    />

                    {/* Dual Roof HVAC Pods */}
                    <rect x="14" y="18.5" width="12" height="7" rx="2" fill={color} fillOpacity="0.88" />
                    <rect x="15.5" y="20.5" width="9" height="3" rx="1" fill="#ffffff" fillOpacity="0.45" />
                    <rect x="14" y="27.5" width="12" height="6.5" rx="2" fill={color} fillOpacity="0.88" />

                    {/* Rear Window */}
                    <rect x="13" y="36.5" width="14" height="3" rx="1.2" fill="#1e293b" />

                    {/* Front LED Headlights & Rear Taillights */}
                    <rect x="11.5" y="3.5" width="4" height="2" rx="1" fill="#fef08a" />
                    <rect x="24.5" y="3.5" width="4" height="2" rx="1" fill="#fef08a" />
                    <rect x="12" y="42.5" width="3.5" height="1.8" rx="0.8" fill="#ef4444" />
                    <rect x="24.5" y="42.5" width="3.5" height="1.8" rx="0.8" fill="#ef4444" />

                    {/* Live Telemetry Roof Beacon */}
                    <circle
                      cx="20"
                      cy="24.5"
                      r="2.8"
                      fill={bus.isDriverLive ? '#22c55e' : '#9ed14a'}
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>
                <div
                  className={`absolute top-full mt-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded font-mono-tabular text-[10px] font-bold tracking-wide whitespace-nowrap shadow-md ${
                    isTracked
                      ? 'bg-[#1769df] text-white border border-white/60'
                      : 'bg-[#092766] text-white'
                  }`}
                >
                  {isTracked
                    ? `${language === 'hi' ? bus.busNameHi : bus.busName} · ${bus.number}`
                    : `${route?.code || 'BUS'} · ${bus.number.slice(-4)}`}
                </div>
              </div>
            </AdvancedMarker>
          );
        })}

      {/* User Current Location Pin */}
      {userLocation && (
        <AdvancedMarker
          position={userLocation}
          zIndex={800}
          anchorLeft="-50%"
          anchorTop="-50%"
          title={t('myLocation', language)}
        >
          <div
            className="w-4 h-4 rounded-full bg-[#1769df] border-[3px] border-white"
            style={{ boxShadow: '0 0 0 6px rgba(23,105,223,0.24)' }}
          />
        </AdvancedMarker>
      )}
    </GoogleMap>
  );
};

interface InteractiveMapProps {
  compact?: boolean;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({ compact = false }) => {
  const {
    theme,
    account,
    language,
    activePage,
    setActivePage,
    setSiteMaximized,
    cityId,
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
    destinationStopId,
    followSelectedBus,
    setFollowSelectedBus,
  } = useApp();

  const isMaximized = activePage === 'map';

  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<LatLngPoint | null>(null);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [liveTrips, setLiveTrips] = useState<PassengerLiveTrip[]>([]);
  const commandNonceRef = useRef(0);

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
        const trips = await fetchPassengerLiveTrips();

        if (isMounted) {
          setLiveTrips(trips);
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

  const cityStops = useMemo(() => stops.filter((s) => s.cityId === cityId), [stops, cityId]);
  const cityRoutes = useMemo(() => routes.filter((r) => r.cityId === cityId), [routes, cityId]);
  const cityBuses = useMemo(() => buses.filter((b) => b.cityId === cityId), [buses, cityId]);

  const routesById = useMemo(() => {
    const record: Record<string, BusRoute> = {};
    routes.forEach((r) => {
      record[r.id] = r;
    });
    return record;
  }, [routes]);

  const issueCameraCommand = useCallback(
    (type: CameraCommand['type'], coords?: LatLngPoint) => {
      commandNonceRef.current += 1;
      setCameraCommand({ type, coords, nonce: commandNonceRef.current });
    },
    []
  );

  const handleSelectRoute = useCallback(
    (routeId: string) => {
      setSelectedRouteId(routeId);
      setSelectedStopId(null);
      setFollowSelectedBus(false);
    },
    [setSelectedRouteId, setSelectedStopId, setFollowSelectedBus]
  );

  const handleSelectStop = useCallback(
    (stopId: string) => {
      setSelectedStopId(stopId);
      setSelectedBusId(null);
      setFollowSelectedBus(false);
    },
    [setSelectedStopId, setSelectedBusId, setFollowSelectedBus]
  );

  const handleSelectBus = useCallback(
    (bus: SimulatedBus) => {
      setSelectedBusId(bus.id);
      setSelectedRouteId(bus.routeId);
      setSelectedStopId(null);
      setFollowSelectedBus(true);
    },
    [setSelectedBusId, setSelectedRouteId, setSelectedStopId, setFollowSelectedBus]
  );

  const handleFitAllRoutes = () => {
    setSelectedRouteId(null);
    setFollowSelectedBus(false);
    issueCameraCommand('fitAll');
  };

  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage(
        language === 'hi' ? 'ब्राउज़र GPS का समर्थन नहीं करता।' : 'Geolocation not supported.'
      );
      return;
    }
    setGeoMessage(language === 'hi' ? 'स्थान खोज रहे हैं…' : 'Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        setFollowSelectedBus(false);
        issueCameraCommand('panToUser', coords);
        setGeoMessage(null);
      },
      () => {
        setGeoMessage(
          language === 'hi' ? 'स्थान अनुमति अस्वीकृत हुई।' : 'Location access denied.'
        );
        window.setTimeout(() => setGeoMessage(null), 3000);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className={`relative w-full h-full ${compact ? 'min-h-[260px]' : 'min-h-[420px]'} bg-slate-100 dark:bg-slate-900`}>
      {GOOGLE_MAPS_API_KEY ? (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language={language} region="IN">
          <TransitMapCanvas
            cityId={cityId}
            theme={theme}
            language={language}
            cityStops={cityStops}
            cityRoutes={cityRoutes}
            cityBuses={cityBuses}
            liveTrips={liveTrips}
            routesById={routesById}
            selectedRouteId={selectedRouteId}
            selectedStopId={selectedStopId}
            selectedBusId={selectedBusId}
            originStopId={originStopId}
            destinationStopId={destinationStopId}
            followSelectedBus={followSelectedBus}
            userLocation={userLocation}
            cameraCommand={cameraCommand}
            onSelectRoute={handleSelectRoute}
            onSelectStop={handleSelectStop}
            onSelectBus={handleSelectBus}
          />
        </APIProvider>
      ) : (
        <div className="w-full h-full flex items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 text-center shadow-sm">
            <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2.5" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'hi'
                ? 'Google Maps API कुंजी उपलब्ध नहीं है'
                : 'Google Maps API key not configured'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === 'hi'
                ? 'इंटरैक्टिव मानचित्र देखने के लिए कृपया पर्यावरण में VITE_GOOGLE_MAPS_API_KEY या GOOGLE_MAPS_API_KEY सेट करें।'
                : 'Configure VITE_GOOGLE_MAPS_API_KEY or GOOGLE_MAPS_API_KEY in your environment to render the live Google Map.'}
            </p>
          </div>
        </div>
      )}

      {/* Responsive Top Overlay Toolbar (prevents overlap on mobile/tablet) */}
      <div className="absolute top-2.5 inset-x-2.5 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
        {!compact ? (
          <div className="flex flex-wrap items-center gap-2 max-w-full pointer-events-auto">
            <div
              className="inline-flex items-center p-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-sm backdrop-blur-sm max-w-full overflow-x-auto"
              role="group"
              aria-label="Corridor filter"
            >
              <button
                type="button"
                onClick={handleFitAllRoutes}
                className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedRouteId === null
                    ? 'bg-[#1769df] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {language === 'hi' ? 'सभी मार्ग' : 'All Routes'}
              </button>
              {cityRoutes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelectRoute(r.id)}
                  className={`px-2 sm:px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selectedRouteId === r.id
                      ? 'bg-[#1769df] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {language === 'hi' ? r.nameHi.replace(' एक्सप्रेस', '').replace(' इंटरसिटी', '') : r.name.replace(' Express', '').replace(' Intercity', '')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsSimRunning(!isSimRunning)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm backdrop-blur-sm whitespace-nowrap"
            >
              {isSimRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#1769df]" />
                  <span>{t('simulationLive', language)}</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-amber-600" />
                  <span>{t('simulationPaused', language)}</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 ml-auto pointer-events-auto">
          <button
            type="button"
            onClick={handleFitAllRoutes}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm backdrop-blur-sm whitespace-nowrap"
          >
            {selectedRouteId ? <RotateCcw className="w-3.5 h-3.5" /> : <Scan className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline sm:inline">{selectedRouteId ? t('clearSelection', language) : t('fitAllRoutes', language)}</span>
          </button>

          <button
            type="button"
            onClick={handleMyLocation}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm backdrop-blur-sm whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#1769df]" />
            <span className="hidden sm:inline">{t('myLocation', language)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextMaximized = !isMaximized;
              setSiteMaximized(nextMaximized);
              setActivePage(nextMaximized ? 'map' : 'workspace');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm backdrop-blur-sm whitespace-nowrap"
            aria-label={
              isMaximized
                ? language === 'hi'
                  ? 'छोटा करें'
                  : 'Minimize'
                : language === 'hi'
                  ? 'बड़ा करें'
                  : 'Maximize'
            }
            title={
              isMaximized
                ? language === 'hi'
                  ? 'छोटा करें'
                  : 'Minimize'
                : language === 'hi'
                  ? 'बड़ा करें'
                  : 'Maximize'
            }
          >
            {isMaximized ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#1769df]" />
                <span className="hidden sm:inline">{language === 'hi' ? 'छोटा करें' : 'Minimize'}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#1769df]" />
                <span className="hidden sm:inline">{language === 'hi' ? 'बड़ा करें' : 'Maximize'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bottom-right Custom Zoom Controls */}
      {GOOGLE_MAPS_API_KEY && (
        <div className="absolute bottom-6 right-3 z-20 flex flex-col rounded-lg overflow-hidden bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => issueCameraCommand('zoomIn')}
            className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => issueCameraCommand('zoomOut')}
            className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bottom-left Tracked Bus Live Overlay */}
      {followSelectedBus && selectedBusId && (() => {
        const tracked = cityBuses.find((b) => b.id === selectedBusId);
        if (!tracked) return null;
        const route = routesById[tracked.routeId];
        const nextStop = cityStops.find((s) => s.id === tracked.nextStopId);
        return (
          <div className="absolute bottom-4 left-3 z-20 max-w-[calc(100%-4.25rem)] sm:max-w-sm rounded-xl bg-white/95 dark:bg-slate-900/95 border border-[#1769df]/40 shadow-lg backdrop-blur-sm p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="text-xs font-bold text-[#092766] dark:text-white truncate">
                  {language === 'hi' ? tracked.busNameHi : tracked.busName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFollowSelectedBus(false)}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
              >
                {t('stopFollowing', language)}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 font-mono-tabular">
              <span className="font-bold text-[#1769df] dark:text-[#79aaff]">{tracked.number}</span>
              {route && <span>· {route.code}</span>}
              <span>· {tracked.speedKmh} km/h</span>
            </div>
            {nextStop && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('nextStop', language)}:{' '}
                <strong className="text-slate-800 dark:text-slate-100">
                  {language === 'hi' ? nextStop.nameHi : nextStop.name}
                </strong>{' '}
                ({tracked.etaToNextStopMin} {t('minAway', language)})
              </div>
            )}
          </div>
        );
      })()}

      {geoMessage && (
        <div className="absolute bottom-4 left-4 z-30 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-md">
          {geoMessage}
        </div>
      )}
    </div>
  );
};
