import type { ByokKeys } from '@/lib/types';

const STORAGE_KEY = 'roomiestudy_byok_v1';

export function loadByokKeys(): ByokKeys {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ByokKeys;
  } catch {
    return {};
  }
}

export function saveByokKeys(keys: ByokKeys): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildByokHeaders(): Record<string, string> {
  const keys = loadByokKeys();
  const headers: Record<string, string> = {};
  if (keys.geminiKey?.trim()) headers['x-byok-gemini'] = keys.geminiKey.trim();
  if (keys.groqKey?.trim()) headers['x-byok-groq'] = keys.groqKey.trim();
  if (keys.openrouterKey?.trim()) headers['x-byok-openrouter'] = keys.openrouterKey.trim();
  return headers;
}
