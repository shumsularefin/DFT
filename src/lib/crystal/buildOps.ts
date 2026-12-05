// Geometry for the Material Builder's editing tools (D-176): rotate, mirror, snap, nudge, duplicate and place an atom
// bonded to another. Positions are Cartesian in Angstrom unless a name says fractional; the Builder converts with
// its lattice. Every function returns new arrays and never changes its input.
// @source S-021 (Cordero covalent radii, the default bond length r_A + r_B), S-052 (ASE transcription of S-021)
import { covalentRadius } from '../chem/elements';
import { minimumImageDistance } from './lattice';
import type { Mat3, Vec3 } from './types';

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

/** A direction scaled to length 1; throws for a zero vector, which has no direction. */
export function unit(v: Vec3): Vec3 {
  const n = norm(v);
  if (!(n > 1e-12)) throw new Error('The direction has zero length.');
  return scale(v, 1 / n);
}

/** The mean position of the points. */
export function centroid(points: readonly Vec3[]): Vec3 {
  if (points.length === 0) throw new Error('No atoms are selected.');
  const s = points.reduce<Vec3>((acc, p) => add(acc, p), [0, 0, 0]);
  return scale(s, 1 / points.length);
}

/** Rotate points by angleDeg about the axis through center (right-hand rule; Rodrigues' formula). */
export function rotateAbout(points: readonly Vec3[], center: Vec3, axis: Vec3, angleDeg: number): Vec3[] {
  const k = unit(axis);
  const t = (angleDeg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  return points.map((p) => {
    const v = sub(p, center);
    const r = add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
    return add(center, r);
  });
}

/** Mirror points through the plane through center with the given normal. */
export function mirrorThrough(points: readonly Vec3[], center: Vec3, normal: Vec3): Vec3[] {
  const n = unit(normal);
  return points.map((p) => sub(p, scale(n, 2 * dot(sub(p, center), n))));
}

/** Move points by a Cartesian step. */
export const translate = (points: readonly Vec3[], d: Vec3): Vec3[] => points.map((p) => add(p, d));

/**
 * Snap fractional coordinates to the nearest multiple of 1/divisions. Values within 1e-9 of 1 wrap to 0, so a snapped
 * atom stays inside the cell.
 */
export function snapFrac(frac: Vec3, divisions: number): Vec3 {
  if (!Number.isInteger(divisions) || divisions < 1)
    throw new Error('The grid needs a whole number of steps.');
  return frac.map((x) => {
    const q = Math.round(x * divisions) / divisions;
    const w = q - Math.floor(q);
    return Math.abs(w - 1) < 1e-9 ? 0 : w;
  }) as unknown as Vec3;
}

/**
 * The usual single-bond length between two elements: the sum of their covalent radii (Cordero, S-021). A rule of
 * thumb for placing an atom, shown as Heuristic; null when either radius is unknown.
 */
export function defaultBondLength(a: string, b: string): number | null {
  const ra = covalentRadius(a);
  const rb = covalentRadius(b);
  return ra === null || rb === null ? null : Math.round((ra + rb) * 1000) / 1000;
}

/** The position at distance from `from` along `direction`. */
export function placeBonded(from: Vec3, direction: Vec3, distance: number): Vec3 {
  if (!(distance > 0)) throw new Error('The bond length must be above zero.');
  return add(from, scale(unit(direction), distance));
}

/**
 * A direction for a new bond on an atom that already has neighbours: away from their mean direction, so the new atom
 * lands on the open side. With no neighbours, or neighbours that cancel out, it falls back to `fallback`.
 */
export function openDirection(at: Vec3, neighbours: readonly Vec3[], fallback: Vec3 = [0, 0, 1]): Vec3 {
  if (neighbours.length === 0) return unit(fallback);
  const s = neighbours.reduce<Vec3>((acc, p) => add(acc, unit(sub(p, at))), [0, 0, 0]);
  return norm(s) < 1e-6 ? unit(fallback) : unit(scale(s, -1));
}

/**
 * Pairs closer than minDistance between new fractional positions and the existing ones, through the cell's periodic
 * images (indices into each list), to warn before two atoms overlap.
 */
export function clashes(
  added: readonly Vec3[],
  others: readonly Vec3[],
  lattice: Mat3,
  minDistance: number,
): { added: number; other: number; distance: number }[] {
  const out: { added: number; other: number; distance: number }[] = [];
  added.forEach((p, i) =>
    others.forEach((q, j) => {
      const d = minimumImageDistance(p, q, lattice);
      if (d < minDistance) out.push({ added: i, other: j, distance: d });
    }),
  );
  return out;
}
