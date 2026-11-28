import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarClock,
  Clock,
  Compass,
  MapPin,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { BusRoute, SimulatedBus } from '../types/transit';
import { estimateBusEtaToStop, estimateBusJourneyBetweenStops } from '../utils/transitEngine';
import { InteractiveMap } from './InteractiveMap';

interface LiveMapPageProps {
  embedded?: boolean;
}

function formatArrivalClock(minutesAhead: number): string {
  const target = new Date(Date.now() + minutesAhead * 60_000);
  return target.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(minutes: number, hi: boolean): string {
  if (minutes < 60) {
    return `${minutes} ${hi ? 'मिनट' : 'min'}`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (m === 0) return hi ? `${h} घंटे` : `${h} hr`;
  return hi ? `${h} घं ${m} मि` : `${h}h ${m}m`;
}

export const LiveMapPage: React.FC<LiveMapPageProps> = ({ embedded = false }) => {
  const {
    language,
    cityId,
    stops,
    routes,
    buses,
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
    setActivePage,
  } = useApp();

  const [planSubmitted, setPlanSubmitted] = useState(false);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const hi = language === 'hi';

  const cityStops = useMemo(() => stops.filter((s) => s.cityId === cityId), [stops, cityId]);
  const cityRoutes = useMemo(() => routes.filter((r) => r.cityId === cityId), [routes, cityId]);
  const cityBuses = useMemo(() => buses.filter((b) => b.cityId === cityId), [buses, cityId]);

  const stopsById = useMemo(() => new Map(cityStops.map((s) => [s.id, s])), [cityStops]);
  const routesById = useMemo(() => new Map(cityRoutes.map((r) => [r.id, r])), [cityRoutes]);

  const selectedStop = selectedStopId ? stopsById.get(selectedStopId) || null : null;
  const selectedBus = selectedBusId ? cityBuses.find((b) => b.id === selectedBusId) || null : null;
  const selectedBusRoute = selectedBus ? routesById.get(selectedBus.routeId) || null : null;

  const originStop = originStopId ? stopsById.get(originStopId) || null : null;
  const destinationStop = destinationStopId ? stopsById.get(destinationStopId) || null : null;

  // Arriving buses at selected stop
  const stopArrivals = useMemo(() => {
    if (!selectedStop) return [];
    return cityBuses
      .map((bus) => {
        const route = routesById.get(bus.routeId);
        if (!route) return null;
        const est = estimateBusEtaToStop(bus, route, selectedStop.id, stopsById);
        if (!est) return null;
        return { bus, route, ...est };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.etaMinutes - b.etaMinutes);
  }, [selectedStop, cityBuses, routesById, stopsById]);

  // Trip planner: matching routes AND all live buses on each route with boarding arrival + destination arrival
  const tripMatches = useMemo(() => {
    if (!originStopId || !destinationStopId || originStopId === destinationStopId) return [];
    const results: {
      route: BusRoute;
      segments: number;
      fare: number;
      routeBuses: {
        bus: SimulatedBus;
        etaToOriginMin: number;
        etaToDestMin: number;
        rideMinutes: number;
        boardingClock: string;
        destinationClock: string;
        terminalName: string;
      }[];
      nextBusEta: number | null;
    }[] = [];

    for (const route of cityRoutes) {
      const oIdx = route.stopIds.indexOf(originStopId);
      const dIdx = route.stopIds.indexOf(destinationStopId);
      if (oIdx === -1 || dIdx === -1 || oIdx === dIdx) continue;
      const segments = Math.abs(dIdx - oIdx);
      const fare = segments * route.farePerSegment;

      const routeBuses = cityBuses
        .filter((b) => b.routeId === route.id)
        .map((b) => {
          const journey = estimateBusJourneyBetweenStops(
            b,
            route,
            originStopId,
            destinationStopId,
            stopsById
          );
          const etaToOriginMin = journey?.etaToOriginMin ?? route.headwayMinutes;
          const rideMinutes = journey?.rideMinutes ?? segments * 15;
          const etaToDestMin = journey?.etaToDestMin ?? etaToOriginMin + rideMinutes;

          const terminalId =
            b.direction === 1 ? route.stopIds[route.stopIds.length - 1] : route.stopIds[0];
          const terminalStop = stopsById.get(terminalId);
          const terminalName = terminalStop
            ? language === 'hi'
              ? terminalStop.nameHi
              : terminalStop.name
            : '';

          return {
            bus: b,
            etaToOriginMin,
            etaToDestMin,
            rideMinutes,
            boardingClock: formatArrivalClock(etaToOriginMin),
            destinationClock: formatArrivalClock(etaToDestMin),
            terminalName,
          };
        })
        .sort((a, b) => a.etaToOriginMin - b.etaToOriginMin);

      results.push({
        route,
        segments,
        fare,
        routeBuses,
        nextBusEta: routeBuses[0]?.etaToOriginMin ?? null,
      });
    }

    return results.sort((a, b) => (a.nextBusEta ?? 999) - (b.nextBusEta ?? 999));
  }, [originStopId, destinationStopId, cityRoutes, cityBuses, stopsById, language]);

  // Selected bus boarding/destination journey times if both stops are selected on its route
  const selectedBusJourney = useMemo(() => {
    if (!selectedBus || !selectedBusRoute || !originStopId || !destinationStopId) return null;
    if (originStopId === destinationStopId) return null;
    const journey = estimateBusJourneyBetweenStops(
      selectedBus,
      selectedBusRoute,
      originStopId,
      destinationStopId,
      stopsById
    );
    if (!journey) return null;
    return {
      ...journey,
      boardingClock: formatArrivalClock(journey.etaToOriginMin),
      destinationClock: formatArrivalClock(journey.etaToDestMin),
    };
  }, [selectedBus, selectedBusRoute, originStopId, destinationStopId, stopsById]);

  // Stop-by-stop schedule for the currently selected bus
  const selectedBusSchedule = useMemo(() => {
    if (!selectedBus || !selectedBusRoute) return [];
    const orderedIds =
      selectedBus.direction === 1
        ? selectedBusRoute.stopIds
        : [...selectedBusRoute.stopIds].reverse();

    return orderedIds
      .map((stopId) => {
        const stop = stopsById.get(stopId);
        if (!stop) return null;
        const est = estimateBusEtaToStop(selectedBus, selectedBusRoute, stopId, stopsById);
        return {
          stop,
          etaMinutes: est?.etaMinutes ?? 1,
          clockTime: formatArrivalClock(est?.etaMinutes ?? 1),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedBus, selectedBusRoute, stopsById]);

  const handleChooseBus = (bus: SimulatedBus) => {
    setSelectedBusId(bus.id);
    setSelectedRouteId(bus.routeId);
    setSelectedStopId(null);
    setFollowSelectedBus(false);
  };

  const handleTrackBus = (bus: SimulatedBus) => {
    setSelectedBusId(bus.id);
    setSelectedRouteId(bus.routeId);
    setSelectedStopId(null);
    setFollowSelectedBus(true);
    if (window.innerWidth < 1024) {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPlanSubmitted(true);
    if (tripMatches.length > 0) {
      setSelectedRouteId(tripMatches[0].route.id);
      setSelectedStopId(null);
    }
  };

  const handleSwapStops = () => {
    const prevOrigin = originStopId;
    setOriginStopId(destinationStopId);
    setDestinationStopId(prevOrigin);
  };

  return (
    <div
      className={`flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 ${
        embedded
          ? 'lg:h-[660px] lg:overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm'
          : 'min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] lg:overflow-hidden'
      }`}
    >
      {/* Left Control Rail */}
      <aside className="w-full lg:w-[400px] xl:w-[460px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:max-h-full lg:overflow-hidden">
        {!embedded && (
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('workspace')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1769df] dark:text-[#79aaff] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{hi ? 'डैशबोर्ड पर वापस जाएँ' : 'Back to Dashboard'}</span>
            </button>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {hi ? 'लाइव ट्रैकिंग' : 'Live Map'}
            </span>
          </div>
        )}
        {/* Scrollable Sidebar Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Selected Bus Details: Bus Name, Registration Number, Schedule & Track Specific Bus */}
          {selectedBus && selectedBusRoute && (
            <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-slate-800/80 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono-tabular text-white shrink-0"
                      style={{ backgroundColor: selectedBusRoute.color }}
                    >
                      {selectedBusRoute.code}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                      {hi ? selectedBusRoute.nameHi : selectedBusRoute.name}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#092766] dark:text-white mt-1 truncate">
                    {hi ? selectedBus.busNameHi : selectedBus.busName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono-tabular font-bold text-[#092766] dark:text-slate-100">
                      {t('busRegLabel', language)}: {selectedBus.number}
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">
                      {t('towardsLabel', language)}:{' '}
                      <strong className="font-semibold">
                        {(() => {
                          const tid =
                            selectedBus.direction === 1
                              ? selectedBusRoute.stopIds[selectedBusRoute.stopIds.length - 1]
                              : selectedBusRoute.stopIds[0];
                          const ts = stopsById.get(tid);
                          return ts ? (hi ? ts.nameHi : ts.name) : '—';
                        })()}
                      </strong>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBusId(null);
                    setFollowSelectedBus(false);
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white shrink-0"
                  aria-label="Close bus details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Boarding & Destination Times for Selected Stops */}
              {selectedBusJourney && originStop && destinationStop && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/70">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {t('boardingArrivalLabel', language)} · {hi ? originStop.nameHi : originStop.name}
                    </div>
                    <div className="font-mono-tabular text-sm font-bold text-[#1769df] dark:text-[#79aaff] mt-0.5">
                      {selectedBusJourney.boardingClock}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      {hi ? 'लगभग' : 'in'} {formatDuration(selectedBusJourney.etaToOriginMin, hi)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {t('destinationTimeLabel', language)} · {hi ? destinationStop.nameHi : destinationStop.name}
                    </div>
                    <div className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {selectedBusJourney.destinationClock}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('rideDurationLabel', language)}: {formatDuration(selectedBusJourney.rideMinutes, hi)}
                    </div>
                  </div>
                </div>
              )}

              {/* Live Telemetry Metrics */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">{t('speed', language)}</div>
                  <div className="font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedBus.speedKmh} km/h
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">{t('nextStop', language)}</div>
                  <div className="font-mono-tabular font-bold text-[#1769df] dark:text-[#79aaff] mt-0.5">
                    {selectedBus.etaToNextStopMin} {t('minAway', language)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">{t('occupancy', language)}</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                    {selectedBus.occupancy}
                  </div>
                </div>
              </div>

              {/* Bus Schedule Summary */}
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#092766] dark:text-white">
                    <CalendarClock className="w-3.5 h-3.5 text-[#1769df] dark:text-[#79aaff]" />
                    <span>{t('busScheduleLabel', language)}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {t('everyMin', language).replace('{n}', String(selectedBusRoute.headwayMinutes))}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="text-slate-400">{t('firstBusLabel', language)}:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{selectedBusRoute.firstBus}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">{t('lastBusLabel', language)}:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{selectedBusRoute.lastBus}</strong>
                  </div>
                </div>

                {/* Stop-by-Stop Schedule Timeline */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 max-h-44 overflow-y-auto pr-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {t('stopScheduleTitle', language)}
                  </div>
                  {selectedBusSchedule.map(({ stop, etaMinutes, clockTime }) => {
                    const isNext = selectedBus.nextStopId === stop.id;
                    const isOrigin = originStopId === stop.id;
                    const isDest = destinationStopId === stop.id;

                    return (
                      <button
                        key={stop.id}
                        type="button"
                        onClick={() => setSelectedStopId(stop.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors ${
                          isNext
                            ? 'bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff] font-semibold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: isOrigin
                                ? '#1769df'
                                : isDest
                                  ? '#65a30d'
                                  : isNext
                                    ? '#1769df'
                                    : '#94a3b8',
                            }}
                          />
                          <span className="truncate">{hi ? stop.nameHi : stop.name}</span>
                          {isOrigin && (
                            <span className="px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-[10px] font-bold text-[#1769df] dark:text-blue-200 shrink-0">
                              {hi ? 'बोर्डिंग' : 'Boarding'}
                            </span>
                          )}
                          {isDest && (
                            <span className="px-1 py-0.5 rounded bg-lime-100 dark:bg-lime-900/40 text-[10px] font-bold text-lime-700 dark:text-lime-300 shrink-0">
                              {hi ? 'गंतव्य' : 'Dest.'}
                            </span>
                          )}
                          {isNext && (
                            <span className="px-1 py-0.5 rounded bg-[#1769df] text-[10px] font-bold text-white shrink-0">
                              Next
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular text-[11px] shrink-0 text-right">
                          <span className="font-bold">{clockTime}</span>{' '}
                          <span className="text-slate-400">({etaMinutes}m)</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Track Specific Bus Button */}
              <button
                type="button"
                onClick={() => {
                  const next = !followSelectedBus;
                  setFollowSelectedBus(next);
                  if (next && window.innerWidth < 1024) {
                    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }}
                className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                  followSelectedBus
                    ? 'bg-[#1769df] text-white'
                    : 'bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b]'
                }`}
              >
                <Compass className="w-4 h-4" />
                <span>
                  {followSelectedBus ? t('trackingBusLive', language) : t('trackThisBus', language)}
                </span>
              </button>
            </div>
          )}

          {/* Inspector Banner: Selected Stop */}
          {selectedStop && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {selectedStop.code} · {hi ? selectedStop.landmarkHi : selectedStop.landmark}
                  </div>
                  <h3 className="text-base font-bold text-[#092766] dark:text-white mt-0.5">
                    {hi ? selectedStop.nameHi : selectedStop.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStopId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700"
                  aria-label="Close stop inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOriginStopId(selectedStop.id)}
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#1769df] dark:text-[#79aaff] hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  {t('setOrigin', language)}
                </button>
                <button
                  type="button"
                  onClick={() => setDestinationStopId(selectedStop.id)}
                  className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800"
                >
                  {t('setDestination', language)}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('arrivingBuses', language)}
                </div>
                {stopArrivals.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi ? 'इस स्टॉप के लिए कोई सक्रिय बस नहीं मिली।' : 'No active buses approaching this stop.'}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {stopArrivals.map(({ bus, route, etaMinutes, stopsAway }) => (
                      <button
                        key={bus.id}
                        type="button"
                        onClick={() => handleChooseBus(bus)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1769df] text-left transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#092766] dark:text-slate-100">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: route.color }}
                            />
                            <span className="truncate">{hi ? bus.busNameHi : bus.busName}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                            {bus.number} · {stopsAway} {t('stopsAwayLabel', language)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-tabular text-xs font-bold text-[#1769df] dark:text-[#79aaff]">
                            {formatArrivalClock(etaMinutes)}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {etaMinutes} {t('minAway', language)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOARDING STOP -> DESTINATION STOP + ALL BUSES WITH ARRIVAL & DESTINATION TIMES */}
          <div className="space-y-4">
            <form onSubmit={handlePlanSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('boardingStopLabel', language)}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#1769df] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={originStopId}
                    onChange={(e) => {
                      setOriginStopId(e.target.value);
                      setPlanSubmitted(false);
                    }}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1769df]"
                  >
                    <option value="">{t('fromPlaceholder', language)}</option>
                    {cityStops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {hi ? s.nameHi : s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSwapStops}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{t('swapStops', language)}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('destinationStopLabel', language)}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={destinationStopId}
                    onChange={(e) => {
                      setDestinationStopId(e.target.value);
                      setPlanSubmitted(false);
                    }}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1769df]"
                  >
                    <option value="">{t('toPlaceholder', language)}</option>
                    {cityStops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {hi ? s.nameHi : s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-[#1769df] hover:bg-[#1154b8] text-white text-sm font-semibold transition-colors"
              >
                {t('findBuses', language)}
              </button>
            </form>

            {originStopId && destinationStopId && originStopId === destinationStopId && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {t('chooseDifferentStops', language)}
              </p>
            )}

            {(planSubmitted || (originStopId && destinationStopId && originStopId !== destinationStopId)) &&
              originStopId !== destinationStopId && (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>
                      {t('busesOnRoute', language)} (
                      {tripMatches.reduce((acc, m) => acc + m.routeBuses.length, 0)})
                    </span>
                    {originStop && destinationStop && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate ml-2">
                        {hi ? originStop.nameHi : originStop.name} →{' '}
                        {hi ? destinationStop.nameHi : destinationStop.name}
                      </span>
                    )}
                  </div>

                  {tripMatches.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {t('noMatchingRoute', language)}
                    </p>
                  ) : (
                    tripMatches.map(({ route, segments, fare, routeBuses }) => (
                      <div
                        key={route.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="px-2 py-0.5 rounded-md text-xs font-bold font-mono-tabular text-white shrink-0"
                              style={{ backgroundColor: route.color }}
                            >
                              {route.code}
                            </span>
                            <span className="text-sm font-bold text-[#092766] dark:text-white truncate">
                              {hi ? route.nameHi : route.name}
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                            {segments} {hi ? 'स्टॉप' : 'stops'} · ₹{fare}
                          </span>
                        </div>

                        {/* All buses running on this route */}
                        <div className="space-y-2">
                          {routeBuses.map(
                            ({
                              bus,
                              etaToOriginMin,
                              rideMinutes,
                              boardingClock,
                              destinationClock,
                            }) => {
                              const isChosen = selectedBusId === bus.id;
                              const isTracked = isChosen && followSelectedBus;
                              return (
                                <div
                                  key={bus.id}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => handleChooseBus(bus)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      handleChooseBus(bus);
                                    }
                                  }}
                                  className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                                    isChosen
                                      ? 'border-[#1769df] bg-white dark:bg-slate-900 ring-1 ring-[#1769df]'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#1769df]'
                                  }`}
                                >
                                  {/* Row 1: Bus Name & Registration Number */}
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="text-sm font-bold text-[#092766] dark:text-white truncate">
                                        {hi ? bus.busNameHi : bus.busName}
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono-tabular font-bold text-slate-700 dark:text-slate-200">
                                          {t('busRegLabel', language)}: {bus.number}
                                        </span>
                                        <span>· {bus.occupancy}</span>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleTrackBus(bus);
                                      }}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold shrink-0 transition-colors ${
                                        isTracked
                                          ? 'bg-[#1769df] text-white'
                                          : 'bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b]'
                                      }`}
                                    >
                                      <Compass className="w-3 h-3" />
                                      <span>
                                        {isTracked ? t('trackingBusLive', language) : t('trackThisBus', language)}
                                      </span>
                                    </button>
                                  </div>

                                  {/* Row 2: Boarding Stop Arrival Time & Destination Arrival Time */}
                                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div>
                                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                        {t('boardingArrivalLabel', language)}
                                      </div>
                                      <div className="mt-0.5 flex items-center gap-1 font-mono-tabular text-xs font-bold text-[#1769df] dark:text-[#79aaff]">
                                        <Clock className="w-3 h-3 shrink-0" />
                                        <span>{boardingClock}</span>
                                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                          ({formatDuration(etaToOriginMin, hi)})
                                        </span>
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                        {t('destinationTimeLabel', language)}
                                      </div>
                                      <div className="mt-0.5 flex items-center gap-1 font-mono-tabular text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                        <Clock className="w-3 h-3 shrink-0" />
                                        <span>{destinationClock}</span>
                                        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                          ({formatDuration(rideMinutes, hi)})
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            }
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
          </div>
        </div>
      </aside>

      {/* Main Interactive Map Viewport */}
      <div
        ref={mapSectionRef}
        className="relative h-[400px] sm:h-[460px] lg:h-auto lg:flex-1 min-h-[340px]"
      >
        <InteractiveMap />
      </div>
    </div>
  );
};
