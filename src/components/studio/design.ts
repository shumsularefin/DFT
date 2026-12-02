// Geometry tools for designing a new material in the Material Builder (D-129): strain, substitutional doping,
// random displacements (rattle) and lattice planes. Pure geometry on the cell; no energies are claimed.
// @source S-036, S-050 (reciprocal lattice: the (hkl) planes are perpendicular to G = h b1 + k b2 + l b3 and
//   their spacing is d = 1 / |G| with b_i the reciprocal vectors without the factor 2 pi)
import type { Mat3, Vec3 } from '../../lib/crystal/types';
import { inv3 } from '../../lib/crystal/linalg';

/** Small seeded generator (mulberry32) so a doped or rattled cell can be rebuilt exactly from its seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Strain each lattice vector by a percentage (positive stretches). Fractional coordinates are kept, so the atoms
 * follow the cell (a homogeneous strain); relax the positions afterwards.
 */
export function strainLattice(L: Mat3, percent: Vec3): Mat3 {
  return L.map((row, i) => row.map((x) => x * (1 + percent[i]! / 100))) as unknown as Mat3;
}

export interface DopeResult {
  species: string[];
  /** Indices of the sites that were changed. */
  changed: number[];
  /** Sites of the host element before doping. */
  hostCount: number;
}

/**
 * Replace `count` sites of element `from` by `to`, chosen at random with `seed`. One random arrangement among many:
 * different seeds give different (and differently stable) cells, so compare several before trusting one.
 */
export function dope(
  species: readonly string[],
  from: string,
  to: string,
  count: number,
  seed: number,
): DopeResult {
  const host = species.flatMap((s, i) => (s === from ? [i] : []));
  if (host.length === 0) throw new Error(`No ${from} site in this cell.`);
  if (!/^[A-Z][a-z]?$/.test(to)) throw new Error('Give the new element as a symbol, for example Sr.');
  if (!Number.isInteger(count) || count < 1 || count > host.length)
    throw new Error(`Choose between 1 and ${host.length} ${from} sites.`);
  const r = rng(seed);
  const pool = [...host];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const changed = pool.slice(0, count).sort((a, b) => a - b);
  const out = [...species];
  for (const i of changed) out[i] = to;
  return { species: out, changed, hostCount: host.length };
}

/**
 * Move every atom by a random Cartesian vector with each component uniform in [-amplitude, amplitude] (Angstrom),
 * to break the symmetry of a starting cell before a relaxation. Returns new fractional coordinates.
 */
export function rattle(frac: readonly Vec3[], L: Mat3, amplitude: number, seed: number): Vec3[] {
  if (!(amplitude > 0) || amplitude > 0.5)
    throw new Error('Choose an amplitude above 0 and at most 0.5 Angstrom.');
  const r = rng(seed);
  const Li = inv3(L);
  return frac.map((f) => {
    const d = [0, 1, 2].map(() => (2 * r() - 1) * amplitude);
    // fractional shift = d . L^-1 (rows of L are the lattice vectors)
    const df = [0, 1, 2].map((j) => d[0]! * Li[0]![j]! + d[1]! * Li[1]![j]! + d[2]! * Li[2]![j]!);
    return [f[0] + df[0]!, f[1] + df[1]!, f[2] + df[2]!] as Vec3;
  });
}

/** Spacing of the (hkl) planes, d = 1 / |h b1 + k b2 + l b3| with b the reciprocal vectors without 2 pi. */
export function dSpacing(L: Mat3, hkl: Vec3): number {
  if (hkl.every((x) => x === 0)) throw new Error('(000) is not a plane.');
  const Li = inv3(L); // columns of L^-1 are the reciprocal vectors b_i (without 2 pi)
  const g = [0, 1, 2].map((c) => hkl[0] * Li[c]![0]! + hkl[1] * Li[c]![1]! + hkl[2] * Li[c]![2]!);
  return 1 / Math.hypot(g[0]!, g[1]!, g[2]!);
}

/**
 * The (hkl) planes h x + k y + l z = n (x, y, z fractional) that cut the cell, as polygons of fractional corners in
 * order around the plane. Planes that only touch an edge or a corner are left out.
 */
export function planePolygons(hkl: Vec3, maxPlanes = 12): { n: number; corners: Vec3[] }[] {
  if (hkl.every((x) => x === 0)) throw new Error('(000) is not a plane.');
  const corners: Vec3[] = [];
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) corners.push([x, y, z]);
  const edges: [number, number][] = [];
  for (let i = 0; i < 8; i++)
    for (let j = i + 1; j < 8; j++) {
      const a = corners[i]!;
      const b = corners[j]!;
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) === 1) edges.push([i, j]);
    }
  const val = (p: Vec3) => hkl[0] * p[0] + hkl[1] * p[1] + hkl[2] * p[2];
  const vals = corners.map(val);
  const lo = Math.ceil(Math.min(...vals));
  const hi = Math.floor(Math.max(...vals));
  const out: { n: number; corners: Vec3[] }[] = [];
  for (let n = lo; n <= hi && out.length < maxPlanes; n++) {
    const pts: Vec3[] = [];
    for (const [i, j] of edges) {
      const va = vals[i]! - n;
      const vb = vals[j]! - n;
      if ((va < 0 && vb < 0) || (va > 0 && vb > 0) || va === vb) continue;
      const t = va / (va - vb);
      const a = corners[i]!;
      const b = corners[j]!;
      const p: Vec3 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
      if (!pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-9)) pts.push(p);
    }
    if (pts.length < 3) continue;
    // order around the centroid, in the plane: project on two axes perpendicular to hkl
    const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k]!, 0) / pts.length) as unknown as Vec3;
    const nrm = hkl;
    const u: Vec3 = Math.abs(nrm[0]) < 0.9 * Math.hypot(...nrm) ? [1, 0, 0] : [0, 1, 0];
    const cross = (a: Vec3, b: Vec3): Vec3 => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const e1 = cross(nrm, u);
    const e2 = cross(nrm, e1);
    const ang = (p: Vec3) => {
      const d: Vec3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      return Math.atan2(
        d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2],
        d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2],
      );
    };
    pts.sort((a, b) => ang(a) - ang(b));
    out.push({ n, corners: pts });
  }
  return out;
}
