import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';

import { CITIES } from '../data/transitData';
import { BusRoute, CityId, SimulatedBus, StopLocation } from '../types/transit';

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface PassengerLiveTrip {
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

interface CameraCommand {
  type: 'fitAll' | 'panToUser' | 'focusBus' | 'zoomIn' | 'zoomOut';
  coords?: LatLngPoint;
  nonce: number;
}

export interface LeafletTransitMapProps {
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
  hideRoutes: boolean;
  userLocation: LatLngPoint | null;
  cameraCommand: CameraCommand | null;
  onSelectRoute: (routeId: string) => void;
  onSelectStop: (stopId: string) => void;
  onSelectBus: (bus: SimulatedBus) => void;
}

const safeColor = (color: string | undefined, fallback = '#1769df') =>
  color && /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : fallback;

const makeIcon = (html: string, size: [number, number], anchor?: [number, number]) =>
  L.divIcon({
    html,
    className: 'wmb-leaflet-icon',
    iconSize: size,
    iconAnchor: anchor || [size[0] / 2, size[1] / 2],
  });

const createStopIcon = (
  color: string,
  size: number,
  badge: string,
) =>
  makeIcon(
    `<div style="
      width:${size}px;height:${size}px;
      border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      background:${badge ? color : '#ffffff'};
      border:3px solid ${color};
      color:#ffffff;font-size:10px;font-weight:900;
      box-shadow:0 2px 5px rgba(15,23,42,.35);
      box-sizing:border-box;
    ">${badge}</div>`,
    [size, size],
  );

const createLiveGpsIcon = (heading: number | null) =>
  makeIcon(
    `<div style="display:flex;flex-direction:column;align-items:center;">
      <div style="
        width:40px;height:40px;border-radius:50%;
        background:#16a34a;border:3px solid white;
        box-shadow:0 3px 9px rgba(0,0,0,.35);
        display:flex;align-items:center;justify-content:center;
        font-size:21px;
        transform:rotate(${Number.isFinite(heading) ? heading : 0}deg);
      ">🚍</div>
    </div>`,
    [44, 44],
  );

const createSimulatedBusIcon = (
  color: string,
  heading: number,
  selected: boolean,
  tracked: boolean,
) => {
  const width = tracked ? 44 : selected ? 40 : 34;
  const height = tracked ? 52 : selected ? 48 : 40;

  return makeIcon(
    `<div style="
      position:relative;width:${width}px;height:${height}px;
      display:flex;align-items:center;justify-content:center;
      ${tracked ? 'filter:drop-shadow(0 0 7px rgba(23,105,223,.8));' : ''}
    ">
      ${tracked ? `<span style="
        position:absolute;width:54px;height:54px;border-radius:50%;
        background:rgba(23,105,223,.25);
      "></span>` : ''}
      <svg viewBox="0 0 40 48" width="100%" height="100%"
        style="position:relative;transform:rotate(${Math.round(heading)}deg);
        filter:drop-shadow(0 3px 5px rgba(15,23,42,.4));">
        <path d="M9 11 L5.5 10 L5.5 13.5 L9 13 Z" fill="#0f172a"/>
        <path d="M31 11 L34.5 10 L34.5 13.5 L31 13 Z" fill="#0f172a"/>
        <rect x="9" y="3" width="22" height="42" rx="6.5"
          fill="${color}" stroke="#ffffff" stroke-width="2.2"/>
        <rect x="11.5" y="7" width="17" height="34" rx="4.5"
          fill="#f8fafc" fill-opacity=".92"/>
        <path d="M11.5 11.5 Q20 7.5 28.5 11.5 L27.5 15.5 Q20 13.5 12.5 15.5Z"
          fill="#0f172a"/>
        <rect x="14" y="18.5" width="12" height="7" rx="2"
          fill="${color}"/>
        <rect x="14" y="27.5" width="12" height="6.5" rx="2"
          fill="${color}"/>
        <rect x="13" y="36.5" width="14" height="3" rx="1.2"
          fill="#1e293b"/>
        <rect x="11.5" y="3.5" width="4" height="2" rx="1"
          fill="#fef08a"/>
        <rect x="24.5" y="3.5" width="4" height="2" rx="1"
          fill="#fef08a"/>
        <circle cx="20" cy="24.5" r="2.8"
          fill="#22c55e" stroke="#ffffff" stroke-width="1.2"/>
      </svg>
    </div>`,
    [width, height],
  );
};

const createUserLocationIcon = () =>
  makeIcon(
    `<div style="
      width:16px;height:16px;border-radius:50%;
      background:#1769df;border:3px solid white;
      box-shadow:0 0 0 6px rgba(23,105,223,.24);
    "></div>`,
    [28, 28],
  );

const MapCameraController: React.FC<{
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
  const previousCity = useRef(cityId);
  const previousCommand = useRef<number | null>(null);
  const previousRoute = useRef(selectedRouteId);

  useEffect(() => {
    if (previousCity.current !== cityId) {
      previousCity.current = cityId;
      map.setView(CITIES.jharkhand.center, CITIES.jharkhand.zoom);
    }
  }, [cityId, map]);

 useEffect(() => {
  // Never allow route fitting to override a GPS tracking request.
  if (cameraCommand?.type === 'focusBus') {
    previousRoute.current = selectedRouteId;
    return;
  }

  if (selectedRouteId && previousRoute.current !== selectedRouteId) {
    const route = cityRoutes.find((item) => item.id === selectedRouteId);

    if (route?.path.length) {
      map.fitBounds(
        L.latLngBounds(
          route.path.map(([lat, lng]) => [lat, lng] as L.LatLngTuple)
        ),
        { padding: [60, 60], maxZoom: 14 }
      );
    }
  }

  previousRoute.current = selectedRouteId;
}, [selectedRouteId, cityRoutes, map, cameraCommand]);

  useEffect(() => {
    if (!followSelectedBus || !selectedBusId) return;

    const bus = cityBuses.find((item) => item.id === selectedBusId);
    if (bus) {
      map.panTo([bus.lat, bus.lng]);
      if (map.getZoom() < 13) map.setZoom(13);
    }
  }, [followSelectedBus, selectedBusId, cityBuses, map]);

  useEffect(() => {
    if (!cameraCommand || previousCommand.current === cameraCommand.nonce) return;

    previousCommand.current = cameraCommand.nonce;

    switch (cameraCommand.type) {
      case 'fitAll': {
        const points = cityRoutes.flatMap((route) => route.path);
        if (points.length) {
          map.fitBounds(
            L.latLngBounds(
              points.map(([lat, lng]) => [lat, lng] as L.LatLngTuple)
            ),
            {
              padding: [55, 55],
              maxZoom: 12,
            }
          );
        } else {
          map.setView(CITIES.jharkhand.center, CITIES.jharkhand.zoom);
        }
        break;
      }
      case 'panToUser':
        if (cameraCommand.coords) {
          map.setView(
            [cameraCommand.coords.lat, cameraCommand.coords.lng],
            Math.max(map.getZoom(), 14),
          );
        }
        break;
        case 'focusBus':
  if (cameraCommand.coords) {
    console.log('[TRACK DEBUG] Leaflet received GPS focus:', cameraCommand.coords);
    map.stop();

    map.setView(
      [cameraCommand.coords.lat, cameraCommand.coords.lng],
      17,
      { animate: false }
    );
  }
  break;
  break;
      case 'zoomIn':
        map.setZoom(Math.min(map.getZoom() + 1, 19));
        break;
      case 'zoomOut':
        map.setZoom(Math.max(map.getZoom() - 1, 4));
        break;
        
    }
  }, [cameraCommand, cityId, cityRoutes, map]);

  return null;
};

export const LeafletTransitMap: React.FC<LeafletTransitMapProps> = ({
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
  hideRoutes,
  userLocation,
  cameraCommand,
  onSelectRoute,
  onSelectStop,
  onSelectBus,
}) => {
  const activeRoute = useMemo(
    () => cityRoutes.find((route) => route.id === selectedRouteId) ?? null,
    [cityRoutes, selectedRouteId],
  );

  const initialCenter = CITIES.jharkhand.center;

  return (
    <MapContainer
      center={initialCenter}
      zoom={CITIES.jharkhand.zoom}
      minZoom={4}
      maxZoom={19}
      zoomControl={false}
      scrollWheelZoom
      className="w-full h-full"
      style={{ width: '100%', height: '100%', background: theme === 'dark' ? '#0f172a' : '#e2e8f0' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapCameraController
        cityId={cityId}
        cityRoutes={cityRoutes}
        cityBuses={cityBuses}
        selectedRouteId={selectedRouteId}
        selectedBusId={selectedBusId}
        followSelectedBus={followSelectedBus}
        cameraCommand={cameraCommand}
      />

      {!hideRoutes && cityRoutes.map((route) => {
        const selected = selectedRouteId === route.id;
        const dimmed = selectedRouteId !== null && !selected;
        const positions = route.path as L.LatLngExpression[];

        return (
          <React.Fragment key={route.id}>
            <Polyline
              positions={positions}
              pathOptions={{
                color: theme === 'dark' ? '#0f172a' : '#ffffff',
                weight: selected ? 10 : dimmed ? 5 : 7,
                opacity: dimmed ? 0.35 : 0.88,
              }}
            />
            <Polyline
              positions={positions}
              pathOptions={{
                color: safeColor(route.color),
                weight: selected ? 6 : dimmed ? 3 : 4.5,
                opacity: dimmed ? 0.28 : 0.95,
              }}
              eventHandlers={{
                click: () => onSelectRoute(route.id),
              }}
            />
          </React.Fragment>
        );
      })}

      {cityStops.map((stop) => {
        const onActiveRoute = !activeRoute || activeRoute.stopIds.includes(stop.id);
        const selected = selectedStopId === stop.id;
        const origin = originStopId === stop.id;
        const destination = destinationStopId === stop.id;

        const color = origin
          ? '#1769df'
          : destination
            ? '#65a30d'
            : selected
              ? '#092766'
              : activeRoute
                ? safeColor(activeRoute.color)
                : '#1e293b';

        const size = selected || origin || destination ? 20 : 14;
        const badge = origin ? 'A' : destination ? 'B' : '';
        const label = language === 'hi' ? stop.nameHi : stop.name;

        return (
          <Marker
            key={stop.id}
            position={[stop.lat, stop.lng]}
            icon={createStopIcon(color, size, badge)}
            opacity={onActiveRoute ? 1 : 0.38}
            zIndexOffset={selected || origin || destination ? 600 : 200}
            eventHandlers={{
              click: () => onSelectStop(stop.id),
            }}
          >
            <Tooltip permanent direction="bottom" offset={[0, 8]}>
              {label}
            </Tooltip>
          </Marker>
        );
      })}

           {liveTrips
        .filter((trip) => {
          if (!selectedBusId) return true;

          const selectedBus = cityBuses.find(
            (bus) => bus.id === selectedBusId,
          );

          return (
            selectedBus !== undefined &&
            trip.busNumber.trim().toUpperCase() ===
              selectedBus.number.trim().toUpperCase()
          );
        })
        .map((trip) => (
          <Marker
            key={`fleet-live-${trip.busId}`}
            position={[trip.lat, trip.lng]}
            icon={createLiveGpsIcon(trip.heading)}
            zIndexOffset={1100}
          >
            <Tooltip direction="top">
              <strong>{trip.busNumber}</strong>
              <br />
              {trip.route || 'Live GPS'}
              {trip.speed !== null ? ` · ${trip.speed} km/h` : ''}
            </Tooltip>
          </Marker>
        ))}

      

      {userLocation && (
        <Marker
          position={[userLocation.lat, userLocation.lng]}
          icon={createUserLocationIcon()}
          zIndexOffset={800}
        >
          <Tooltip>{language === 'hi' ? 'मेरा स्थान' : 'My Location'}</Tooltip>
        </Marker>
      )}
    </MapContainer>
  );
};

