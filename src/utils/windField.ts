// Hourly model wind grids written at build time by scripts/fetch-wind.mjs (public/wind/)

export interface WindIndex {
  source: string;
  /** Forecast model behind the data, e.g. "GFS" */
  model?: string;
  generated_at: string;
  lat0: number;
  lon0: number;
  step: number;
  nx: number;
  ny: number;
  /** Available hours as "YYYYMMDDTHH" (UTC) */
  frames: string[];
}

export interface WindGrid {
  lat0: number;
  lon0: number;
  step: number;
  nx: number;
  ny: number;
  /** Valid time, ISO UTC */
  time: string;
  /** Eastward / northward components in km/h, row-major from the south-west corner */
  u: (number | null)[];
  v: (number | null)[];
}

const WIND_BASE = `${import.meta.env.BASE_URL}wind/`;
const HOUR_MS = 60 * 60 * 1000;

export async function loadWindIndex(signal?: AbortSignal): Promise<WindIndex | null> {
  try {
    const res = await fetch(`${WIND_BASE}index.json`, { signal, cache: 'no-cache' });
    if (!res.ok) return null;
    const index = (await res.json()) as WindIndex;
    return Array.isArray(index.frames) && index.frames.length ? index : null;
  } catch {
    return null;
  }
}

function keyFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 13).replace(/-/g, '');
}

/** The hourly frame closest to `time`, or null when the data doesn't cover it */
export function frameKeyFor(index: WindIndex, time: number): string | null {
  const key = keyFromMs(Math.round(time / HOUR_MS) * HOUR_MS);
  return index.frames.includes(key) ? key : null;
}

const frameCache = new Map<string, Promise<WindGrid | null>>();

export function loadWindFrame(index: WindIndex, key: string): Promise<WindGrid | null> {
  const cacheKey = `${index.generated_at}/${key}`;
  let pending = frameCache.get(cacheKey);
  if (!pending) {
    pending = fetch(`${WIND_BASE}${key}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((frame: { time: string; u: WindGrid['u']; v: WindGrid['v'] } | null) =>
        frame
          ? {
              lat0: index.lat0,
              lon0: index.lon0,
              step: index.step,
              nx: index.nx,
              ny: index.ny,
              time: frame.time,
              u: frame.u,
              v: frame.v,
            }
          : null,
      )
      .catch(() => {
        frameCache.delete(cacheKey);
        return null;
      });
    frameCache.set(cacheKey, pending);
  }
  return pending;
}

/** Bilinear [u, v] in km/h at a point, or null outside the grid / over missing data */
export function sampleWind(grid: WindGrid, lon: number, lat: number): [number, number] | null {
  const fx = (lon - grid.lon0) / grid.step;
  const fy = (lat - grid.lat0) / grid.step;
  if (fx < 0 || fy < 0 || fx > grid.nx - 1 || fy > grid.ny - 1) return null;
  const i = Math.min(Math.floor(fx), grid.nx - 2);
  const j = Math.min(Math.floor(fy), grid.ny - 2);
  const tx = fx - i;
  const ty = fy - j;
  const a = j * grid.nx + i;
  const b = a + 1;
  const c = a + grid.nx;
  const d = c + 1;
  const { u, v } = grid;
  const ua = u[a], ub = u[b], uc = u[c], ud = u[d];
  const va = v[a], vb = v[b], vc = v[c], vd = v[d];
  if (ua == null || ub == null || uc == null || ud == null) return null;
  if (va == null || vb == null || vc == null || vd == null) return null;
  const lerp2 = (p: number, q: number, r: number, s: number) =>
    (p * (1 - tx) + q * tx) * (1 - ty) + (r * (1 - tx) + s * tx) * ty;
  return [lerp2(ua, ub, uc, ud), lerp2(va, vb, vc, vd)];
}
