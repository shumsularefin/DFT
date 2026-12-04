// Distributions of a periodic structure (D-162): the radial distribution function g(r), the bond lengths and the
// bond angles within a cutoff, as histograms.
//   g_ab(r) = V / (N_a N_b) * n_ab(r) / (4 pi r^2 dr)
// where n_ab(r) counts the ordered pairs (a, b) at a distance in [r - dr/2, r + dr/2), over periodic images; it
// tends to 1 at large r for a uniform liquid. For the total g(r), a and b run over every atom.
// @source S-190 (M. P. Allen, D. J. Tildesley, Computer Simulation of Liquids: the pair distribution function)
import { cellVolume, fracToCart } from './lattice';
import type { Structure, Vec3 } from './types';

export interface Histogram {
  /** Bin centres. */
  x: number[];
  y: number[];
}

/** Every neighbour of atom i within rMax Å (periodic images, not itself), as Cartesian vectors. */
function neighbours(
  s: Structure,
  i: number,
  rMax: number,
  only?: string,
): { j: number; v: Vec3; r: number }[] {
  const L = s.lattice;
  // how many cells to reach along each axis: rMax over the spacing of the lattice planes
  const V = cellVolume(L);
  const cr = (a: Vec3, b: Vec3) =>
    Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
  const reach = [cr(L[1], L[2]), cr(L[2], L[0]), cr(L[0], L[1])].map(
    (area) => Math.ceil(rMax / (V / area)) + 1,
  );
  const out: { j: number; v: Vec3; r: number }[] = [];
  const c = s.frac[i]!;
  s.frac.forEach((f, j) => {
    if (only && s.species[j] !== only) return;
    const d = [0, 1, 2].map((k) => f[k]! - c[k]! - Math.round(f[k]! - c[k]!));
    for (let a = -reach[0]!; a <= reach[0]!; a++)
      for (let b = -reach[1]!; b <= reach[1]!; b++)
        for (let e = -reach[2]!; e <= reach[2]!; e++) {
          const v = fracToCart([d[0]! + a, d[1]! + b, d[2]! + e], L);
          const r = Math.hypot(v[0], v[1], v[2]);
          if (r > 1e-6 && r <= rMax) out.push({ j, v, r });
        }
  });
  return out;
}

const bins = (lo: number, hi: number, dx: number) => {
  const n = Math.max(1, Math.round((hi - lo) / dx));
  return { n, x: Array.from({ length: n }, (_, k) => lo + (k + 0.5) * ((hi - lo) / n)), w: (hi - lo) / n };
};

/** g(r) from 0 to rMax with bin width dr; a and b restrict the pairs to two elements (partial g_ab). */
export function rdf(s: Structure, rMax: number, dr: number, a?: string, b?: string): Histogram {
  const { n, x, w } = bins(0, rMax, dr);
  const count = new Array<number>(n).fill(0);
  const centres = s.species.map((_, i) => i).filter((i) => !a || s.species[i] === a);
  const nb = b ? s.species.filter((e) => e === b).length : s.species.length;
  for (const i of centres)
    for (const p of neighbours(s, i, rMax, b)) {
      const k = Math.floor(p.r / w);
      if (k < n) count[k]!++;
    }
  const V = cellVolume(s.lattice);
  const y = count.map((c, k) => {
    const shell = (4 / 3) * Math.PI * ((x[k]! + w / 2) ** 3 - (x[k]! - w / 2) ** 3);
    return centres.length && nb ? (V * c) / (centres.length * nb * shell) : 0;
  });
  return { x, y };
}

/** Bond lengths within rMax Å, each pair once, as a histogram of counts. */
export function bondLengths(
  s: Structure,
  rMax: number,
  dr: number,
  a?: string,
  b?: string,
): Histogram & { n: number } {
  const { n, x, w } = bins(0, rMax, dr);
  const y = new Array<number>(n).fill(0);
  let total = 0;
  const inA = (j: number) => !a || s.species[j] === a;
  const inB = (j: number) => !b || s.species[j] === b;
  // half of the image vectors, so that an atom's bond to its own image is counted once
  const half = (v: Vec3) => v[0] > 0 || (v[0] === 0 && (v[1] > 0 || (v[1] === 0 && v[2] > 0)));
  s.species.forEach((_, i) => {
    if (!inA(i)) return;
    for (const p of neighbours(s, i, rMax, b)) {
      // a pair that is also counted from its other end (both atoms in both sets) is kept from one end only
      if (inA(p.j) && inB(i) && (p.j < i || (p.j === i && !half(p.v)))) continue;
      const k = Math.min(n - 1, Math.floor(p.r / w));
      y[k]!++;
      total++;
    }
  });
  return { x, y, n: total };
}

/** Angles (deg) at each centre atom between pairs of its neighbours within rMax Å, as a histogram of counts. */
export function bondAngles(
  s: Structure,
  rMax: number,
  dTheta: number,
  centre?: string,
  ligand?: string,
): Histogram & { n: number } {
  const { n, x, w } = bins(0, 180, dTheta);
  const y = new Array<number>(n).fill(0);
  let total = 0;
  s.species.forEach((e, i) => {
    if (centre && e !== centre) return;
    const nb = neighbours(s, i, rMax, ligand);
    for (let p = 0; p < nb.length; p++)
      for (let q = p + 1; q < nb.length; q++) {
        const u = nb[p]!;
        const v = nb[q]!;
        const c = (u.v[0] * v.v[0] + u.v[1] * v.v[1] + u.v[2] * v.v[2]) / (u.r * v.r);
        const t = (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
        y[Math.min(n - 1, Math.floor(t / w))]!++;
        total++;
      }
  });
  return { x, y, n: total };
}
