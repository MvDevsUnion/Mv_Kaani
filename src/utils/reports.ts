import type { LangMode, ReportItem } from '../types/api';
import { isThaanaText } from './format';
import { t, type CopyKey } from './i18n';

// How the reports rail reads a report. The cards and the pop-up both go through these, so they never disagree

function parseTime(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

// When it happened: the filmed time, unless it is missing or later than the upload (a phone clock that was
// wrong), and then the upload time. `filmed` says which one it is, so the pop-up can label it
export function reportTime(report: ReportItem): { iso: string; filmed: boolean } | null {
  const created = parseTime(report.created_at);
  const taken = parseTime(report.taken_at);
  if (report.taken_at && taken !== null && (created === null || taken <= created)) {
    return { iso: report.taken_at, filmed: true };
  }
  if (report.created_at && created !== null) return { iso: report.created_at, filmed: false };
  return null;
}

// The API sorts by upload time, so footage uploaded late would jump the queue. Sorting the whole archive by
// when it happened, then keeping the newest few, puts the rail in real order. Ties keep the API's order
export function newestReports(reports: ReportItem[], limit: number): ReportItem[] {
  return reports
    .map((report) => {
      const time = reportTime(report);
      return { report, at: time ? Date.parse(time.iso) : -Infinity };
    })
    .sort((a, b) => (b.at === a.at ? 0 : b.at > a.at ? 1 : -1))
    .slice(0, limit)
    .map(({ report }) => report);
}

export interface ReportMedia {
  kind: 'video' | 'photo';
  src: string;
  poster?: string;
}

const usable = (src: unknown): src is string => typeof src === 'string' && src.trim() !== '';

// Everything the report has to show: its videos first, then any photos left over. A video report's photos
// are its posters, matched by position, so they aren't shown twice. Blank links are skipped (a blank video's
// photo is shown as a photo instead), and a link that repeats is shown once
export function reportMedia(report: ReportItem): ReportMedia[] {
  const photos = report.photos ?? [];
  const videos = report.videos ?? [];
  const items: ReportMedia[] = [
    ...videos.flatMap((src, i): ReportMedia[] =>
      usable(src) ? [{ kind: 'video', src, poster: usable(photos[i]) ? photos[i] : undefined }] : [],
    ),
    ...photos.flatMap((src, i): ReportMedia[] =>
      usable(src) && !usable(videos[i]) ? [{ kind: 'photo', src }] : [],
    ),
  ];
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.src)) return false;
    seen.add(item.src);
    return true;
  });
}

// Report prose is a mix of Thaana and English; pick the font by whichever script dominates
export function mostlyThaana(text: string): boolean {
  const thaana = (text.match(/[ހ-޿]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return thaana > latin;
}

// Accents, punctuation and case removed, so "Vilin'gili" and "Vilingili" compare equal
function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ހ-޿ ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// True when the text is only one of these names again ("Th. Buruni" on a Buruni report). Anything extra keeps it
function repeatsPlace(text: string, places: (string | null)[]): boolean {
  const names = places.filter((name): name is string => Boolean(name)).map(normalise);
  return (
    names.includes(normalise(text)) || names.includes(normalise(text.replace(/^[A-Za-z]{1,4}\.\s*/, '')))
  );
}

// The description without links or a dangling "From" / "Source:" left where a link was, or '' when it adds nothing
export function reportDescription(report: ReportItem): string {
  const text = (report.description ?? '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/(^|\n)\s*(?:From|Source:?)\s*$/gim, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*Source:\s*$/i, '')
    .trim();
  return text && !repeatsPlace(text, [report.island_name, report.atoll_name, report.place_note]) ? text : '';
}

export interface ReportPlace {
  // The island, or the best name the report has
  name: string;
  // The atoll's short code ("Th"), written before the name the way addresses are written locally
  code: string | null;
  // The full atoll name, when it isn't the name itself
  atoll: string | null;
  // A Dhivehi place note, shown in brackets after the name
  note: string | null;
  // An English place note that adds something; the pop-up shows it on its own line
  extraNote: string | null;
  // The whole place as plain text, for labels
  text: string;
}

// Malé City's code is "Malé", not a short code, so those reports keep the "Malé, Malé City" form
const ATOLL_CODE = /^[A-Z][A-Za-z]{0,2}$/;

export function reportPlace(report: ReportItem, lang: LangMode): ReportPlace {
  const island = report.island_name?.trim() || null;
  const atollName = report.atoll_name?.trim() || null;
  const placeNote = report.place_note?.trim() || null;
  const name = island || placeNote || atollName || t(lang, 'reportNoPlace');
  const code = island && report.atoll && ATOLL_CODE.test(report.atoll) ? report.atoll : null;
  const atoll = atollName && atollName !== name ? atollName : null;
  const otherNote = placeNote && placeNote !== name ? placeNote : null;
  const note = otherNote && isThaanaText(otherNote) ? otherNote : null;
  const extraNote = otherNote && !note && !repeatsPlace(otherNote, [island, atollName]) ? otherNote : null;
  const text = code ? `${code}. ${name}` : atoll ? `${name}, ${atoll}` : name;
  return { name, code, atoll, note, extraNote, text };
}

const PLATFORM: Record<string, string> = {
  't.me': 'Telegram',
  'telegram.me': 'Telegram',
  'x.com': 'X',
  'twitter.com': 'X',
  'facebook.com': 'Facebook',
  'fb.watch': 'Facebook',
  'instagram.com': 'Instagram',
  'tiktok.com': 'TikTok',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
};

// Where the report was first posted: the source link, the archived copy, or the last link in the
// description. Only http(s) links count, so a bad value can never become a script link
export function reportSource(report: ReportItem): { url: string; platform: string } | null {
  const inText = report.description?.match(/https?:\/\/\S+/gi) ?? [];
  const lastInText = inText[inText.length - 1]?.replace(/[),.;:!?'"\]]+$/, '');
  for (const raw of [report.source_url, report.archive_url, lastInText]) {
    if (!raw) continue;
    try {
      const url = new URL(raw.trim());
      if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
      const host = url.hostname.replace(/^(?:www|m|mobile)\./, '');
      return { url: url.href, platform: PLATFORM[host] ?? host };
    } catch {
      // not a usable link; try the next one
    }
  }
  return null;
}

// Looks up a report value in a label map; unknown values, and values like "other" that say nothing, give null
function label(lang: LangMode, map: Record<string, CopyKey>, value: unknown): string | null {
  return typeof value === 'string' && Object.hasOwn(map, value) ? t(lang, map[value]) : null;
}

const CATEGORY: Record<string, CopyKey> = {
  flooding: 'reportFlooding',
  sea_swells: 'reportSeaSwells',
  tree_damage: 'reportTreeDamage',
  vessel_damage: 'reportVesselDamage',
  building_damage: 'reportBuildingDamage',
  roof_damage: 'reportRoofDamage',
  debris: 'reportDebris',
  other: 'reportOther',
};

// The main category first, then the others, each once
export function reportCategories(report: ReportItem, lang: LangMode): string[] {
  const keys = [report.category, ...(report.other_categories ?? [])];
  const labels = keys.map((key) => label(lang, CATEGORY, key)).filter((l): l is string => Boolean(l));
  return [...new Set(labels)];
}

export type ReportSeverity = 'minor' | 'moderate' | 'major';

export function reportSeverity(report: ReportItem): ReportSeverity | null {
  switch (report.severity) {
    case 'minor':
      return 'minor';
    case 'moderate':
      return 'moderate';
    case 'major':
    case 'severe':
      return 'major';
    default:
      return null;
  }
}

// Only the verification levels that say something; every report in the feed has been reviewed
export function reportVerification(report: ReportItem): 'verified' | 'plausible' | null {
  return report.verification === 'verified' || report.verification === 'plausible'
    ? report.verification
    : null;
}

export type ConditionKind = 'flooding' | 'depth' | 'rising' | 'rain' | 'wind' | 'sea' | 'damage';

export interface ReportCondition {
  key: string;
  icon: ConditionKind;
  label: string;
  value: string;
  // Detail that follows the value in the pop-up, greyed
  extra: string | null;
  // The value is a number, so it gets tabular figures
  numeric?: boolean;
}

const FLOOD_TYPE: Record<string, CopyKey> = {
  pluvial: 'reportFromRain',
  swell_inundation: 'reportFromSwells',
};
const REF_OBJECT: Record<string, CopyKey> = {
  kerb: 'reportRefKerb',
  wall: 'reportRefWall',
  motorbike_tyre: 'reportRefMotorbikeTyre',
  doorstep: 'reportRefDoorstep',
  person: 'reportRefPerson',
  ankle: 'reportRefAnkle',
  knee: 'reportRefKnee',
};
const RAIN: Record<string, CopyKey> = {
  none: 'reportRainNone',
  light: 'reportRainLight',
  moderate: 'reportRainModerate',
  heavy: 'reportRainHeavy',
};
const WIND: Record<string, CopyKey> = {
  calm: 'reportWindCalm',
  breezy: 'reportWindBreezy',
  strong: 'reportWindStrong',
};
const SEA: Record<string, CopyKey> = {
  calm: 'reportSeaCalm',
  choppy: 'reportSeaChoppy',
  rough: 'reportSeaRough',
  not_visible: 'reportSeaNotVisible',
};
const DAMAGE: Record<string, CopyKey> = {
  none: 'reportDamageNone',
  minor: 'reportDamageMinor',
  major: 'reportDamageMajor',
  destroyed: 'reportDamageDestroyed',
};
const ASSET: Record<string, CopyKey> = {
  road: 'reportAssetRoad',
  farm_trees: 'reportAssetFarmTrees',
  health: 'reportAssetHealth',
  vessel: 'reportAssetVessel',
};

// What the reporter saw, in a fixed order. The card shows the first three; the pop-up shows them all
export function reportConditions(report: ReportItem, lang: LangMode): ReportCondition[] {
  const conditions: ReportCondition[] = [];

  const flood = label(lang, FLOOD_TYPE, report.flood_type);
  if (flood) {
    conditions.push({ key: 'flood', icon: 'flooding', label: t(lang, 'reportFlooding'), value: flood, extra: null });
  }

  const depth = report.depth_cm;
  if (typeof depth === 'number' && Number.isFinite(depth)) {
    const uncertainty = report.depth_uncertainty_cm;
    const extra = [
      typeof uncertainty === 'number' && uncertainty > 0 ? `±${uncertainty}` : null,
      label(lang, REF_OBJECT, report.depth_ref_object)?.toLowerCase() ?? null,
    ].filter(Boolean);
    conditions.push({
      key: 'depth',
      icon: 'depth',
      label: t(lang, 'reportWaterDepth'),
      value: `${depth} cm`,
      extra: extra.length ? extra.join(' · ') : null,
      numeric: true,
    });
  } else {
    const level = label(lang, REF_OBJECT, report.water_ref);
    if (level) {
      conditions.push({ key: 'level', icon: 'depth', label: t(lang, 'reportWaterLevel'), value: level, extra: null });
    }
  }

  if (report.water_trend === 'rising') {
    conditions.push({
      key: 'trend',
      icon: 'rising',
      label: t(lang, 'reportWater'),
      value: t(lang, 'reportRising'),
      extra: null,
    });
  }

  const rain = label(lang, RAIN, report.rain_intensity);
  if (rain) conditions.push({ key: 'rain', icon: 'rain', label: t(lang, 'reportRain'), value: rain, extra: null });

  const wind = label(lang, WIND, report.wind_seen);
  if (wind) conditions.push({ key: 'wind', icon: 'wind', label: t(lang, 'reportWind'), value: wind, extra: null });

  const sea = label(lang, SEA, report.sea_state);
  if (sea) conditions.push({ key: 'sea', icon: 'sea', label: t(lang, 'reportSea'), value: sea, extra: null });

  const damage = label(lang, DAMAGE, report.damage_grade);
  if (damage) {
    const asset = label(lang, ASSET, report.asset_type);
    conditions.push({
      key: 'damage',
      icon: 'damage',
      label: t(lang, 'reportDamage'),
      value: damage,
      extra: asset ? `· ${asset}` : null,
    });
  }

  return conditions;
}
