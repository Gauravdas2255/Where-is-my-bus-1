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
import {
  PassengerLiveTrip,
  PassengerScheduledBus,
  useApp,
} from '../context/AppContext';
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
    liveTrips,
    scheduledBuses,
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
  const [originScheduleStop, setOriginScheduleStop] = useState('');
  const [destinationScheduleStop, setDestinationScheduleStop] = useState('');
    const [selectedScheduledBus, setSelectedScheduledBus] =
    useState<PassengerScheduledBus | null>(null);
const [scheduledTrackRequest, setScheduledTrackRequest] = useState(0);
const [selectedLiveTrip, setSelectedLiveTrip] =
  useState<PassengerLiveTrip | null>(null);
      const selectedScheduledGpsTrip = useMemo(() => {
    if (!selectedScheduledBus) return null;

    const normalize = (value: string) =>
      value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

    const now = Date.now();

    return (
      liveTrips.find((trip) => {
        const age = now - trip.updatedAt;

        return (
          normalize(trip.busNumber) ===
            normalize(selectedScheduledBus.busNumber) &&
          trip.isActive === true &&
          Number.isFinite(trip.updatedAt) &&
          age >= 0 &&
          age <= 90_000
        );
      }) || null
    );
  }, [selectedScheduledBus, liveTrips]);
  const selectedLiveGpsTrip = useMemo(() => {
  if (!selectedLiveTrip) return null;

  const now = Date.now();

  return (
    liveTrips.find((trip) => {
      const age = now - trip.updatedAt;

      return (
        trip.busId === selectedLiveTrip.busId &&
        trip.isActive === true &&
        Number.isFinite(trip.updatedAt) &&
        age >= 0 &&
        age <= 90_000
      );
    }) || null
  );
}, [selectedLiveTrip, liveTrips]);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const hi = language === 'hi';

  const cityStops = useMemo(() => stops.filter((s) => s.cityId === cityId), [stops, cityId]);
  // Passenger choices come only from active operator-published schedules.
const normalizeStopName = (value: string) =>
  value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const liveScheduledBusNumbers = useMemo(() => {
  const now = Date.now();

  return new Set(
    liveTrips
      .filter((trip) => {
        const age = now - trip.updatedAt;

        return (
          trip.isActive === true &&
          Number.isFinite(trip.updatedAt) &&
          age >= 0 &&
          age <= 90_000 &&
          Number.isFinite(trip.lat) &&
          Number.isFinite(trip.lng)
        );
      })
      .map((trip) =>
        trip.busNumber.toUpperCase().replace(/[^A-Z0-9]/g, '')
      )
  );
}, [liveTrips]);

const operatorStopOptions = useMemo(() => {
  const uniqueStops = new Map<string, string>();

  scheduledBuses.forEach((bus) => {
    const stops =
      Array.isArray(bus.stops) && bus.stops.length >= 2
        ? bus.stops
        : [bus.from, bus.to];

    stops.forEach((name) => {
      const cleaned = String(name || '').trim();
      const key = normalizeStopName(cleaned);

      if (key && !uniqueStops.has(key)) {
        uniqueStops.set(key, cleaned);
      }
    });
  });

  return Array.from(uniqueStops.values()).sort((a, b) =>
    a.localeCompare(b)
  );
}, [scheduledBuses]);

const destinationStopOptions = useMemo(() => {
  if (!originScheduleStop) return [];

  const originKey = normalizeStopName(originScheduleStop);
  const reachable = new Map<string, string>();

  scheduledBuses.forEach((bus) => {
    const stops =
      Array.isArray(bus.stops) && bus.stops.length >= 2
        ? bus.stops
        : [bus.from, bus.to];

    const fromIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === normalizeStopName(bus.from)
    );

    const toIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === normalizeStopName(bus.to)
    );

    const selectedIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === originKey
    );

    if (
      fromIndex === -1 ||
      toIndex === -1 ||
      selectedIndex === -1 ||
      fromIndex === toIndex
    ) return;

    const direction = Math.sign(toIndex - fromIndex);

    if (
      (selectedIndex - fromIndex) * direction < 0 ||
      (toIndex - selectedIndex) * direction <= 0
    ) return;

    for (
      let index = selectedIndex + direction;
      direction > 0 ? index <= toIndex : index >= toIndex;
      index += direction
    ) {
      const name = String(stops[index] || '').trim();
      const key = normalizeStopName(name);

      if (key && !reachable.has(key)) {
        reachable.set(key, name);
      }
    }
  });

  return Array.from(reachable.values()).sort((a, b) =>
    a.localeCompare(b)
  );
}, [scheduledBuses, originScheduleStop]);
  const cityRoutes = useMemo(() => routes.filter((r) => r.cityId === cityId), [routes, cityId]);
  const cityBuses = useMemo(() => buses.filter((b) => b.cityId === cityId), [buses, cityId]);

  const stopsById = useMemo(() => new Map(cityStops.map((s) => [s.id, s])), [cityStops]);
  const routesById = useMemo(() => new Map(cityRoutes.map((r) => [r.id, r])), [cityRoutes]);

  const selectedStop = selectedStopId ? stopsById.get(selectedStopId) || null : null;
  const selectedBus = selectedBusId ? cityBuses.find((b) => b.id === selectedBusId) || null : null;
  const selectedBusRoute = selectedBus ? routesById.get(selectedBus.routeId) || null : null;

  const originStop = originScheduleStop
  ? cityStops.find(
      (stop) =>
        normalizeStopName(stop.name) === normalizeStopName(originScheduleStop)
    ) || null
  : originStopId
    ? stopsById.get(originStopId) || null
    : null;

const destinationStop = destinationScheduleStop
  ? cityStops.find(
      (stop) =>
        normalizeStopName(stop.name) === normalizeStopName(destinationScheduleStop)
    ) || null
  : destinationStopId
    ? stopsById.get(destinationStopId) || null
    : null;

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

  

    // Published Operator schedules matching the Passenger's selected stops.
 const scheduledMatches = useMemo(() => {
  if (!originScheduleStop || !destinationScheduleStop) return [];

  const passengerFrom = normalizeStopName(originScheduleStop);
  const passengerTo = normalizeStopName(destinationScheduleStop);

  if (!passengerFrom || !passengerTo || passengerFrom === passengerTo) {
    return [];
  }

  return scheduledBuses.filter((bus) => {
    const stops =
      Array.isArray(bus.stops) && bus.stops.length >= 2
        ? bus.stops
        : [bus.from, bus.to];

    const scheduleFromIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === normalizeStopName(bus.from)
    );

    const scheduleToIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === normalizeStopName(bus.to)
    );

    const passengerFromIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === passengerFrom
    );

    const passengerToIndex = stops.findIndex(
      (stop) => normalizeStopName(stop) === passengerTo
    );

    if (
      scheduleFromIndex === -1 ||
      scheduleToIndex === -1 ||
      passengerFromIndex === -1 ||
      passengerToIndex === -1
    ) return false;

    const direction = Math.sign(scheduleToIndex - scheduleFromIndex);

    return (
      direction !== 0 &&
      (passengerFromIndex - scheduleFromIndex) * direction >= 0 &&
      (scheduleToIndex - passengerToIndex) * direction >= 0 &&
      (passengerToIndex - passengerFromIndex) * direction > 0
    );
  });
}, [scheduledBuses, originScheduleStop, destinationScheduleStop]);

  // Passenger journey results must come from published Firebase schedules.
const liveTripMatches: Array<{
  trip: PassengerLiveTrip;
  route: BusRoute;
}> = [];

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
  setSelectedLiveTrip(null);
  setSelectedScheduledBus(null);
  setSelectedBusId(bus.id);
  setSelectedRouteId(bus.routeId);
  setSelectedStopId(null);
  setFollowSelectedBus(false);
};

const handleTrackBus = (bus: SimulatedBus) => {
  setSelectedLiveTrip(null);
  setSelectedScheduledBus(null);
  setSelectedBusId(bus.id);
  setSelectedRouteId(bus.routeId);
  setSelectedStopId(null);
  setFollowSelectedBus(true);

  if (window.innerWidth < 1024) {
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
};

const handleChooseScheduledBus = (bus: PassengerScheduledBus) => {
  setSelectedLiveTrip(null);
  setSelectedScheduledBus(bus);
  setSelectedRouteId(null);
  setSelectedBusId(null);
  setSelectedStopId(null);
  setFollowSelectedBus(false);

  if (window.innerWidth < 1024) {
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
};

const handleTrackLiveTrip = (
  trip: PassengerLiveTrip,
  route: BusRoute
) => {
  setSelectedLiveTrip(trip);
  setSelectedScheduledBus(null);
  setSelectedBusId(null);
  setSelectedRouteId(route.id);
  setSelectedStopId(null);
  setFollowSelectedBus(false);
  setScheduledTrackRequest((current) => current + 1);

  if (window.innerWidth < 1024) {
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
};
 const handlePlanSubmit = (e: React.FormEvent) => {
  e.preventDefault();
  setPlanSubmitted(true);
};

 const handleSwapStops = () => {
  const previousFrom = originScheduleStop;
  const previousTo = destinationScheduleStop;

  setOriginScheduleStop(previousTo);
  setDestinationScheduleStop(previousFrom);

  const newOrigin = cityStops.find(
    (stop) =>
      normalizeStopName(stop.name) === normalizeStopName(previousTo)
  );

  const newDestination = cityStops.find(
    (stop) =>
      normalizeStopName(stop.name) === normalizeStopName(previousFrom)
  );

  setOriginStopId(newOrigin?.id ?? '');
  setDestinationStopId(newDestination?.id ?? '');
  setPlanSubmitted(false);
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

                    {/* Selected Operator-Published Scheduled Bus Details */}
          
{selectedScheduledBus && (
  <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-slate-800/80 space-y-3">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200">
          Published Schedule
        </span>

        <h3 className="text-base font-bold text-[#092766] dark:text-white mt-2">
          {selectedScheduledBus.busName}
        </h3>

        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {selectedScheduledBus.companyName}
        </p>

        <p className="text-xs font-mono font-bold mt-1 text-slate-700 dark:text-slate-200">
          {selectedScheduledBus.busNumber}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setSelectedScheduledBus(null)}
        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white"
        aria-label="Close scheduled bus details"
      >
        <X className="w-4 h-4" />
      </button>
    </div>

    <div className="grid grid-cols-2 gap-2 text-xs">
      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        <div className="text-slate-500 dark:text-slate-400">From</div>
        <div className="font-bold mt-1 text-slate-900 dark:text-white">
          {selectedScheduledBus.from || selectedScheduledBus.origin}
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        <div className="text-slate-500 dark:text-slate-400">To</div>
        <div className="font-bold mt-1 text-slate-900 dark:text-white">
          {selectedScheduledBus.to || selectedScheduledBus.destination}
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        <div className="text-slate-500 dark:text-slate-400">Departure</div>
        <div className="font-bold text-[#1769df] mt-1">
          {selectedScheduledBus.departure || 'Not published'}
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        <div className="text-slate-500 dark:text-slate-400">Arrival</div>
        <div className="font-bold text-emerald-600 dark:text-emerald-400 mt-1">
          {selectedScheduledBus.arrival || 'Not published'}
        </div>
      </div>
    </div>

    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Route</span>
        <strong className="text-slate-900 dark:text-white text-right">
          {selectedScheduledBus.routeCode || selectedScheduledBus.routeName}
        </strong>
      </div>

      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Bus type</span>
        <strong className="text-slate-900 dark:text-white">
          {selectedScheduledBus.busType}
        </strong>
      </div>

      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Distance</span>
        <strong className="text-slate-900 dark:text-white">
          {selectedScheduledBus.distanceKm !== null
            ? `${selectedScheduledBus.distanceKm} km`
            : 'Not available'}
        </strong>
      </div>

      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Stops</span>
        <strong className="text-slate-900 dark:text-white">
          {selectedScheduledBus.stopsCount !== null
            ? selectedScheduledBus.stopsCount
            : 'Not available'}
        </strong>
      </div>

      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Capacity</span>
        <strong className="text-slate-900 dark:text-white">
          {selectedScheduledBus.capacity !== null
            ? selectedScheduledBus.capacity
            : 'Not available'}
        </strong>
      </div>

      <div className="flex justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Fare</span>
        <strong className="text-base text-emerald-600 dark:text-emerald-400">
          {selectedScheduledBus.fare !== null
            ? `₹${selectedScheduledBus.fare}`
            : 'Not available'}
        </strong>
      </div>
    </div>

    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            selectedScheduledGpsTrip
              ? 'bg-emerald-500'
              : 'bg-slate-400'
          }`}
        />
        Live GPS Tracking
      </div>

      <p className="text-xs mt-2 text-slate-600 dark:text-slate-300">
        {selectedScheduledGpsTrip
          ? 'Live GPS location is available for this bus.'
          : 'This bus is scheduled, but a recent active Driver GPS location is not available.'}
      </p>

      {selectedScheduledGpsTrip && (
        <>
          <div className="mt-2 text-xs space-y-1 text-slate-600 dark:text-slate-300">
            <div>
              Last GPS update:{' '}
              {new Date(
                selectedScheduledGpsTrip.updatedAt
              ).toLocaleTimeString()}
            </div>

            {selectedScheduledGpsTrip.speed !== null && (
              <div>
                Current reported speed:{' '}
                {selectedScheduledGpsTrip.speed} km/h
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
  if (!selectedScheduledGpsTrip) return;
 setScheduledTrackRequest((current) => current + 1);
if (window.innerWidth < 1024) {
    mapSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
}}
            className="mt-3 w-full px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            Track Bus
          </button>
        </>
      )}
    </div>
  </div>
)}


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
  value={originScheduleStop}
  onChange={(e) => {
    const value = e.target.value;
    setOriginScheduleStop(value);

    const matchedStop = cityStops.find(
      (stop) =>
        normalizeStopName(stop.name) === normalizeStopName(value)
    );

    setOriginStopId(matchedStop?.id ?? '');
    setDestinationScheduleStop('');
    setSelectedScheduledBus(null);
    setPlanSubmitted(false);
  }}
  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1769df]"
>
  <option value="">
    {t('fromPlaceholder', language)}
  </option>

 {operatorStopOptions.map((name) => (
  <option key={normalizeStopName(name)} value={name}>
    {name}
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
  value={destinationScheduleStop}
  onChange={(e) => {
    const value = e.target.value;
    setDestinationScheduleStop(value);

    const matchedStop = cityStops.find(
      (stop) =>
        normalizeStopName(stop.name) === normalizeStopName(value)
    );

    setDestinationStopId(matchedStop?.id ?? '');
    setPlanSubmitted(false);
  }}
  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1769df]"
>
  <option value="">{t('toPlaceholder', language)}</option>

  {destinationStopOptions.map((name) => (
    <option key={normalizeStopName(name)} value={name}>
      {name}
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

            {originScheduleStop &&
  destinationScheduleStop &&
  normalizeStopName(originScheduleStop) ===
    normalizeStopName(destinationScheduleStop) && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {t('chooseDifferentStops', language)}
              </p>
            )}

            {(planSubmitted ||
  (originScheduleStop && destinationScheduleStop)) &&
  originScheduleStop &&
  destinationScheduleStop &&
  normalizeStopName(originScheduleStop) !==
    normalizeStopName(destinationScheduleStop) && (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>
                      {t('busesOnRoute', language)} 
                     {scheduledMatches.length}
                    </span>
                    {originScheduleStop && destinationScheduleStop && (
  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate ml-2">
    {originScheduleStop} → {destinationScheduleStop}
  </span>
)}
                    
                  </div>

                  {scheduledMatches.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {t('noMatchingRoute', language)}
                    </p>
                  ) : (
                    <>
                    {scheduledMatches.map((bus) => (
                      <button
  type="button"
  key={`${bus.companyId}-${bus.scheduleId}`}
  onClick={() => handleChooseScheduledBus(bus)}
  className={`w-full text-left p-3 rounded-xl border space-y-3 transition-all ${
    selectedScheduledBus?.scheduleId === bus.scheduleId &&
    selectedScheduledBus?.companyId === bus.companyId
      ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-900 bg-blue-50 dark:bg-blue-950/30'
      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-blue-400'
  }`}
>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#092766] dark:text-white">
                              {bus.busName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {bus.companyName}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
  <span className="px-2 py-1 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
    Scheduled
  </span>

  <span
    className={`px-2 py-1 rounded text-[10px] font-bold ${
      liveScheduledBusNumbers.has(
        bus.busNumber.toUpperCase().replace(/[^A-Z0-9]/g, '')
      )
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
        : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
    }`}
  >
    {liveScheduledBusNumbers.has(
      bus.busNumber.toUpperCase().replace(/[^A-Z0-9]/g, '')
    )
      ? 'LIVE'
      : 'NOT LIVE'}
  </span>
</div>
                        </div>

                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-700 font-mono font-bold">
                            {bus.busNumber}
                          </span>
                          <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-700">
                            {bus.busType}
                          </span>
                          {bus.routeCode && (
                            <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-700">
                              {bus.routeCode}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-700 pt-3">
                          <div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Departure
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-sm font-bold text-[#1769df]">
                              <Clock className="w-3 h-3" />
                              {bus.departure || 'Not published'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Arrival
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                              <Clock className="w-3 h-3" />
                              {bus.arrival || 'Not published'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-700 pt-2">
                          <span className="text-slate-500 dark:text-slate-400">
                            {bus.from} → {bus.to}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-white">
                            {bus.fare !== null ? `₹${bus.fare}` : 'Fare unavailable'}
                          </span>
                        </div>
                      </button>
                    ))}
                      {liveTripMatches.map(({ trip, route }) => {
  const normalizeBusNumber = (value: string) =>
    value.toUpperCase().replace(/[^A-Z0-9]/g, '');

  const matchingSchedule = scheduledMatches.find(
    (bus) =>
      normalizeBusNumber(bus.busNumber) ===
      normalizeBusNumber(trip.busNumber)
  );

  return (
    <div
      key={`live-${trip.busId}`}
      className={`w-full p-3 rounded-xl border space-y-3 ${
        selectedLiveTrip?.busId === trip.busId
          ? 'border-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900 bg-emerald-50 dark:bg-emerald-950/30'
          : 'border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-800/60'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#092766] dark:text-white">
            {trip.busNumber}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {trip.route}
          </div>
        </div>

        <span className="px-2 py-1 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
          LIVE GPS
        </span>
      </div>

      {matchingSchedule ? (
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Operator</div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.companyName}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Bus type</div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.busType}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Capacity</div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.capacity !== null
                ? `${matchingSchedule.capacity} seats`
                : 'Not provided'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">Fare</div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.fare !== null
                ? `₹${matchingSchedule.fare}`
                : 'Not published'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Boarding stop
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.from}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Scheduled departure
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.departure || 'Not published'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Destination
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.to}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Destination arrival
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.arrival || 'Not published'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Route stops
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.stopsCount !== null
                ? matchingSchedule.stopsCount
                : 'Not provided'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Distance
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              {matchingSchedule.distanceKm !== null
                ? `${matchingSchedule.distanceKm} km`
                : 'Not provided'}
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Boarding arrival time
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              Not published separately
            </div>
          </div>

          <div>
            <div className="text-slate-500 dark:text-slate-400">
              Journey duration
            </div>
            <div className="font-semibold text-slate-800 dark:text-white">
              Not published
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Live GPS is available, but no matching published schedule was found.
        </p>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
        {trip.speed !== null && (
          <span>Speed: {trip.speed} km/h</span>
        )}

        <span>
          Updated: {new Date(trip.updatedAt).toLocaleTimeString()}
        </span>
      </div>

      <button
        type="button"
        onClick={() => handleTrackLiveTrip(trip, route)}
        className="w-full px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
      >
        <span className="inline-flex items-center justify-center gap-2">
          <Compass className="w-4 h-4" />
          Track Live Bus
        </span>
      </button>
    </div>
  );
})}
                    </>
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
        <InteractiveMap
  focusLocation={
    selectedLiveGpsTrip
      ? {
          lat: selectedLiveGpsTrip.lat,
          lng: selectedLiveGpsTrip.lng,
        }
      : selectedScheduledGpsTrip
        ? {
            lat: selectedScheduledGpsTrip.lat,
            lng: selectedScheduledGpsTrip.lng,
          }
        : null
  }
  focusLocationNonce={scheduledTrackRequest}
/>
      </div>
    </div>
  );
};
