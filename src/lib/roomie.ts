export const ROOMIE_OPTIONS = ['Siddhu', 'Harsh', 'Thakur'] as const;

export type RoomieName = (typeof ROOMIE_OPTIONS)[number];

export const ROOMIE_STORAGE_KEY = 'g33_roomie_name';

export function normalizeRoomieName(raw: unknown): RoomieName | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  return ROOMIE_OPTIONS.find((name) => name.toLowerCase() === trimmed) ?? null;
}

export function loadSavedRoomie(): RoomieName | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeRoomieName(window.localStorage.getItem(ROOMIE_STORAGE_KEY));
  } catch {
    return null;
  }
}

const ROOMIE_CHANGE_EVENT = 'g33-roomie-change';

export function saveRoomie(name: RoomieName | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (name) {
      window.localStorage.setItem(ROOMIE_STORAGE_KEY, name);
    } else {
      window.localStorage.removeItem(ROOMIE_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(ROOMIE_CHANGE_EVENT));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function subscribeRoomie(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(ROOMIE_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(ROOMIE_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function buildRoomieHeaders(name: RoomieName | null): Record<string, string> {
  if (!name) return {};
  return { 'x-roomie-name': name };
}

export function resolveRequestRoomieName(headers: Headers, bodyName?: unknown): string {
  return (
    normalizeRoomieName(bodyName) ??
    normalizeRoomieName(headers.get('x-roomie-name')) ??
    'Roomie'
  );
}
