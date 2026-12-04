// Symmetry-linked editing in the Material Builder (VESTA style, D-143): which atoms of a cell are equivalent by
// symmetry, and how to move one site so that every equivalent atom follows it.
// @source S-032 (equivalent atoms as spglib defines them), S-105 (operations as pairs (W, w); orbits of a site)
// The operations are found as in cellOperations (symmetryElements.ts, checked against moyo), with a spatial hash
// so supercells of a few hundred atoms stay fast. An atom's label may carry more than its element (for example its
// magnetic moment), so atoms with different moments are never linked.
import { latticeRotations, type CellOp } from './symmetryElements';
import type { Mat3, Vec3 } from './types';

export interface LabelledCell {
  lattice: Mat3;
  frac: readonly Vec3[];
  /** One label per atom: atoms are linked only when their labels are equal. */
  labels: readonly string[];
}

export interface SiteOrbits {
  /** For each atom, the index of the first atom of its orbit (spglib's equivalent_atoms convention). */
  orbit: number[];
  /** Number of operations of the cell (1 means no symmetry: every atom is its own orbit). */
  nOps: number;
  ops: CellOp[];
}

type V = [number, number, number];
const fmul = (f: Vec3, r: CellOp['rotation']): V => [
  f[0] * r[0][0] + f[1] * r[1][0] + f[2] * r[2][0],
  f[0] * r[0][1] + f[1] * r[1][1] + f[2] * r[2][1],
  f[0] * r[0][2] + f[1] * r[1][2] + f[2] * r[2][2],
];
const apply = (f: Vec3, op: CellOp): V => {
  const r = fmul(f, op.rotation);
  return [r[0] + op.translation[0], r[1] + op.translation[1], r[2] + op.translation[2]];
};
const edges = (L: Mat3): V => [Math.hypot(...L[0]), Math.hypot(...L[1]), Math.hypot(...L[2])];
function sameSite(a: Vec3, b: Vec3, edge: Vec3, tol: number): boolean {
  for (let k = 0; k < 3; k++) {
    const d = a[k]! - b[k]!;
    if (Math.abs(d - Math.round(d)) * edge[k]! > tol) return false;
  }
  return true;
}
const GRID = 64;
const wrap01 = (x: number) => x - Math.floor(x);
const bin = (x: number) => Math.floor(wrap01(x) * GRID) % GRID;
/** A lookup of atoms by site: buckets of a grid over the cell, so a site is found by checking 27 buckets. */
function siteIndex(c: LabelledCell, edge: Vec3, tol: number) {
  const buckets = new Map<number, number[]>();
  const key = (a: number, b: number, d: number) =>
    (((a + GRID) % GRID) * GRID + ((b + GRID) % GRID)) * GRID + ((d + GRID) % GRID);
  c.frac.forEach((f, k) => {
    const id = key(bin(f[0]), bin(f[1]), bin(f[2]));
    const list = buckets.get(id);
    if (list) list.push(k);
    else buckets.set(id, [k]);
  });
  // Buckets one apart are enough while tol is under one bucket width; otherwise fall back to a full scan.
  const narrow = edge.every((e) => tol < e / GRID);
  return (f: Vec3, label: string): number => {
    if (!narrow) {
      for (let k = 0; k < c.frac.length; k++)
        if (c.labels[k] === label && sameSite(f, c.frac[k]!, edge, tol)) return k;
      return -1;
    }
    const b = [bin(f[0]), bin(f[1]), bin(f[2])];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let l = -1; l <= 1; l++) {
          const list = buckets.get(key(b[0]! + i, b[1]! + j, b[2]! + l));
          if (!list) continue;
          for (const k of list) if (c.labels[k] === label && sameSite(f, c.frac[k]!, edge, tol)) return k;
        }
    return -1;
  };
}

/** Every operation (R, t) that maps the labelled cell onto itself, t wrapped to [0, 1) (as cellOperations). */
export function labelledOperations(c: LabelledCell, tol = 1e-3): CellOp[] {
  const n = c.frac.length;
  if (!n) return [];
  const edge = edges(c.lattice);
  const at = siteIndex(c, edge, tol);
  // Start from the label with the fewest atoms: fewer candidate translations to try.
  const count = new Map<string, number>();
  c.labels.forEach((l) => count.set(l, (count.get(l) ?? 0) + 1));
  let a0 = 0;
  c.labels.forEach((l, i) => {
    if (count.get(l)! < count.get(c.labels[a0]!)!) a0 = i;
  });
  const isIdentity = (R: CellOp['rotation']) =>
    R.every((row, i) => row.every((x, j) => x === (i === j ? 1 : 0)));
  const wrapT = (t: Vec3): V =>
    [0, 1, 2].map((k) => {
      const y = wrap01(t[k]!);
      return y > 1 - 1e-9 || y < 1e-9 ? 0 : y;
    }) as V;
  // Translations t (for rotation R) that take the image of atom a0 onto an atom with its label and map every atom.
  const valid = (R: CellOp['rotation'], firstOnly: boolean): V[] => {
    const imgs = c.frac.map((f) => fmul(f, R));
    const found: V[] = [];
    for (let j = 0; j < n; j++) {
      if (c.labels[j] !== c.labels[a0]) continue;
      const t = wrapT([0, 1, 2].map((k) => c.frac[j]![k]! - imgs[a0]![k]!) as V);
      if (found.some((u) => sameSite(u, t, edge, tol))) continue;
      let all = true;
      for (let i = 0; i < n && all; i++) {
        const p = imgs[i]!;
        all = at([p[0] + t[0], p[1] + t[1], p[2] + t[2]], c.labels[i]!) >= 0;
      }
      if (all) {
        found.push(t);
        if (firstOnly) break;
      }
    }
    return found;
  };
  // The pure translations form a group T; every other rotation R comes with one coset t0 + T, so only its first t0
  // needs checking (a supercell of N cells has N times the operations, but the search stays near linear in them).
  const rotations = latticeRotations(c.lattice);
  const I = rotations.find(isIdentity);
  if (!I) return [];
  const T = valid(I, false);
  const out: CellOp[] = T.map((t) => ({ rotation: I, translation: t }));
  for (const R of rotations) {
    if (R === I) continue;
    const t0 = valid(R, true)[0];
    if (!t0) continue;
    for (const tau of T)
      out.push({ rotation: R, translation: wrapT([t0[0] + tau[0], t0[1] + tau[1], t0[2] + tau[2]]) });
  }
  return out;
}

/** Orbits of the atoms under the operations of the cell. tol in Angstrom. */
export function siteOrbits(c: LabelledCell, tol = 1e-3): SiteOrbits {
  const n = c.frac.length;
  const ops = labelledOperations(c, tol);
  const edge = edges(c.lattice);
  const at = siteIndex(c, edge, tol);
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  // Orbits under a group are the orbits under a generating set: the pure translations and one operation per rotation.
  const seenR = new Set<string>();
  const gens = ops.filter((op) => {
    const isT = op.rotation.every((row, i) => row.every((x, j) => x === (i === j ? 1 : 0)));
    if (isT) return true;
    const k = op.rotation.flat().join(',');
    if (seenR.has(k)) return false;
    seenR.add(k);
    return true;
  });
  for (const op of gens)
    for (let i = 0; i < n; i++) {
      const j = at(apply(c.frac[i]!, op), c.labels[i]!);
      if (j < 0) continue;
      const a = find(i);
      const b = find(j);
      if (a !== b) parent[Math.max(a, b)] = Math.min(a, b);
    }
  // Label each orbit by its first atom.
  const first = new Map<number, number>();
  const orbit = parent.map((_, i) => {
    const r = find(i);
    if (!first.has(r)) first.set(r, i);
    return first.get(r)!;
  });
  return { orbit, nOps: Math.max(1, ops.length), ops };
}

const det3 = (R: CellOp['rotation']) =>
  R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) -
  R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) +
  R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);

/**
 * Enantiomorphic copies (D-166): true for an atom when every operation of the cell that carries the first atom of
 * its orbit onto it is improper (det W = -1: an inversion, a mirror, a glide or a rotoinversion), so the atom is a
 * mirror image of that first atom. An atom whose site symmetry holds an improper operation is its own mirror image
 * (proper and improper operations both reach it) and is never marked; nor is any atom of a cell with no improper
 * operation. @source S-105 (operations (W, w); a proper operation has det W = +1, an improper one det W = -1)
 */
export function enantiomorphs(c: LabelledCell, tol = 1e-3, orbits?: SiteOrbits): boolean[] {
  const o = orbits ?? siteOrbits(c, tol);
  const n = c.frac.length;
  const at = siteIndex(c, edges(c.lattice), tol);
  const proper = new Array<boolean>(n).fill(false);
  const improper = new Array<boolean>(n).fill(false);
  const reps = o.orbit.flatMap((r, i) => (r === i ? [i] : []));
  for (const op of o.ops) {
    const d = det3(op.rotation);
    for (const r of reps) {
      const j = at(apply(c.frac[r]!, op), c.labels[r]!);
      if (j < 0) continue;
      if (d > 0) proper[j] = true;
      else improper[j] = true;
    }
  }
  return improper.map((x, j) => x && !proper[j]);
}

/** Every atom that shares an orbit with one of the atoms in `idx`, in ascending order. */
export function expandToOrbits(orbit: readonly number[], idx: readonly number[]): number[] {
  const want = new Set(idx.map((i) => orbit[i]).filter((o) => o !== undefined));
  return orbit.flatMap((o, i) => (want.has(o) ? [i] : []));
}

/**
 * Move one site by a fractional shift d and carry its whole orbit with it: for each atom j of the orbit, an
 * operation g with g(rep) = j gives the new position g(rep + d). The result keeps the cell's symmetry when d is
 * allowed by the site symmetry of rep; otherwise every equivalent atom still moves consistently. Returns the new
 * fractional coordinates of the listed members (wrapped into [0, 1)); members no operation reaches keep the plain shift.
 */
export function symmetricShift(
  c: LabelledCell,
  ops: readonly CellOp[],
  rep: number,
  members: readonly number[],
  d: Vec3,
  tol = 1e-3,
): V[] {
  const edge = edges(c.lattice);
  const f0 = c.frac[rep]!;
  const moved: V = [f0[0] + d[0], f0[1] + d[1], f0[2] + d[2]];
  const wrap = (x: number) => {
    const y = x - Math.floor(x);
    return y > 1 - 1e-9 ? 0 : y;
  };
  return members.map((j) => {
    const fj = c.frac[j]!;
    const op = ops.find((g) => sameSite(apply(f0, g), fj, edge, tol));
    const p: V = op ? apply(moved, op) : [fj[0] + d[0], fj[1] + d[1], fj[2] + d[2]];
    return [wrap(p[0]), wrap(p[1]), wrap(p[2])];
  });
}
