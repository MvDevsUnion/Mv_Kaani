import type * as maplibregl from 'maplibre-gl';
import { ATOLL_CALM_COLOR, ATOLL_WIND_BANDS, windBandIndex } from './atollSeverity';
import { sampleWind, type WindGrid } from './windField';

// Screen pixels moved per frame for each km/h of wind (100 km/h ≈ 4 px/frame ≈ 240 px/s).
// Motion is in screen space like Windy, so it looks the same at every zoom level.
const PX_PER_FRAME_PER_KMH = 0.04;
// One particle per this many CSS pixels of map, capped for big screens
const AREA_PER_PARTICLE = 450;
const MAX_PARTICLES = 2000;
const MIN_AGE = 40;
const MAX_AGE = 110;
// Each frame keeps this much of the previous trails, which gives the fading streaks
const TRAIL_KEEP = 0.92;
// The speeds, lifetimes and fade above are per frame at 60 fps; each frame is scaled by the
// time that actually passed. A frame waits this long before asking for the next, so 120 Hz
// screens draw at 60 fps instead of having the browser build every frame of the page
const FRAME_MS = 1000 / 60;
const FRAME_WAIT_MS = 10;
// Streak colour per severity band, the same bands the atolls are tinted with; calm air first
const BAND_COLORS = [ATOLL_CALM_COLOR, ...ATOLL_WIND_BANDS.map((b) => b.color)];

/**
 * Animated wind particles on a 2D canvas laid over the map's WebGL canvas, below the HTML
 * markers. Particles live in screen coordinates and sample the wind grid wherever they are,
 * and each streak is coloured by the severity band of the wind it's moving in.
 */
export class WindParticles {
  private readonly map: maplibregl.Map;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private grid: WindGrid | null = null;
  private xs = new Float32Array(0);
  private ys = new Float32Array(0);
  private ages = new Float32Array(0);
  private maxAges = new Float32Array(0);
  private width = 0;
  private height = 0;
  private dpr = 1;
  private raf: number | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private lastFrame = 0;
  // One path per colour, refilled each frame, so a frame is a handful of strokes
  private readonly bandPaths = BAND_COLORS.map(() => [] as number[]);

  constructor(map: maplibregl.Map) {
    this.map = map;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    // Right after the WebGL canvas, so markers (later siblings) stay on top
    const gl = map.getCanvas();
    gl.parentElement?.insertBefore(this.canvas, gl.nextSibling);
    this.resize();
    map.on('resize', this.resize);
    // Trails from before a pan/zoom no longer line up with the map
    map.on('move', this.clear);
  }

  setGrid(grid: WindGrid | null) {
    const first = this.grid === null;
    this.grid = grid;
    if (!first) return; // the next hour: keep the streaks moving, so scrubbing stays smooth
    this.clear();
    // Fresh positions so the field fills in evenly
    for (let k = 0; k < this.xs.length; k++) this.spawn(k);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.canvas.style.display = '';
    this.lastFrame = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    clearTimeout(this.timer);
    this.clear();
    this.canvas.style.display = 'none';
  }

  destroy() {
    this.stop();
    this.map.off('resize', this.resize);
    this.map.off('move', this.clear);
    this.canvas.remove();
  }

  private resize = () => {
    const el = this.map.getContainer();
    this.width = el.clientWidth;
    this.height = el.clientHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    const count = Math.min(MAX_PARTICLES, Math.round((this.width * this.height) / AREA_PER_PARTICLE));
    this.xs = new Float32Array(count);
    this.ys = new Float32Array(count);
    this.ages = new Float32Array(count);
    this.maxAges = new Float32Array(count);
    for (let k = 0; k < count; k++) {
      this.spawn(k);
      // Stagger lifetimes so they don't all respawn on the same frame
      this.ages[k] = Math.floor(Math.random() * this.maxAges[k]);
    }
  };

  private clear = () => {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  };

  private spawn(k: number) {
    this.xs[k] = Math.random() * this.width;
    this.ys[k] = Math.random() * this.height;
    this.ages[k] = 0;
    this.maxAges[k] = MIN_AGE + Math.floor(Math.random() * (MAX_AGE - MIN_AGE));
  }

  private frame = (time: number) => {
    this.raf = null;
    if (!this.running) return;
    this.timer = setTimeout(
      () => {
        if (this.running) this.raf = requestAnimationFrame(this.frame);
      },
      Math.max(0, FRAME_WAIT_MS - (performance.now() - time)),
    );
    // In 60 fps frames; capped so a stall doesn't fling the particles
    const step = this.lastFrame ? Math.min(time - this.lastFrame, 50) / FRAME_MS : 1;
    this.lastFrame = time;
    // Every move wipes the trails anyway, so leave the main thread to the pan or zoom
    if (this.map.isMoving()) return;
    const grid = this.grid;
    const ctx = this.ctx;
    const dpr = this.dpr;

    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = `rgba(0,0,0,${TRAIL_KEEP ** step})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    if (!grid) return;

    // Map rotation: screen directions of east and north
    const bearing = (this.map.getBearing() * Math.PI) / 180;
    const cosB = Math.cos(bearing);
    const sinB = Math.sin(bearing);

    const paths = this.bandPaths;
    for (const path of paths) path.length = 0;
    for (let k = 0; k < this.xs.length; k++) {
      const x = this.xs[k];
      const y = this.ys[k];
      const { lng, lat } = this.map.unproject([x, y]);
      const w = this.ages[k] >= this.maxAges[k] ? null : sampleWind(grid, lng, lat);
      if (!w) {
        this.spawn(k);
        continue;
      }
      const nx = x + (w[0] * cosB - w[1] * sinB) * PX_PER_FRAME_PER_KMH * step;
      const ny = y - (w[0] * sinB + w[1] * cosB) * PX_PER_FRAME_PER_KMH * step;
      if (nx < 0 || ny < 0 || nx > this.width || ny > this.height) {
        this.spawn(k);
        continue;
      }
      paths[windBandIndex(Math.hypot(w[0], w[1])) + 1].push(x * dpr, y * dpr, nx * dpr, ny * dpr);
      this.xs[k] = nx;
      this.ys[k] = ny;
      this.ages[k] += step;
    }

    ctx.lineWidth = 1.4 * dpr;
    ctx.lineCap = 'round';
    for (let b = 0; b < paths.length; b++) {
      const path = paths[b];
      if (!path.length) continue;
      ctx.strokeStyle = BAND_COLORS[b];
      ctx.globalAlpha = b === 0 ? 0.7 : 0.95;
      ctx.beginPath();
      for (let i = 0; i < path.length; i += 4) {
        ctx.moveTo(path[i], path[i + 1]);
        ctx.lineTo(path[i + 2], path[i + 3]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
}
