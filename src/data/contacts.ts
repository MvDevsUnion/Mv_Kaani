import type { Hotline } from '../types/api';
import { stripJsonc } from './jsonc';

// public/contacts.json is hand-curated (JSONC: it has a // header). It is fetched at
// runtime so a number can be corrected without a code change.
const CONTACTS_URL = `${import.meta.env.BASE_URL}contacts.json`;

function toHotline(entry: unknown): { id: string | null; hotline: Hotline } | null {
  if (!entry || typeof entry !== 'object') return null;
  const r = entry as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  if (!Array.isArray(r.numbers)) return null;

  // A bad number is dropped on its own, so it can't hide the good ones next to it
  const numbers = r.numbers.filter((n): n is string => typeof n === 'string' && /\d/.test(n));
  if (numbers.length === 0) return null;
  if (import.meta.env.DEV && numbers.length < r.numbers.length) {
    console.warn('contacts.json: dropping invalid numbers in', entry);
  }

  // A missing or bad group only drops the heading, never the entry
  const group = typeof r.group === 'string' && r.group.trim() ? r.group.trim() : undefined;

  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id : null,
    // The components still take one string; dialableNumbers() splits "100 or 1417" back
    // into a call button per number
    hotline: { name: r.name, number: numbers.join(' or '), ...(group ? { group } : {}) },
  };
}

/** Load the hotline list; throws if the file can't be read or parsed. */
export async function fetchContacts(signal?: AbortSignal): Promise<Hotline[]> {
  const res = await fetch(CONTACTS_URL, { signal, cache: 'no-cache' });
  if (!res.ok) throw new Error(`contacts.json: ${res.status}`);
  const raw: unknown = JSON.parse(stripJsonc(await res.text()));
  if (!Array.isArray(raw)) return [];

  // A malformed entry is skipped rather than hiding the whole list
  const byKey = new Map<string, Hotline>();
  raw.forEach((entry, index) => {
    const parsed = toHotline(entry);
    if (!parsed) {
      if (import.meta.env.DEV) console.warn('contacts.json: skipping invalid entry', entry);
      return;
    }
    // Last entry wins if an id repeats; entries without an id are always kept
    byKey.set(parsed.id !== null ? `id:${parsed.id}` : `index:${index}`, parsed.hotline);
  });
  return [...byKey.values()];
}

export interface HotlineGroup {
  /** The heading as first spelled in the list; null for entries with no group */
  name: string | null;
  items: Hotline[];
}

/**
 * Groups appear in the order of their first entry, so an entry placed anywhere in the file still
 * lands under its own heading. "health" and " Health " share one heading; entries without a group
 * are collected last.
 */
export function groupHotlines(hotlines: Hotline[]): HotlineGroup[] {
  const groups = new Map<string, HotlineGroup>();
  const ungrouped: Hotline[] = [];
  for (const hotline of hotlines) {
    const name = hotline.group?.trim();
    if (!name) {
      ungrouped.push(hotline);
      continue;
    }
    const key = name.toLowerCase();
    const group = groups.get(key);
    if (group) group.items.push(hotline);
    else groups.set(key, { name, items: [hotline] });
  }
  const result = [...groups.values()];
  if (ungrouped.length > 0) result.push({ name: null, items: ungrouped });
  return result;
}
