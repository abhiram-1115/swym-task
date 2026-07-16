import type { Merchant } from './types';
import { SEED_MERCHANTS } from './data/merchants';

const STORAGE_KEY = 'retention-radar.merchants.v1';

/** Minimal shape guard so a corrupted entry can't crash scoring. */
function isMerchant(x: unknown): x is Merchant {
  if (!x || typeof x !== 'object') return false;
  const m = x as Record<string, unknown>;
  return typeof m.id === 'string' && typeof m.name === 'string';
}

/**
 * Load merchants from localStorage, falling back to the bundled seed when the
 * store is empty, unavailable, or corrupted (SPEC §7).
 */
export function loadMerchants(): Merchant[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...SEED_MERCHANTS];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every(isMerchant) && parsed.length) {
      return parsed as Merchant[];
    }
    return [...SEED_MERCHANTS];
  } catch {
    return [...SEED_MERCHANTS];
  }
}

export function saveMerchants(merchants: Merchant[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merchants));
  } catch {
    // Storage may be unavailable (private mode / quota). Fail silently;
    // in-memory state still works for the session.
  }
}

export function resetMerchants(): Merchant[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  // Return a fresh array reference (not the SEED_MERCHANTS singleton) so React
  // always registers this as a state change, even when the current state
  // already happens to equal the seed data (e.g. reset clicked before any edit).
  return [...SEED_MERCHANTS];
}