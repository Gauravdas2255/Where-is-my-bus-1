import { BusRoute, SimulatedBus, StopLocation } from '../types/transit';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function getRouteLengthKm(path: [number, number][]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += haversineKm(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]);
  }
  return total;
}

export function getPointAlongRoute(
  path: [number, number][],
  progress: number,
  direction: 1 | -1
): { lat: number; lng: number; headingDeg: number } {
  if (path.length === 0) return { lat: 22.8046, lng: 86.2029, headingDeg: 0 };
  if (path.length === 1) return { lat: path[0][0], lng: path[0][1], headingDeg: 0 };

  const clamped = Math.max(0, Math.min(1, progress));
  const segLengths: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const len = Math.max(0.0001, haversineKm(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]));
    segLengths.push(len);
    totalLen += len;
  }

  let targetDist = clamped * totalLen;
  for (let i = 0; i < segLengths.length; i++) {
    if (targetDist <= segLengths[i] || i === segLengths.length - 1) {
      const t = Math.max(0, Math.min(1, targetDist / segLengths[i]));
      const [lat1, lng1] = path[i];
      const [lat2, lng2] = path[i + 1];
      const lat = lat1 + (lat2 - lat1) * t;
      const lng = lng1 + (lng2 - lng1) * t;
      const headingDeg =
        direction === 1
          ? computeBearingDeg(lat1, lng1, lat2, lng2)
          : computeBearingDeg(lat2, lng2, lat1, lng1);
      return { lat, lng, headingDeg };
    }
    targetDist -= segLengths[i];
  }

  return { lat: path[0][0], lng: path[0][1], headingDeg: 0 };
}

/** Find normalized [0..1] position of each stop along a route path */
export function getStopProgressMap(route: BusRoute, stopsById: Map<string, StopLocation>): Map<string, number> {
  const result = new Map<string, number>();
  const path = route.path;
  if (path.length < 2) return result;

  const cumDist: number[] = [0];
  for (let i = 0; i < path.length - 1; i++) {
    cumDist.push(cumDist[i] + haversineKm(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]));
  }
  const totalDist = cumDist[cumDist.length - 1] || 1;

  for (const stopId of route.stopIds) {
    const stop = stopsById.get(stopId);
    if (!stop) continue;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < path.length; i++) {
      const d = haversineKm(stop.lat, stop.lng, path[i][0], path[i][1]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    result.set(stopId, cumDist[bestIdx] / totalDist);
  }
  return result;
}

/** Compute next stop ID & ETA in minutes for a bus */
export function computeBusNextStop(
  bus: Pick<SimulatedBus, 'progress' | 'direction' | 'speedKmh' | 'routeId'>,
  route: BusRoute,
  stopsById: Map<string, StopLocation>
): { nextStopId: string; etaMinutes: number; distanceKm: number } {
  const stopProgress = getStopProgressMap(route, stopsById);
  const totalKm = Math.max(1, getRouteLengthKm(route.path));
  const speedKmPerMin = Math.max(12, bus.speedKmh) / 60;

  const orderedStops = bus.direction === 1 ? route.stopIds : [...route.stopIds].reverse();
  for (const stopId of orderedStops) {
    const sp = stopProgress.get(stopId) ?? 0;
    if (bus.direction === 1 && sp >= bus.progress - 0.01) {
      const distKm = Math.max(0.05, (sp - bus.progress) * totalKm);
      return {
        nextStopId: stopId,
        etaMinutes: Math.max(1, Math.round(distKm / speedKmPerMin)),
        distanceKm: distKm,
      };
    }
    if (bus.direction === -1 && sp <= bus.progress + 0.01) {
      const distKm = Math.max(0.05, (bus.progress - sp) * totalKm);
      return {
        nextStopId: stopId,
        etaMinutes: Math.max(1, Math.round(distKm / speedKmPerMin)),
        distanceKm: distKm,
      };
    }
  }

  const fallbackId = orderedStops[orderedStops.length - 1] || route.stopIds[0];
  return { nextStopId: fallbackId, etaMinutes: 1, distanceKm: 0.3 };
}

/** Estimate ETA in minutes from a bus's current progress to a target stop on its route */
export function estimateBusEtaToStop(
  bus: SimulatedBus,
  route: BusRoute,
  targetStopId: string,
  stopsById: Map<string, StopLocation>
): { etaMinutes: number; distanceKm: number; stopsAway: number } | null {
  if (!route.stopIds.includes(targetStopId)) return null;
  const stopProgress = getStopProgressMap(route, stopsById);
  const targetProg = stopProgress.get(targetStopId);
  if (targetProg === undefined) return null;

  const totalKm = Math.max(1, getRouteLengthKm(route.path));
  const speedKmPerMin = Math.max(15, bus.speedKmh) / 60;

  let deltaProg: number;
  if (bus.direction === 1) {
    deltaProg = targetProg >= bus.progress ? targetProg - bus.progress : (1 - bus.progress) + (1 - targetProg);
  } else {
    deltaProg = targetProg <= bus.progress ? bus.progress - targetProg : bus.progress + targetProg;
  }

  const distKm = Math.max(0.08, deltaProg * totalKm);
  const etaMinutes = Math.max(1, Math.round(distKm / speedKmPerMin));
  const stopsAway = Math.max(0, Math.round(deltaProg * (route.stopIds.length - 1)));
  return { etaMinutes, distanceKm: distKm, stopsAway };
}

/**
 * Estimate sequential arrival times at boarding stop and destination stop
 * along a route so destination time is always strictly after boarding arrival time.
 */
export function estimateBusJourneyBetweenStops(
  bus: SimulatedBus,
  route: BusRoute,
  originStopId: string,
  destStopId: string,
  stopsById: Map<string, StopLocation>
): {
  etaToOriginMin: number;
  etaToDestMin: number;
  rideMinutes: number;
  distanceKm: number;
} | null {
  const oIdx = route.stopIds.indexOf(originStopId);
  const dIdx = route.stopIds.indexOf(destStopId);
  if (oIdx === -1 || dIdx === -1 || oIdx === dIdx) return null;

  const stopProgress = getStopProgressMap(route, stopsById);
  const originProg = stopProgress.get(originStopId);
  const destProg = stopProgress.get(destStopId);
  if (originProg === undefined || destProg === undefined) return null;

  const requiredDir: 1 | -1 = dIdx > oIdx ? 1 : -1;
  const totalKm = Math.max(1, getRouteLengthKm(route.path));
  const speedKmPerMin = Math.max(15, bus.speedKmh) / 60;

  let deltaToOrigin: number;
  if (requiredDir === 1) {
    if (bus.direction === 1 && bus.progress <= originProg + 0.01) {
      deltaToOrigin = Math.max(0, originProg - bus.progress);
    } else if (bus.direction === -1) {
      deltaToOrigin = bus.progress + originProg;
    } else {
      deltaToOrigin = (1 - bus.progress) + 1 + originProg;
    }
  } else {
    if (bus.direction === -1 && bus.progress >= originProg - 0.01) {
      deltaToOrigin = Math.max(0, bus.progress - originProg);
    } else if (bus.direction === 1) {
      deltaToOrigin = (1 - bus.progress) + (1 - originProg);
    } else {
      deltaToOrigin = bus.progress + 1 + (1 - originProg);
    }
  }

  const legDelta = Math.abs(destProg - originProg);
  const etaToOriginMin = Math.max(1, Math.round((deltaToOrigin * totalKm) / speedKmPerMin));
  const legKm = Math.max(1, legDelta * totalKm);
  const rideMinutes = Math.max(4, Math.round(legKm / speedKmPerMin));

  return {
    etaToOriginMin,
    etaToDestMin: etaToOriginMin + rideMinutes,
    rideMinutes,
    distanceKm: legKm,
  };
}
