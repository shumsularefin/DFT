// Comparing a structure with a reference (D-156): the displacement of each atom from its place in the reference,
// as OVITO's displacement vectors do, for a relaxation (POSCAR to CONTCAR) or one frame of a run; and the
// Wigner-Seitz analysis of point defects against a perfect reference (D-164).
// @source S-186 (OVITO manual: Displacement vectors, the minimum image convention and the affine mapping of the
// reference cell to the current one; Wigner-Seitz defect analysis)
import { fracToCart } from './lattice';
import type { Structure, Vec3 } from './types';

export interface Displacement {
  /** Atom index (file order, the same in both structures). */
  i: number;
  el: string;
  /** Cartesian displacement in Å, in the current cell. */
  d: Vec3;
  /** Its length in Å. */
  len: number;
}

export interface DisplacementResult {
  rows: Displacement[];
  maxLen: number;
  meanLen: number;
  rmsLen: number;
  /** The largest change of a cell vector component between the two cells, in Å. */
  cellChange: number;
}

/**
 * Displacement of each atom of `cur` from the same atom of `ref` (same count, same element order). The change of
 * fractional coordinates is taken to its nearest periodic image (an atom that crossed the cell edge moved a little,
 * not a whole cell) and expressed in the current cell, d = (f_cur - f_ref - n) L_cur: the reference is mapped onto
 * the current cell first, so a cell that relaxed does not show as a displacement of every atom.
 */
export function displacements(ref: Structure, cur: Structure): DisplacementResult {
  if (ref.species.length !== cur.species.length)
    throw new RangeError(
      `The reference has ${ref.species.length} atoms and this structure ${cur.species.length}; they must match one to one.`,
    );
  const bad = ref.species.findIndex((e, i) => e !== cur.species[i]);
  if (bad >= 0)
    throw new RangeError(
      `Atom ${bad + 1} is ${ref.species[bad]} in the reference and ${cur.species[bad]} here; the atoms must be in the same order.`,
    );
  const rows: Displacement[] = cur.frac.map((f, i) => {
    const r = ref.frac[i]!;
    const df = [0, 1, 2].map((k) => {
      const x = f[k]! - r[k]!;
      return x - Math.round(x);
    }) as unknown as Vec3;
    const d = fracToCart(df, cur.lattice);
    return { i, el: cur.species[i]!, d, len: Math.hypot(d[0], d[1], d[2]) };
  });
  const n = rows.length || 1;
  const lens = rows.map((r) => r.len);
  let cellChange = 0;
  for (let a = 0; a < 3; a++)
    for (let k = 0; k < 3; k++)
      cellChange = Math.max(cellChange, Math.abs(cur.lattice[a]![k]! - ref.lattice[a]![k]!));
  return {
    rows,
    maxLen: lens.reduce((a, b) => Math.max(a, b), 0),
    meanLen: lens.reduce((a, b) => a + b, 0) / n,
    rmsLen: Math.sqrt(lens.reduce((a, b) => a + b * b, 0) / n),
    cellChange,
  };
}

export interface WignerSeitz {
  /** For each site of the reference, how many atoms of the structure sit in its Wigner-Seitz cell. */
  occupancy: number[];
  /** For each atom of the structure, the reference site it was given to. */
  site: number[];
  /** Reference sites with no atom. */
  vacancies: number[];
  /** Atoms beyond the first in a site (each is an interstitial). */
  interstitials: number[];
  /** Atoms alone in a site of another element. */
  antisites: number[];
}

/**
 * Wigner-Seitz defect analysis: each atom of `cur` goes to the nearest site of `ref` (over periodic images), its
 * fractional coordinates taken in the reference cell so that a strained cell maps site to site. A site with no
 * atom is a vacancy; each atom past the first in a site is an interstitial; a site holding one atom of another
 * element is an antisite. The atom counts may differ.
 */
export function wignerSeitz(ref: Structure, cur: Structure): WignerSeitz {
  if (!ref.frac.length) throw new RangeError('The reference has no atoms.');
  const L = ref.lattice;
  const occupancy = new Array<number>(ref.frac.length).fill(0);
  const site = cur.frac.map((f) => {
    let best = { k: 0, d2: Infinity };
    ref.frac.forEach((r, k) => {
      const d = [0, 1, 2].map((m) => f[m]! - r[m]! - Math.round(f[m]! - r[m]!));
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let c = -1; c <= 1; c++) {
            const x = fracToCart([d[0]! + a, d[1]! + b, d[2]! + c], L);
            const d2 = x[0] * x[0] + x[1] * x[1] + x[2] * x[2];
            if (d2 < best.d2) best = { k, d2 };
          }
    });
    occupancy[best.k]!++;
    return best.k;
  });
  const vacancies = occupancy.flatMap((n, k) => (n === 0 ? [k] : []));
  const seen = new Array<number>(ref.frac.length).fill(0);
  const interstitials: number[] = [];
  site.forEach((k, i) => {
    seen[k]!++;
    if (seen[k]! > 1) interstitials.push(i);
  });
  const antisites = site.flatMap((k, i) =>
    occupancy[k] === 1 && cur.species[i] !== ref.species[k] ? [i] : [],
  );
  return { occupancy, site, vacancies, interstitials, antisites };
}
