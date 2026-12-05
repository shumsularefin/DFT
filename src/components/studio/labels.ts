// Atom labels of the Material Builder's view (D-154): the text of each label and where it goes on screen.
// Text: the site label as VESTA and CIF files name sites (the element and a number counted per element, so Nd1 to
// Nd16 and then Cu1 to Cu16, with every symmetry-equivalent copy of a site, boundary copies included, showing the
// same label), the atom's number in the file, or the element alone. Place: by default each label sits centred on its
// own atom, as VESTA draws them, so it moves rigidly with the atom when the view turns (D-178). Beside the atom, each
// label takes the first of eight sides where it covers no label already placed and no arrow, nearest atoms first,
// keeping the side it had in the last frame while that side stays free (so turning the view does not make labels
// hop from side to side); a label with no free place is left out (and counted), as Mercury and OVITO do to keep a
// crowded view readable.
// @source S-181 (CIF core dictionary, _atom_site_label: a unique label for each site, conventionally the element
// symbol and a number), S-185 (VESTA manual: site labels on every drawn atom)
import { siteRows, type EditAtom } from '../../lib/crystal/editData';

export type LabelText = 'site' | 'number' | 'element';

/**
 * One label per atom. 'site': the site's label (a CIF or typed label, else the element and a number per element,
 * counted over sites with `orbit` or over atoms without it), the same label the structure parameters table shows.
 * 'number': the element and the atom's place in the file (Cu #17). 'element': the element only.
 */
export function atomLabels(
  atoms: readonly EditAtom[],
  orbit: readonly number[] | null,
  text: LabelText,
): string[] {
  if (text === 'element') return atoms.map((a) => a.el);
  if (text === 'number') return atoms.map((a, i) => `${a.el} #${i + 1}`);
  const out = new Array<string>(atoms.length).fill('');
  for (const row of siteRows(atoms, orbit)) for (const i of row.members) out[i] = row.label;
  return out;
}

/**
 * A label with a property after it (D-167, as Mercury labels atoms by charge): the label, a space, then the value
 * with `digits` decimals (a vector in parentheses, a missing value leaves the label alone). Values are per atom,
 * in the same order as `base`.
 */
export function labelsWithValues(
  base: readonly string[],
  values: readonly (number | readonly number[] | null | undefined)[],
  digits = 2,
): string[] {
  const f = (x: number) => (Object.is(Math.round(x * 10 ** digits), -0) ? 0 : x).toFixed(digits);
  return base.map((b, i) => {
    const v = values[i];
    if (typeof v === 'number' && Number.isFinite(v)) return `${b} ${f(v)}`;
    if (Array.isArray(v) && v.length && v.every((x) => Number.isFinite(x)))
      return `${b} (${v.map(f).join(', ')})`;
    return b;
  });
}

export interface LabelCandidate {
  /** The atom's centre on screen and its ball's radius there, px. */
  x: number;
  y: number;
  r: number;
  /** Size of the label, px. */
  w: number;
  h: number;
  /** Distance from the camera: nearer atoms are labelled first. */
  depth: number;
  /** Screen direction to keep the label away from (an arrow drawn from this atom), any length; [0, 0] for none. */
  away?: readonly [number, number];
}

type Rect = { x0: number; y0: number; x1: number; y1: number };
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Does the segment p-q pass through the rectangle (Liang-Barsky clipping)? */
export function segmentHitsRect(p: readonly number[], q: readonly number[], r: Rect): boolean {
  const dx = q[0]! - p[0]!;
  const dy = q[1]! - p[1]!;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, p[0]! - r.x0],
    [dx, r.x1 - p[0]!],
    [-dy, p[1]! - r.y0],
    [dy, r.y1 - p[1]!],
  ];
  for (const [pp, qq] of edges) {
    if (pp === 0) {
      if (qq < 0) return false;
      continue;
    }
    const t = qq / pp;
    if (pp < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

// the eight sides, as unit steps from the atom: right, left, above, below, then the corners
const SIDES: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, -1],
  [0, 1],
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
];

/** Where a label goes: centred on its atom (as VESTA), or beside it past the ball's edge. */
export type LabelAnchor = 'on' | 'beside';

/** A placed label: its top-left corner, px, and the side of its atom it took (an index into the eight sides, 0 is
 * the right; -1 for a label centred on its atom). */
export interface PlacedLabel {
  x: number;
  y: number;
  side: number;
}

export interface PlaceOptions {
  /** Centred on the atom, or beside it (the default here; the Builder's own default is on the atom). */
  anchor?: LabelAnchor;
  /** The side each label took in the last frame (same order as the candidates; undefined or null for none): a
   * label beside its atom tries that side first, so it moves to another only when the old one is taken. */
  prev?: readonly (number | null | undefined)[];
}

/**
 * Top-left corners of the labels (null where a label is left out), nearest atoms first. Centred on the atom
 * (`anchor` 'on'): each label sits on its atom's centre; with `spread` a label that would cover one already placed
 * is left out (it never moves off its atom). Beside the atom: each label goes on the side it had before (`prev`)
 * if that is still free, else on the first side that covers no label already placed and no segment in `avoid`
 * (arrows on screen, [x0, y0, x1, y1]); a label whose atom has an arrow tries the sides facing away from it first.
 * With `spread` false every label is drawn, overlaps and all (on its atom, or on the right beside it).
 */
export function placeLabels(
  cands: readonly LabelCandidate[],
  avoid: readonly (readonly [number, number, number, number])[] = [],
  gap = 3,
  spread = true,
  opts: PlaceOptions = {},
): (PlacedLabel | null)[] {
  const anchor = opts.anchor ?? 'beside';
  const out: (PlacedLabel | null)[] = cands.map(() => null);
  const order = cands.map((_, i) => i).sort((a, b) => cands[a]!.depth - cands[b]!.depth || a - b);
  const placed: Rect[] = [];
  const at = (c: LabelCandidate, [sx, sy]: [number, number]): Rect => {
    const d = c.r + gap;
    const cx = c.x + sx * d + (sx > 0 ? 0 : sx < 0 ? -c.w : -c.w / 2);
    const cy = c.y + sy * d + (sy > 0 ? 0 : sy < 0 ? -c.h : -c.h / 2);
    return { x0: cx, y0: cy, x1: cx + c.w, y1: cy + c.h };
  };
  for (const i of order) {
    const c = cands[i]!;
    if (anchor === 'on') {
      const r = { x0: c.x - c.w / 2, y0: c.y - c.h / 2, x1: c.x + c.w / 2, y1: c.y + c.h / 2 };
      if (spread && placed.some((p) => overlaps(p, r))) continue;
      placed.push(r);
      out[i] = { x: r.x0, y: r.y0, side: -1 };
      continue;
    }
    if (!spread) {
      const r = at(c, [1, 0]);
      out[i] = { x: r.x0, y: r.y0, side: 0 };
      continue;
    }
    let sides = SIDES.map((s, k) => [s, k] as const);
    const [ax, ay] = c.away ?? [0, 0];
    if (ax || ay) sides = [...sides].sort(([s], [t]) => s[0] * ax + s[1] * ay - (t[0] * ax + t[1] * ay));
    const before = opts.prev?.[i];
    if (before != null && before >= 0 && before < SIDES.length) {
      const k = sides.findIndex(([, j]) => j === before);
      sides = [sides[k]!, ...sides.slice(0, k), ...sides.slice(k + 1)];
    }
    for (const [s, k] of sides) {
      const r = at(c, s);
      if (placed.some((p) => overlaps(p, r))) continue;
      if (avoid.some((seg) => segmentHitsRect([seg[0], seg[1]], [seg[2], seg[3]], r))) continue;
      placed.push(r);
      out[i] = { x: r.x0, y: r.y0, side: k };
      break;
    }
  }
  return out;
}
