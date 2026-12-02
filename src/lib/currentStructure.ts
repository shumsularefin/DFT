// The site's current structure: the last cell the reader opened, built or loaded in any tool, kept in
// localStorage so every tool starts from it (D-127). A hand-off (handoff.ts) still wins for the page it is
// sent to; this is the fallback when a tool is opened directly. Parsed and stored only in this browser.
import type { Structure } from './crystal/types';
import { isStructure, type KV, type ToolId, TOOL_IDS } from './handoff';
import { expandRepeats } from './vasp/incar';

export const CURRENT_KEY = 'dft:current-structure';
/** Larger cells are not kept (localStorage is about 5 MB per site and shared with the other stores). */
export const CURRENT_MAX_ATOMS = 5000;

export interface CurrentStructure {
  v: 1;
  structure: Structure;
  label: string;
  /** MAGMOM in POSCAR order: N values (collinear) or 3N (non-collinear). */
  magmom?: string;
  from: ToolId;
  /** Milliseconds since 1970, for "saved 2 min ago". */
  savedAt: number;
}

/** Tell this page (the top-bar chip) that the current structure changed; other tabs get a storage event. */
function announce(): void {
  if (typeof window !== 'undefined' && typeof Event === 'function')
    window.dispatchEvent(new Event('dft:current-structure'));
}

function defaultStore(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** True when `magmom` has one value per atom or three per atom of `s`. */
export function magmomFits(magmom: string, s: Structure): boolean {
  try {
    const n = expandRepeats(magmom).length;
    return n === s.species.length || n === 3 * s.species.length;
  } catch {
    return false;
  }
}

/** Runtime check of a stored value. */
export function validateCurrent(x: unknown): CurrentStructure | null {
  if (typeof x !== 'object' || x === null) return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1 || !isStructure(o.structure)) return null;
  if (typeof o.label !== 'string' || o.label.length > 500) return null;
  if (typeof o.from !== 'string' || !(TOOL_IDS as readonly string[]).includes(o.from)) return null;
  if (typeof o.savedAt !== 'number' || !Number.isFinite(o.savedAt)) return null;
  if (o.magmom !== undefined && (typeof o.magmom !== 'string' || !magmomFits(o.magmom, o.structure)))
    return null;
  return o as unknown as CurrentStructure;
}

/** Keep `s` as the current structure. Returns false when storage is unavailable, full, or the cell too large. */
export function saveCurrent(
  s: Structure,
  opts: { label?: string; magmom?: string; from: ToolId },
  store: KV | null = defaultStore(),
  now: number = Date.now(),
): boolean {
  if (!store || !isStructure(s) || s.species.length === 0 || s.species.length > CURRENT_MAX_ATOMS)
    return false;
  const magmom = opts.magmom?.trim();
  const value: CurrentStructure = {
    v: 1,
    structure: s,
    label: (opts.label?.trim() || s.comment?.trim() || 'structure').slice(0, 500),
    ...(magmom && magmomFits(magmom, s) ? { magmom } : {}),
    from: opts.from,
    savedAt: now,
  };
  try {
    store.setItem(CURRENT_KEY, JSON.stringify(value));
    announce();
    return true;
  } catch {
    return false;
  }
}

/** Read the current structure (it stays stored). Null when absent or malformed. */
export function loadCurrent(store: KV | null = defaultStore()): CurrentStructure | null {
  if (!store) return null;
  try {
    const raw = store.getItem(CURRENT_KEY);
    return raw === null ? null : validateCurrent(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Forget the current structure. */
export function clearCurrent(store: KV | null = defaultStore()): void {
  try {
    store?.removeItem(CURRENT_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}
