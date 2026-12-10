import type { VolunteerItem, VolunteersResponse } from '../types/api';

// public/volunteers.json is hand-curated, so it can be updated with a pull
// request without deploying a new API build.
const VOLUNTEERS_URL = `${import.meta.env.BASE_URL}volunteers.json`;

function toVolunteer(entry: unknown): VolunteerItem | null {
  if (!entry || typeof entry !== 'object') return null;
  const r = entry as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  if (typeof r.url !== 'string' || !/^https?:\/\//i.test(r.url)) return null;
  return {
    id: r.id,
    name: r.name,
    url: r.url,
    description: typeof r.description === 'string' ? r.description : null,
    category: typeof r.category === 'string' ? r.category : null,
  };
}

/** Load the volunteer directory; throws if the file can't be read or parsed. */
export async function fetchVolunteers(signal?: AbortSignal): Promise<VolunteerItem[]> {
  const res = await fetch(VOLUNTEERS_URL, { signal, cache: 'no-cache' });
  if (!res.ok) throw new Error(`volunteers.json: ${res.status}`);

  const raw: unknown = JSON.parse(await res.text());
  const entries: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as VolunteersResponse).volunteers)
      ? (raw as VolunteersResponse).volunteers
      : [];

  // A malformed entry is skipped rather than breaking the volunteer section.
  const byId = new Map<string, VolunteerItem>();
  for (const entry of entries) {
    const volunteer = toVolunteer(entry);
    if (!volunteer) {
      if (import.meta.env.DEV) console.warn('volunteers.json: skipping invalid entry', entry);
      continue;
    }
    byId.set(volunteer.id, volunteer); // last entry wins if an id repeats
  }
  return [...byId.values()];
}
