// Selection rules of the Material Builder (D-143): box (drag) selection and how a pick combines with the current
// selection. Pure, so the rules are unit tested; the workspace script (vesta.js) calls them through SiteBridge.

export type PickMode = 'replace' | 'add' | 'remove' | 'toggle';

/** The pick mode from the keys held: Shift adds, Ctrl (Cmd) removes, nothing replaces. Clicks toggle with Shift. */
export function pickMode(
  e: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
  click = false,
): PickMode {
  if (e.ctrlKey || e.metaKey) return 'remove';
  if (e.shiftKey) return click ? 'toggle' : 'add';
  return 'replace';
}

/** Combine picked atom indices with the current selection. Order is kept: earlier picks first. */
export function combineSelection(
  current: readonly number[],
  picked: readonly number[],
  mode: PickMode,
): number[] {
  const uniq = (a: readonly number[]) => [...new Set(a)];
  if (mode === 'replace') return uniq(picked);
  if (mode === 'add') return uniq([...current, ...picked]);
  const p = new Set(picked);
  if (mode === 'remove') return current.filter((i) => !p.has(i));
  // toggle: picked atoms that were selected go, the others are added
  const cur = new Set(current);
  return [...current.filter((i) => !p.has(i)), ...uniq(picked).filter((i) => !cur.has(i))];
}

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Atom indices whose screen points fall inside the rectangle (corners in any order), each index once. */
export function inRect(points: readonly { x: number; y: number; idx: number }[], r: Rect): number[] {
  const [xa, xb] = r.x0 < r.x1 ? [r.x0, r.x1] : [r.x1, r.x0];
  const [ya, yb] = r.y0 < r.y1 ? [r.y0, r.y1] : [r.y1, r.y0];
  const out = new Set<number>();
  for (const p of points) if (p.x >= xa && p.x <= xb && p.y >= ya && p.y <= yb) out.add(p.idx);
  return [...out];
}
