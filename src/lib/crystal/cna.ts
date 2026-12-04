// Local structure of each atom by adaptive common neighbour analysis (D-163), as OVITO does it: FCC, HCP, BCC,
// icosahedral or other. For FCC, HCP and icosahedral the 12 nearest neighbours are taken with a cutoff of
// (1 + sqrt 2)/2 times their mean distance; for BCC the 14 nearest, with a cutoff of (1 + sqrt 2)/2 times the mean
// of (2/sqrt 3) times the first 8 and the next 6. For each neighbour j the signature is (common neighbours of i
// and j, bonds among them, bonds in the largest connected cluster of those bonds):
//   FCC: 12 x (4,2,1); HCP: 6 x (4,2,1) + 6 x (4,2,2); ICO: 12 x (5,5,5); BCC: 8 x (6,6,6) + 6 x (4,4,4).
// @source S-191 (A. Stukowski 2012: adaptive common neighbour analysis), S-192 (J. D. Honeycutt, H. C. Andersen
// 1987: common neighbour analysis signatures), S-186 (OVITO manual)
import { cellVolume, fracToCart } from './lattice';
import type { Structure, Vec3 } from './types';

export type LocalStructure = 'FCC' | 'HCP' | 'BCC' | 'ICO' | 'Other';

interface Nb {
  v: Vec3;
  r: number;
}

/** The nearest `count` neighbours of atom i over periodic images (fewer when the structure has fewer). */
function nearest(s: Structure, i: number, count: number): Nb[] {
  const L = s.lattice;
  const V = cellVolume(L);
  const area = (a: Vec3, b: Vec3) =>
    Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
  // reach far enough to hold about 2 count atoms: a sphere of that many atomic volumes
  const rNeed = Math.cbrt((3 * (V / s.frac.length) * Math.max(2 * count, 30)) / (4 * Math.PI));
  const reach = [area(L[1], L[2]), area(L[2], L[0]), area(L[0], L[1])].map(
    (A) => Math.ceil(rNeed / (V / A)) + 1,
  );
  const c = s.frac[i]!;
  const out: Nb[] = [];
  s.frac.forEach((f) => {
    const d = [0, 1, 2].map((k) => f[k]! - c[k]! - Math.round(f[k]! - c[k]!));
    for (let a = -reach[0]!; a <= reach[0]!; a++)
      for (let b = -reach[1]!; b <= reach[1]!; b++)
        for (let e = -reach[2]!; e <= reach[2]!; e++) {
          const v = fracToCart([d[0]! + a, d[1]! + b, d[2]! + e], L);
          const r = Math.hypot(v[0], v[1], v[2]);
          if (r > 1e-6) out.push({ v, r });
        }
  });
  return out.sort((x, y) => x.r - y.r).slice(0, count);
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The CNA signatures of one atom's neighbours, sorted, as "c,b,l" strings. */
function signatures(nb: Nb[], cutoff: number): string[] {
  const n = nb.length;
  const bonded = (p: number, q: number) => dist(nb[p]!.v, nb[q]!.v) <= cutoff;
  const out: string[] = [];
  for (let j = 0; j < n; j++) {
    const common = [...Array(n).keys()].filter((k) => k !== j && bonded(j, k));
    const bonds: [number, number][] = [];
    for (let p = 0; p < common.length; p++)
      for (let q = p + 1; q < common.length; q++)
        if (bonded(common[p]!, common[q]!)) bonds.push([common[p]!, common[q]!]);
    // largest cluster of bonds that share atoms
    const seen = new Array<boolean>(bonds.length).fill(false);
    let longest = 0;
    for (let b = 0; b < bonds.length; b++) {
      if (seen[b]) continue;
      seen[b] = true;
      const stack = [b];
      let size = 0;
      while (stack.length) {
        const x = bonds[stack.pop()!]!;
        size++;
        bonds.forEach((y, k) => {
          if (!seen[k] && (y[0] === x[0] || y[0] === x[1] || y[1] === x[0] || y[1] === x[1])) {
            seen[k] = true;
            stack.push(k);
          }
        });
      }
      longest = Math.max(longest, size);
    }
    out.push(`${common.length},${bonds.length},${longest}`);
  }
  return out.sort();
}

const count = (sig: string[], key: string) => sig.filter((x) => x === key).length;

/** Adaptive CNA type of atom i (S-191). */
export function localStructure(s: Structure, i: number): LocalStructure {
  const k = (1 + Math.SQRT2) / 2;
  const n12 = nearest(s, i, 12);
  if (n12.length === 12) {
    const cut = (k * n12.reduce((a, x) => a + x.r, 0)) / 12;
    const sig = signatures(n12, cut);
    if (count(sig, '4,2,1') === 12) return 'FCC';
    if (count(sig, '4,2,1') === 6 && count(sig, '4,2,2') === 6) return 'HCP';
    if (count(sig, '5,5,5') === 12) return 'ICO';
  }
  const n14 = nearest(s, i, 14);
  if (n14.length === 14) {
    const first = n14.slice(0, 8).reduce((a, x) => a + x.r, 0) / 8;
    const next = n14.slice(8).reduce((a, x) => a + x.r, 0) / 6;
    const cut = (k * ((2 / Math.sqrt(3)) * first + next)) / 2;
    const sig = signatures(n14, cut);
    if (count(sig, '6,6,6') === 8 && count(sig, '4,4,4') === 6) return 'BCC';
  }
  return 'Other';
}

/** The type of every atom and how many of each. */
export function cnaAll(s: Structure): { types: LocalStructure[]; counts: Record<LocalStructure, number> } {
  const types = s.frac.map((_, i) => localStructure(s, i));
  const counts: Record<LocalStructure, number> = { FCC: 0, HCP: 0, BCC: 0, ICO: 0, Other: 0 };
  for (const t of types) counts[t]++;
  return { types, counts };
}
