import { ATOLL_WIND_BANDS, windBandIndex } from '../utils/atollSeverity';
import type { StationWind } from '../utils/stationWind';

const KMH_PER_MPH = 1.609344;
// Below the first severity band the arrows keep their plain cyan
const CALM_STROKE = '#a5f3fc';
const OUTLINE_STROKE = '#0a1019';
const ARROW = 'M0 -8 V-22 M-3.5 -18.5 L0 -22 L3.5 -18.5';
// Trail lines behind the arrow, pointing up before rotation: x, top, bottom
const TRAILS = [[-4, 7, 21], [0, 9, 24], [4, 7, 17]] as const;
const DASHES = '4 5';
const DASH_PERIOD = 9;
// Each loop of a marker trail slides this many dashes along. The browser wakes the page at
// every loop, so short loops on every trail add up to dozens of full-page frames a second
const DASHES_PER_LOOP = 20;
const SLIDE = DASH_PERIOD * DASHES_PER_LOOP;
// Half the outline width, so the round caps of the trail dashes aren't clipped
const CAP = 2;
// Trail clips are wider than the lines, so the shadow isn't cut off at the sides
const TRAIL_CLIP_WIDTH = 8;

function glyphStyle(wind: StationWind) {
  // Same bands as the atoll colours, so an island reads the same as the atoll around it
  const band = windBandIndex(wind.speedMph * KMH_PER_MPH);
  return {
    stroke: band < 0 ? CALM_STROKE : ATOLL_WIND_BANDS[band].color,
    // Seconds for the dashes to move one dash along
    seconds: Math.max(0.35, 2 / (1 + wind.speedMph / 12)),
  };
}

// Dark outline underneath keeps the arrow readable over an atoll of the same colour. `shadow`
// draws a soft copy offset under it, in place of a drop-shadow filter
function Outlined({
  stroke,
  shadow,
  children,
}: {
  stroke: string;
  shadow?: { dx: number; dy: number };
  children: React.ReactNode;
}) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {shadow && (
        <g transform={`translate(${shadow.dx} ${shadow.dy})`} stroke={OUTLINE_STROKE}
          strokeWidth="4.6" strokeOpacity="0.6">{children}</g>
      )}
      <g stroke={OUTLINE_STROKE} strokeWidth="3.6">{children}</g>
      <g stroke={stroke} strokeWidth="1.8">{children}</g>
    </g>
  );
}

/**
 * Centred on the station dot, for drawing inside another SVG. The arrowhead remains visible
 * when motion is reduced.
 */
export function StationWindGlyph({ wind }: { wind: StationWind }) {
  const { stroke, seconds } = glyphStyle(wind);
  const trails = TRAILS.map(([x, top, bottom]) => `M${x} ${bottom} V${top}`).join(' ');
  return (
    <svg width="52" height="52" viewBox="-26 -26 52 52" fill="none"
      aria-hidden="true" focusable="false" className="station-wind-glyph">
      <g transform={`rotate(${wind.flowDegrees})`}>
        <Outlined stroke={stroke}>
          {wind.speedMph === 0 ? <circle r="8" /> : (
            <>
              <path d={ARROW} />
              <path className="station-wind-trails" style={{ animationDuration: `${seconds}s` }}
                d={trails} strokeDasharray={DASHES} />
            </>
          )}
        </Outlined>
      </g>
    </svg>
  );
}

/**
 * The same glyph as HTML for the map markers. Each trail is a longer dashed line sliding up
 * inside a clip, so the browser's compositor runs the animation; a stroke-dashoffset
 * animation would send the whole page through style, layout and paint on every frame.
 */
export function StationWindMarkerGlyph({ wind }: { wind: StationWind }) {
  const { stroke, seconds } = glyphStyle(wind);
  // Filters near the moving trails are redrawn every frame, so the shadow is drawn in. It sits
  // inside the rotation, turned back so it still falls 1px down like the SVG glyph's
  const rad = (wind.flowDegrees * Math.PI) / 180;
  const shadow = { dx: Number(Math.sin(rad).toFixed(2)), dy: Number(Math.cos(rad).toFixed(2)) };
  return (
    <div aria-hidden="true" className="station-wind-marker">
      <div className="absolute inset-0" style={{ transform: `rotate(${wind.flowDegrees}deg)` }}>
        <svg width="52" height="52" viewBox="-26 -26 52 52" fill="none" focusable="false"
          className="absolute inset-0">
          <Outlined stroke={stroke} shadow={shadow}>
            {wind.speedMph === 0 ? <circle r="8" /> : <path d={ARROW} />}
          </Outlined>
        </svg>
        {wind.speedMph !== 0 &&
          TRAILS.map(([x, top, bottom]) => {
            const height = bottom - top + CAP * 2;
            const mid = TRAIL_CLIP_WIDTH / 2;
            return (
              <div key={x} className="absolute overflow-hidden"
                style={{ left: 26 + x - mid, top: 26 + top - CAP, width: TRAIL_CLIP_WIDTH, height }}>
                {/* Chrome only composites the animation on an HTML element, not on the svg */}
                <div className="station-wind-trail-flow"
                  style={{ animationDuration: `${seconds * DASHES_PER_LOOP}s` }}>
                  <svg width={TRAIL_CLIP_WIDTH} height={height + SLIDE} fill="none"
                    focusable="false" className="block">
                    <Outlined stroke={stroke} shadow={shadow}>
                      <path d={`M${mid} ${height + SLIDE} V0`} strokeDasharray={DASHES} />
                    </Outlined>
                  </svg>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
