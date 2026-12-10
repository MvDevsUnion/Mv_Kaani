import type { Hotline } from '../types/api';
import { stripJsonc } from './jsonc';

// public/hotlines.json is hand-curated (JSONC: it has a // header). It is fetched at
// runtime so a number can be corrected without a code change.
const HOTLINES_URL = `${import.meta.env.BASE_URL}hotlines.json`;

function toHotline(entry: unknown): { id: string | null; hotline: Hotline } | null {
  if (!entry || typeof entry !== 'object') return null;
  const r = entry as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  if (!Array.isArray(r.numbers)) return null;

  // A bad number is dropped on its own, so it can't hide the good ones next to it
  const numbers = r.numbers.filter((n): n is string => typeof n === 'string' && /\d/.test(n));
  if (numbers.length === 0) return null;
  if (import.meta.env.DEV && numbers.length < r.numbers.length) {
    console.warn('hotlines.json: dropping invalid numbers in', entry);
  }

  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id : null,
    // The components still take one string; dialableNumbers() splits "100 or 1417" back
    // into a call button per number
    hotline: { name: r.name, number: numbers.join(' or ') },
  };
}

/** Load the hotline list; throws if the file can't be read or parsed. */
export async function fetchHotlines(signal?: AbortSignal): Promise<Hotline[]> {
  const res = await fetch(HOTLINES_URL, { signal, cache: 'no-cache' });
  if (!res.ok) throw new Error(`hotlines.json: ${res.status}`);
  const raw: unknown = JSON.parse(stripJsonc(await res.text()));
  if (!Array.isArray(raw)) return [];

  // A malformed entry is skipped rather than hiding the whole list
  const byKey = new Map<string, Hotline>();
  raw.forEach((entry, index) => {
    const parsed = toHotline(entry);
    if (!parsed) {
      if (import.meta.env.DEV) console.warn('hotlines.json: skipping invalid entry', entry);
      return;
    }
    // Last entry wins if an id repeats; entries without an id are always kept
    byKey.set(parsed.id !== null ? `id:${parsed.id}` : `index:${index}`, parsed.hotline);
  });
  return [...byKey.values()];
}
