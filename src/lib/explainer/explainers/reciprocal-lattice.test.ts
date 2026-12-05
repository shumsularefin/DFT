// E19 numbers: the drawn b's are the library's reciprocal vectors, a_i . b_j = 2 pi delta_ij for every cell the sliders
// reach, and the narrated lengths are 2 pi / (a sin gamma).
import { describe, expect, it } from 'vitest';
import { reciprocalLattice } from '../../crystal/lattice';
import { dots, explainer, realCell } from './reciprocal-lattice';

describe('reciprocal-lattice numbers', () => {
  it('a_i . b_j is 2 pi delta_ij for every tilt and size', () => {
    for (const a of [3, 4, 8])
      for (const g of [60, 75, 90]) {
        const A = realCell(a, g);
        const D = dots(A, reciprocalLattice(A));
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) expect(D[i]![j]!).toBeCloseTo(i === j ? 1 : 0, 12);
      }
  });
  it('b1 is perpendicular to a2 and a3', () => {
    const A = realCell(4, 60);
    const b1 = reciprocalLattice(A)[0]!;
    for (const r of [A[1]!, A[2]!]) expect(b1[0] * r[0] + b1[1] * r[1] + b1[2] * r[2]).toBeCloseTo(0, 12);
  });
  it('|b1| = 2 pi / (a sin gamma), and narration matches', () => {
    const len = (a: number, g: number) => Math.hypot(...reciprocalLattice(realCell(a, g))[0]!);
    expect(len(4, 60)).toBeCloseTo((2 * Math.PI) / (4 * Math.sin(Math.PI / 3)), 12);
    const text = explainer.beats.map((b) => b.narration).join(' ');
    for (const v of [len(4, 90), len(4, 60), len(8, 60)]) expect(text).toContain(v.toFixed(3));
  });
});
