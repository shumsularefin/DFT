// The structure in its Niggli-reduced cell (D-140, VESTA's Utilities > Niggli-Reduced Cell).
// @source S-055 (the lattice is reduced by niggliReduce, a port of spglib niggli.c with its golden tests). The atoms
// are re-expressed in the new cell: with L' = T L (T an integer matrix of determinant +1 or -1), a Cartesian
// position r = f L = f' L', so f' = f T^-1, wrapped into [0, 1). The atoms and their order are unchanged.
import { inv3, mul } from './linalg';
import { niggliReduce } from './niggli';
import type { Mat3, Structure, Vec3 } from './types';

export function niggliCell(s: Structure): { structure: Structure; transform: number[][]; changed: boolean } {
  const reduced = niggliReduce(s.lattice);
  const Tf = mul(reduced, inv3(s.lattice));
  const T = Tf.map((r) => r.map((x) => Math.round(x)));
  if (Tf.some((r, i) => r.some((x, j) => Math.abs(x - T[i]![j]!) > 1e-6)))
    throw new Error('The reduced cell is not an integer combination of the given cell.');
  const Ti = inv3(T as unknown as Mat3);
  const wrap = (x: number) => {
    const r = x - Math.floor(x);
    return r > 1 - 1e-10 ? 0 : r;
  };
  const frac = s.frac.map(
    (f) =>
      [0, 1, 2].map((j) =>
        wrap(f[0] * Ti[0]![j]! + f[1] * Ti[1]![j]! + f[2] * Ti[2]![j]!),
      ) as unknown as Vec3,
  );
  const changed = T.some((r, i) => r.some((x, j) => x !== (i === j ? 1 : 0)));
  return { structure: { ...s, lattice: reduced, frac }, transform: T, changed };
}
