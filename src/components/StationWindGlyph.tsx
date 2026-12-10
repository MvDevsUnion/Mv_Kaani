import { ATOLL_WIND_BANDS, windBandIndex } from '../utils/atollSeverity';
import type { StationWind } from '../utils/stationWind';

const KMH_PER_MPH = 1.609344;
// Below the first severity band the arrows keep their plain cyan
const CALM_STROKE = '#a5f3fc';
const OUTLINE_STROKE = '#0a1019';

/** Centred on the station dot. The arrowhead remains visible when motion is reduced. */
export function StationWindGlyph({ wind }: { wind: StationWind }) {
  const duration = Math.max(0.35, 2 / (1 + wind.speedMph / 12));
  // Same bands as the atoll colours, so an island reads the same as the atoll around it
  const band = windBandIndex(wind.speedMph * KMH_PER_MPH);
  const stroke = band < 0 ? CALM_STROKE : ATOLL_WIND_BANDS[band].color;
  const shapes = wind.speedMph === 0 ? (
    <circle r="8" />
  ) : (
    <>
      <path d="M0 -8 V-22 M-3.5 -18.5 L0 -22 L3.5 -18.5" />
      <path className="station-wind-trails" style={{ animationDuration: `${duration}s` }}
        d="M-4 21 V7 M0 24 V9 M4 17 V7" strokeDasharray="4 5" />
    </>
  );
  return (
    <svg width="52" height="52" viewBox="-26 -26 52 52" fill="none"
      aria-hidden="true" focusable="false" className="station-wind-glyph">
      <g transform={`rotate(${wind.flowDegrees})`} strokeLinecap="round" strokeLinejoin="round">
        {/* Dark outline underneath keeps the arrow readable over an atoll of the same colour */}
        <g stroke={OUTLINE_STROKE} strokeWidth="3.6">{shapes}</g>
        <g stroke={stroke} strokeWidth="1.8">{shapes}</g>
      </g>
    </svg>
  );
}
