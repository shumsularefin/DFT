// Two phases in one cell for an interface (D-148): the second structure is strained in-plane to the first one's a
// and b and placed on top of it along the normal to the ab plane, a chosen distance above its top atom layer. This
// is the construction of ASE's ase.build.stack (S-182): the in-plane vectors of the result are those of the first
// cell, the second cell takes the strain, and the gap between the two is set by the user.
// @source S-182 (ASE build.stack: strain the second cell in-plane to the first, stack along the third axis with
// a given distance), S-036 (lattice geometry)
import { cross, dot, norm, scale, sub, add } from './linalg';
import { cartToFrac, fracToCart } from './lattice';
import type { Mat3, Structure, Vec3 } from './types';

export interface InPlaneMatch {
  /** Strain the second cell takes along a and b: |a1| / |a2| - 1 (0.02 means stretched by 2 percent). */
  strainA: number;
  strainB: number;
  /** gamma of the first cell minus gamma of the second, degrees. */
  shearDeg: number;
  /** In-plane area of the first cell over that of the second, minus 1. */
  areaStrain: number;
}

export interface StackOptions {
  /** Distance along the normal from the top atom of the first phase to the bottom atom of the second, Angstrom. */
  gap: number;
  /** Space above the second phase, Angstrom. Null makes the stack periodic: the same gap repeats at the top. */
  vacuum: number | null;
}

export interface StackResult {
  structure: Structure;
  match: InPlaneMatch;
  /** Atom heights along the normal: first phase from 0 to t1, second from t1 + gap to t1 + gap + t2. */
  thickness1: number;
  thickness2: number;
  /** For each atom of the result, 1 or 2: the phase it came from. */
  phase: (1 | 2)[];
  /** Height of the lowest atom of the first phase in its own cell: the result moved the first phase down by it. */
  firstLow: number;
}

const unit = (v: Vec3): Vec3 => scale(v, 1 / norm(v));
const angleDeg = (u: Vec3, v: Vec3) =>
  (Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (norm(u) * norm(v))))) * 180) / Math.PI;

/** How much the second cell must be strained in-plane to take the first cell's a and b. */
export function inPlaneMatch(first: Mat3, second: Mat3): InPlaneMatch {
  const [a1, b1] = first;
  const [a2, b2] = second;
  return {
    strainA: norm(a1) / norm(a2) - 1,
    strainB: norm(b1) / norm(b2) - 1,
    shearDeg: angleDeg(a1, b1) - angleDeg(a2, b2),
    areaStrain: norm(cross(a1, b1)) / norm(cross(a2, b2)) - 1,
  };
}

/** Unit normal to the ab plane on the side of c. */
export function planeNormal(L: Mat3): Vec3 {
  const n = unit(cross(L[0], L[1]));
  return dot(n, L[2]) < 0 ? scale(n, -1) : n;
}

/**
 * Heights of the atoms along the normal, made contiguous: the fractional c of each atom is shifted by whole cells
 * so that the largest empty stretch of the cell (the vacuum of a slab, or the widest gap between layers of a bulk
 * cell) lies at the top. Returns the c offset per atom and the lowest height.
 */
function contiguous(s: Structure): { fc: number[]; lo: number; hi: number } {
  const n = planeNormal(s.lattice);
  const wrapped = s.frac.map((f) => f[2] - Math.floor(f[2]));
  const order = wrapped.map((z, i) => [z, i] as const).sort((x, y) => x[0] - y[0]);
  // the widest gap between neighbouring c values, around the circle
  let cut = 0;
  let widest = -1;
  for (let k = 0; k < order.length; k++) {
    const z = order[k]![0];
    const next = k + 1 < order.length ? order[k + 1]![0] : order[0]![0] + 1;
    if (next - z > widest) {
      widest = next - z;
      cut = next;
    }
  }
  // atoms below the cut move up one cell, so the run starts at the cut
  const fc = wrapped.map((z) => (z < cut - 1e-12 ? z + 1 : z));
  const h = s.frac.map((f, i) => dot(fracToCart([f[0], f[1], fc[i]!], s.lattice), n));
  return { fc, lo: Math.min(...h), hi: Math.max(...h) };
}

/**
 * Put `second` on top of `first`. The result has the first cell's a and b; its c is the normal to the ab plane
 * times the total height (both phases, the gap, and the vacuum or a second gap). The second phase keeps its own
 * fractional in-plane positions and its own stacking (the in-plane part of its c), strained to the first cell.
 */
export function stackPhases(first: Structure, second: Structure, opts: StackOptions): StackResult {
  if (!(opts.gap >= 0)) throw new RangeError('The gap must be zero or more.');
  if (opts.vacuum !== null && !(opts.vacuum >= 0)) throw new RangeError('The vacuum must be zero or more.');
  if (!first.frac.length || !second.frac.length) throw new RangeError('Both phases need atoms.');
  const L1 = first.lattice;
  const n = planeNormal(L1);
  // The second cell strained in-plane: a, b of the first; its c keeps its components along its own a, b (the
  // stacking offset) and its height along its own normal.
  const L2 = second.lattice;
  const n2 = planeNormal(L2);
  const c2h = dot(L2[2], n2);
  const inPlane2 = cartToFrac(sub(L2[2], scale(n2, c2h)), L2);
  const c2 = add(add(scale(L1[0], inPlane2[0]), scale(L1[1], inPlane2[1])), scale(n, c2h));
  const L2s: Mat3 = [L1[0], L1[1], c2];

  const A = contiguous(first);
  const B = contiguous(second);
  const t1 = A.hi - A.lo;
  // heights in the strained second cell
  const cartB = second.frac.map((f, i) => fracToCart([f[0], f[1], B.fc[i]!], L2s));
  const hB = cartB.map((x) => dot(x, n));
  const loB = Math.min(...hB);
  const t2 = Math.max(...hB) - loB;
  const H = t1 + opts.gap + t2 + (opts.vacuum === null ? opts.gap : opts.vacuum);
  if (!(H > 1e-6)) throw new RangeError('The stack has no height: give a gap or some vacuum.');
  const L: Mat3 = [L1[0], L1[1], scale(n, H)];

  const species: string[] = [];
  const frac: Vec3[] = [];
  const phase: (1 | 2)[] = [];
  const put = (x: Vec3, el: string, p: 1 | 2) => {
    const f = cartToFrac(x, L);
    frac.push([f[0] - Math.floor(f[0]), f[1] - Math.floor(f[1]), Math.min(Math.max(f[2], 0), 1 - 1e-12)]);
    species.push(el);
    phase.push(p);
  };
  first.frac.forEach((f, i) => {
    const x = fracToCart([f[0], f[1], A.fc[i]!], L1);
    put(sub(x, scale(n, A.lo)), first.species[i]!, 1);
  });
  cartB.forEach((x, i) => put(add(x, scale(n, t1 + opts.gap - loB)), second.species[i]!, 2));
  return {
    structure: { lattice: L, species, frac, comment: 'stacked interface' },
    match: inPlaneMatch(L1, L2),
    thickness1: t1,
    thickness2: t2,
    phase,
    firstLow: A.lo,
  };
}
