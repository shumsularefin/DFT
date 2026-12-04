// Charge per atom from a volumetric density on a periodic grid (D-158): the Voronoi partition (each grid point
// goes to its nearest atom) and the Bader partition by the on-grid steepest ascent of Henkelman, Arnaldsson and
// Jonsson (each grid point climbs to the neighbour with the largest rise per unit length until it reaches a
// maximum; each maximum, with the points that reach it, goes to the nearest atom). Grid conventions as in
// volumeTools.ts: point (i, j, k) at fractional (i/nx, j/ny, k/nz), x-fastest values.
// @source S-029 (on-grid Bader algorithm), S-084 (grid Bader analysis; the bader program assigns each Bader
// volume to the nearest atom), S-019 (grid layout)
import { cellVolume, fracToCart } from '../crystal/lattice';
import type { Mat3, Vec3 } from '../crystal/types';

import type { Grid3 } from './volumeTools';

type Values = ArrayLike<number>;

export interface Partition {
  /** Integral of the field over each atom's region (electrons for a charge density in e/Å³). */
  charge: number[];
  /** Volume of each atom's region in Å³. */
  volume: number[];
  /** Grid point index to atom index. */
  owner: Int32Array;
  /** Bader only: how many maxima the density has on the grid, and the largest distance (Å) from one to its atom. */
  maxima?: number;
  maxDist?: number;
}

const orthogonal = (m: Mat3) => {
  const dot = (a: number, b: number) => m[a]![0] * m[b]![0] + m[a]![1] * m[b]![1] + m[a]![2] * m[b]![2];
  const n = (a: number) => Math.sqrt(dot(a, a));
  return [
    [0, 1],
    [0, 2],
    [1, 2],
  ].every(([a, b]) => Math.abs(dot(a!, b!)) < 1e-9 * n(a!) * n(b!));
};

/** Squared distance in Å from fractional point f to atom a, over the nearest periodic images. */
function nearest(lattice: Mat3, atoms: readonly Vec3[], f: Vec3): { a: number; d2: number } {
  let best = { a: 0, d2: Infinity };
  const r = orthogonal(lattice) ? 0 : 1;
  atoms.forEach((p, a) => {
    const df = [0, 1, 2].map((k) => {
      const x = f[k]! - p[k]!;
      return x - Math.round(x);
    });
    // The nearest image in fractional terms is the nearest in space for a right-angled cell; for a skewed cell
    // try the images next to it too.
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -r; k <= r; k++) {
          const x = fracToCart([df[0]! + i, df[1]! + j, df[2]! + k], lattice);
          const d2 = x[0] * x[0] + x[1] * x[1] + x[2] * x[2];
          if (d2 < best.d2) best = { a, d2 };
        }
  });
  return best;
}

function sums(v: Values, g: Grid3, lattice: Mat3, owner: Int32Array, n: number) {
  const dv = cellVolume(lattice) / (g[0] * g[1] * g[2]);
  const charge = new Array<number>(n).fill(0);
  const count = new Array<number>(n).fill(0);
  for (let p = 0; p < owner.length; p++) {
    charge[owner[p]!]! += v[p]!;
    count[owner[p]!]!++;
  }
  return { charge: charge.map((q) => q * dv), volume: count.map((c) => c * dv) };
}

/** Voronoi partition: each grid point belongs to its nearest atom (fractional coordinates of the atoms). */
export function voronoiPartition(v: Values, g: Grid3, lattice: Mat3, atoms: readonly Vec3[]): Partition {
  if (!atoms.length) throw new RangeError('There are no atoms to share the density among.');
  const owner = new Int32Array(g[0] * g[1] * g[2]);
  for (let k = 0; k < g[2]; k++)
    for (let j = 0; j < g[1]; j++)
      for (let i = 0; i < g[0]; i++)
        owner[i + g[0] * (j + g[1] * k)] = nearest(lattice, atoms, [i / g[0], j / g[1], k / g[2]]).a;
  return { ...sums(v, g, lattice, owner, atoms.length), owner };
}

/** Bader partition by on-grid steepest ascent (S-029). */
export function baderPartition(v: Values, g: Grid3, lattice: Mat3, atoms: readonly Vec3[]): Partition {
  if (!atoms.length) throw new RangeError('There are no atoms to share the density among.');
  const [nx, ny, nz] = g;
  const N = nx * ny * nz;
  // The 26 neighbours and the length of each step in Å.
  const steps: { di: number; dj: number; dk: number; inv: number }[] = [];
  for (let dk = -1; dk <= 1; dk++)
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj && !dk) continue;
        const x = fracToCart([di / nx, dj / ny, dk / nz], lattice);
        steps.push({ di, dj, dk, inv: 1 / Math.hypot(x[0], x[1], x[2]) });
      }
  // up[p] = the neighbour of steepest ascent, or p itself at a maximum.
  const up = new Int32Array(N);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const p = i + nx * (j + ny * k);
        const vp = v[p]!;
        let best = p;
        let bestRise = 0;
        for (const s of steps) {
          const q = ((i + s.di + nx) % nx) + nx * (((j + s.dj + ny) % ny) + ny * ((k + s.dk + nz) % nz));
          const rise = (v[q]! - vp) * s.inv;
          if (rise > bestRise) {
            bestRise = rise;
            best = q;
          }
        }
        up[p] = best;
      }
  // Follow each path to its maximum, remembering the end for every point on the way.
  const top = new Int32Array(N).fill(-1);
  const path: number[] = [];
  for (let p = 0; p < N; p++) {
    let q = p;
    while (top[q] === -1 && up[q] !== q) {
      path.push(q);
      q = up[q]!;
    }
    const end = top[q] === -1 ? q : top[q]!;
    top[q] = end;
    for (const r of path) top[r] = end;
    path.length = 0;
  }
  // Each maximum goes to its nearest atom.
  const maxAtom = new Map<number, number>();
  let maxDist = 0;
  for (let p = 0; p < N; p++)
    if (up[p] === p) {
      const i = p % nx;
      const j = Math.floor(p / nx) % ny;
      const k = Math.floor(p / (nx * ny));
      const n = nearest(lattice, atoms, [i / nx, j / ny, k / nz]);
      maxAtom.set(p, n.a);
      maxDist = Math.max(maxDist, Math.sqrt(n.d2));
    }
  const owner = new Int32Array(N);
  for (let p = 0; p < N; p++) owner[p] = maxAtom.get(top[p]!)!;
  return { ...sums(v, g, lattice, owner, atoms.length), owner, maxima: maxAtom.size, maxDist };
}
