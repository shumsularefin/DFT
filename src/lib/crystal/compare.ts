// Comparing a structure with a reference (D-156): the displacement of each atom from its place in the reference,
// as OVITO's displacement vectors do, for a relaxation (POSCAR to CONTCAR) or one frame of a run.
// @source S-186 (OVITO manual: Displacement vectors, the minimum image convention and the affine mapping of the
// reference cell to the current one)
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
