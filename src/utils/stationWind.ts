import type { KaaniPoint } from '../types/api';
import { sampleWind, type WindGrid } from './windField';

export interface StationWind {
  name: string;
  latitude: number;
  longitude: number;
  speedMph: number;
  flowDegrees: number;
}

/** The API reports where wind comes from. Map trails point where it is going. */
export function stationWinds(points: KaaniPoint[]): StationWind[] {
  const winds: StationWind[] = [];
  for (const { name, latitude, longitude, current } of points) {
    const speed = current?.wind_speed_mph;
    const from = current?.wind_direction_deg;
    if (latitude == null || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        longitude == null || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        speed == null || !Number.isFinite(speed) || speed < 0) continue;

    if (speed > 0 && (from == null || !Number.isFinite(from) || from < 0 || from > 360)) continue;
    winds.push({ name, latitude, longitude, speedMph: speed, flowDegrees: speed === 0 ? 0 : ((from ?? 0) + 180) % 360 });
  }
  return winds;
}

const KMH_PER_MPH = 1.609344;

/** Model wind at each station for a forecast hour, sampled from the hourly grid */
export function modelStationWinds(points: KaaniPoint[], grid: WindGrid): StationWind[] {
  const winds: StationWind[] = [];
  for (const { name, latitude, longitude } of points) {
    if (latitude == null || !Number.isFinite(latitude) ||
        longitude == null || !Number.isFinite(longitude)) continue;
    const w = sampleWind(grid, longitude, latitude);
    if (!w) continue;
    // u/v already point where the wind is going
    const [u, v] = w;
    winds.push({
      name,
      latitude,
      longitude,
      speedMph: Math.hypot(u, v) / KMH_PER_MPH,
      flowDegrees: (Math.atan2(u, v) * 180 / Math.PI + 360) % 360,
    });
  }
  return winds;
}
