import { describe, expect, it } from 'vitest';
import {
  ROOMIE_OPTIONS,
  buildRoomieHeaders,
  normalizeRoomieName,
  resolveRequestRoomieName,
} from '@/lib/roomie';

describe('Roomie identity selector', () => {
  it('exposes the three expected members', () => {
    expect(ROOMIE_OPTIONS).toEqual(['Siddhu', 'Harsh', 'Thakur']);
  });

  it('normalizes valid names case-insensitively and rejects unknown names', () => {
    expect(normalizeRoomieName('siddhu')).toBe('Siddhu');
    expect(normalizeRoomieName('  HARSH ')).toBe('Harsh');
    expect(normalizeRoomieName('Thakur')).toBe('Thakur');
    expect(normalizeRoomieName('Other')).toBeNull();
    expect(normalizeRoomieName('')).toBeNull();
    expect(normalizeRoomieName(null)).toBeNull();
  });

  it('resolves roomie name from body or headers with fallback', () => {
    const headers = new Headers(buildRoomieHeaders('Harsh'));
    expect(resolveRequestRoomieName(headers, 'Siddhu')).toBe('Siddhu');
    expect(resolveRequestRoomieName(headers)).toBe('Harsh');
    expect(resolveRequestRoomieName(new Headers(), 'invalid')).toBe('Roomie');
  });
});
