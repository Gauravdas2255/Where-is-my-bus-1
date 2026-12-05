import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LeafletTransitMap } from './LeafletTransitMap';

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
import { PassengerLiveTrip, useApp } from '../context/AppContext';
import { CITIES } from '../data/transitData';
import { t } from '../i18n/translations';
import { BusRoute, CityId, SimulatedBus, StopLocation } from '../types/transit';


interface LatLngPoint {
  lat: number;
  lng: number;
}
interface CameraCommand {
  type: 'fitAll' | 'panToUser' | 'focusBus' | 'zoomIn' | 'zoomOut';
  coords?: LatLngPoint;
  nonce: number;
}

interface InteractiveMapProps {
  compact?: boolean;
  focusLocation?: LatLngPoint | null;
  focusLocationNonce?: number;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  compact = false,
  focusLocation = null,
  focusLocationNonce = 0,
}) => {
  const {
    theme,
    account,
    liveTrips,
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
  const commandNonceRef = useRef(0);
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

  const previousFocusRequest = useRef(0);

useEffect(() => {
  if (
    focusLocationNonce === 0 ||
    previousFocusRequest.current === focusLocationNonce ||
    !focusLocation
  ) {
    return;
  }

  previousFocusRequest.current = focusLocationNonce;

  // Stop simulated-bus following before focusing the real GPS location.
  setFollowSelectedBus(false);
  console.log('[TRACK DEBUG] Sending GPS focus:', focusLocation);
  issueCameraCommand('focusBus', focusLocation);
}, [
  focusLocationNonce,
  focusLocation,
  issueCameraCommand,
  setFollowSelectedBus,
]);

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
        language === 'hi' ? 'à¤¬à¥à¤°à¤¾à¤‰à¤œà¤¼à¤° GPS à¤•à¤¾ à¤¸à¤®à¤°à¥à¤¥à¤¨ à¤¨à¤¹à¥€à¤‚ à¤•à¤°à¤¤à¤¾à¥¤' : 'Geolocation not supported.'
      );
      return;
    }
    setGeoMessage(language === 'hi' ? 'à¤¸à¥à¤¥à¤¾à¤¨ à¤–à¥‹à¤œ à¤°à¤¹à¥‡ à¤¹à¥ˆà¤‚â€¦' : 'Locatingâ€¦');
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
          language === 'hi' ? 'à¤¸à¥à¤¥à¤¾à¤¨ à¤…à¤¨à¥à¤®à¤¤à¤¿ à¤…à¤¸à¥à¤µà¥€à¤•à¥ƒà¤¤ à¤¹à¥à¤ˆà¥¤' : 'Location access denied.'
        );
        window.setTimeout(() => setGeoMessage(null), 3000);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className={`relative w-full h-full ${compact ? 'min-h-[260px]' : 'min-h-[420px]'} bg-slate-100 dark:bg-slate-900`}>
      <LeafletTransitMap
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
        hideRoutes={focusLocationNonce > 0 && Boolean(focusLocation)}
        userLocation={userLocation}
        cameraCommand={cameraCommand}
        onSelectRoute={handleSelectRoute}
        onSelectStop={handleSelectStop}
        onSelectBus={handleSelectBus}
      />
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
                {language === 'hi' ? 'à¤¸à¤­à¥€ à¤®à¤¾à¤°à¥à¤—' : 'All Routes'}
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
                  {language === 'hi' ? r.nameHi.replace(' à¤à¤•à¥à¤¸à¤ªà¥à¤°à¥‡à¤¸', '').replace(' à¤‡à¤‚à¤Ÿà¤°à¤¸à¤¿à¤Ÿà¥€', '') : r.name.replace(' Express', '').replace(' Intercity', '')}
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
                  ? 'à¤›à¥‹à¤Ÿà¤¾ à¤•à¤°à¥‡à¤‚'
                  : 'Minimize'
                : language === 'hi'
                  ? 'à¤¬à¤¡à¤¼à¤¾ à¤•à¤°à¥‡à¤‚'
                  : 'Maximize'
            }
            title={
              isMaximized
                ? language === 'hi'
                  ? 'à¤›à¥‹à¤Ÿà¤¾ à¤•à¤°à¥‡à¤‚'
                  : 'Minimize'
                : language === 'hi'
                  ? 'à¤¬à¤¡à¤¼à¤¾ à¤•à¤°à¥‡à¤‚'
                  : 'Maximize'
            }
          >
            {isMaximized ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-[#1769df]" />
                <span className="hidden sm:inline">{language === 'hi' ? 'à¤›à¥‹à¤Ÿà¤¾ à¤•à¤°à¥‡à¤‚' : 'Minimize'}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-[#1769df]" />
                <span className="hidden sm:inline">{language === 'hi' ? 'à¤¬à¤¡à¤¼à¤¾ à¤•à¤°à¥‡à¤‚' : 'Maximize'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bottom-right Custom Zoom Controls */}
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
              {route && <span>Â· {route.code}</span>}
              <span>Â· {tracked.speedKmh} km/h</span>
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


