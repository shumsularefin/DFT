// What the Builder draws beyond the plain boundary box (D-149, VESTA's Boundary and Bonds dialogs): atoms reached
// through bonds from the atoms inside the box (one step, or until whole molecules are complete), and cutoff
// planes (hkl) that hide atoms beyond a given distance from the origin. Only what is drawn changes; the cell is not
// touched.
// @source S-036 (lattice geometry: the (hkl) plane normal is the reciprocal vector h b1 + k b2 + l b3, and the
// distance of a point from the origin along it is (h x + k y + l z) d_hkl with d_hkl = 2 pi / |G_hkl|)
import { norm } from './linalg';
import { fracToCart, reciprocalLattice } from './lattice';
import type { Mat3, Vec3 } from './types';

/** One drawn atom: the index of the atom in the cell and the cell it sits in (whole-cell shift). */
export interface Image {
  i: number;
  n: readonly [number, number, number];
}

/** How far the bond search goes beyond the boundary box. */
export type BondSearch = 'boundary' | 'once' | 'molecule';

/** A cutoff plane: atoms farther than `dist` Angstrom from the origin along the (hkl) normal are hidden. */
export interface CutoffPlane {
  h: number;
  k: number;
  l: number;
  dist: number;
}

/** Spacing d_hkl of the (hkl) planes, Angstrom (the plane need not be in lowest terms: (200) gives d_100 / 2). */
export function planeSpacing(lattice: Mat3, h: number, k: number, l: number): number {
  const [b1, b2, b3] = reciprocalLattice(lattice);
  const g: Vec3 = [0, 1, 2].map((c) => h * b1[c]! + k * b2[c]! + l * b3[c]!) as unknown as Vec3;
  const len = norm(g);
  if (!(len > 0)) throw new RangeError('(000) is not a plane.');
  return (2 * Math.PI) / len;
}

/** Signed distance of a fractional point from the origin along the (hkl) normal, Angstrom. */
export function distanceAlong(lattice: Mat3, plane: Pick<CutoffPlane, 'h' | 'k' | 'l'>, f: Vec3): number {
  return (
    (plane.h * f[0] + plane.k * f[1] + plane.l * f[2]) * planeSpacing(lattice, plane.h, plane.k, plane.l)
  );
}

/** Whether a point lies on the kept side of every cutoff plane (on the plane counts as kept). */
export function insideCutoff(lattice: Mat3, planes: readonly CutoffPlane[], f: Vec3, tol = 1e-4): boolean {
  return planes.every((p) => distanceAlong(lattice, p, f) <= p.dist + tol);
}

const key = (i: number, n: readonly number[]) => `${i},${n[0]},${n[1]},${n[2]}`;

/**
 * Atoms bonded to the given ones across cell boundaries. `bonded(a, b, d)` says whether atoms a and b at distance d
 * (Angstrom) are bonded; `reach` is the longest bond length any pair can have. With 'once', only the direct bond
 * partners of the starting atoms are added; with 'molecule', partners of partners too, until every molecule is
 * whole or `maxAtoms` is reached (a framework or a chain never ends, so it stops there: `capped`).
 */
export function bondSearch(
  lattice: Mat3,
  frac: readonly Vec3[],
  start: readonly Image[],
  bonded: (a: number, b: number, d: number) => boolean,
  reach: number,
  mode: BondSearch,
  maxAtoms = 3000,
): { added: Image[]; capped: boolean } {
  if (mode === 'boundary' || !start.length || !(reach > 0)) return { added: [], capped: false };
  // Neighbour list in one cell: for atom i, every (j, shift) within the bond rules. The shift range covers `reach`
  // along each axis: 1 / |b_k| (b without 2 pi) is the spacing of the lattice planes normal to b_k.
  const rec = reciprocalLattice(lattice);
  const span = [0, 1, 2].map((k) => Math.ceil(reach * (norm(rec[k]!) / (2 * Math.PI))) + 1);
  const cart = frac.map((f) => fracToCart(f, lattice));
  const nb: { j: number; s: [number, number, number] }[][] = frac.map(() => []);
  for (let i = 0; i < frac.length; i++)
    for (let j = 0; j < frac.length; j++)
      for (let x = -span[0]!; x <= span[0]!; x++)
        for (let y = -span[1]!; y <= span[1]!; y++)
          for (let z = -span[2]!; z <= span[2]!; z++) {
            if (i === j && x === 0 && y === 0 && z === 0) continue;
            const t = fracToCart([x, y, z], lattice);
            const d = Math.hypot(
              cart[j]![0] + t[0] - cart[i]![0],
              cart[j]![1] + t[1] - cart[i]![1],
              cart[j]![2] + t[2] - cart[i]![2],
            );
            if (d <= reach + 1e-9 && bonded(i, j, d)) nb[i]!.push({ j, s: [x, y, z] });
          }
  const seen = new Set(start.map((a) => key(a.i, a.n)));
  const added: Image[] = [];
  let frontier: readonly Image[] = start;
  let capped = false;
  while (frontier.length && !capped) {
    const next: Image[] = [];
    for (const a of frontier) {
      for (const { j, s } of nb[a.i]!) {
        const n = [a.n[0] + s[0], a.n[1] + s[1], a.n[2] + s[2]] as const;
        const k = key(j, n);
        if (seen.has(k)) continue;
        if (seen.size >= maxAtoms) {
          capped = true;
          break;
        }
        seen.add(k);
        const img = { i: j, n };
        added.push(img);
        next.push(img);
      }
      if (capped) break;
    }
    if (mode === 'once') break;
    frontier = next;
  }
  return { added, capped };
}
