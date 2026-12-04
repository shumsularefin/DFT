// Stacking two phases (D-148). The checks are the definitions the construction must meet (S-182): the result keeps
// the first cell's a and b, its c is normal to them, the gap between the phases is the one asked for, the second
// phase's strain is the ratio of the in-plane lengths, and every atom of both phases is kept once.
import { describe, expect, it } from 'vitest';
import { cross, dot, norm } from './linalg';
import { fracToCart, latticeParameters } from './lattice';
import { inPlaneMatch, planeNormal, stackPhases } from './stack';
import type { Mat3, Structure, Vec3 } from './types';

const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol);
const square = (a: number, c: number, el: string, z: number[]): Structure => ({
  lattice: [
    [a, 0, 0],
    [0, a, 0],
    [0, 0, c],
  ],
  species: z.map(() => el),
  frac: z.map((f, i) => [i % 2 ? 0.5 : 0, i % 2 ? 0.5 : 0, f] as Vec3),
});
const heights = (s: Structure) => {
  const n = planeNormal(s.lattice);
  return s.frac.map((f) => dot(fracToCart(f, s.lattice), n));
};

describe('stacking a second phase on a first (S-182)', () => {
  // two layers 2 A apart in a 20 A cell (a slab with vacuum), and three layers 1.9 A apart in an 18 A cell
  const A = square(3.6, 20, 'Cu', [0.3, 0.4]);
  const B = square(3.7, 18, 'Ni', [0.5, 0.5 + 1.9 / 18, 0.5 + 3.8 / 18]);

  it('keeps the first cell in-plane, puts c along the normal, and has the height t1 + gap + t2 + vacuum', () => {
    const r = stackPhases(A, B, { gap: 2.5, vacuum: 15 });
    const L = r.structure.lattice;
    expect(L[0]).toEqual(A.lattice[0]);
    expect(L[1]).toEqual(A.lattice[1]);
    close(norm(cross(L[0], L[2])), norm(L[0]) * norm(L[2]));
    close(r.thickness1, 2);
    close(r.thickness2, 3.8);
    close(norm(L[2]), 2 + 2.5 + 3.8 + 15);
    expect(r.structure.species).toEqual(['Cu', 'Cu', 'Ni', 'Ni', 'Ni']);
    expect(r.phase).toEqual([1, 1, 2, 2, 2]);
  });
  it('the gap between the top atom of the first phase and the bottom atom of the second is the one asked for', () => {
    const r = stackPhases(A, B, { gap: 2.5, vacuum: 15 });
    const h = heights(r.structure);
    const top1 = Math.max(...h.filter((_, i) => r.phase[i] === 1));
    const bottom2 = Math.min(...h.filter((_, i) => r.phase[i] === 2));
    close(bottom2 - top1, 2.5);
    close(Math.min(...h), 0);
  });
  it('periodic: the same gap repeats at the top of the cell', () => {
    const r = stackPhases(A, B, { gap: 2.2, vacuum: null });
    close(norm(r.structure.lattice[2]), 2 + 2.2 + 3.8 + 2.2);
  });
  it('the second phase takes the in-plane strain |a1| / |a2| - 1', () => {
    const m = inPlaneMatch(A.lattice, B.lattice);
    close(m.strainA, 3.6 / 3.7 - 1);
    close(m.strainB, 3.6 / 3.7 - 1);
    close(m.shearDeg, 0);
    close(m.areaStrain, (3.6 * 3.6) / (3.7 * 3.7) - 1);
  });
  it('a slab cut across the cell boundary is joined before stacking', () => {
    const split = square(3.6, 20, 'Cu', [0.95, 0.05]);
    const r = stackPhases(split, B, { gap: 2, vacuum: 10 });
    close(r.thickness1, 2);
  });
  it('a hexagonal second phase keeps its stacking offset; c of the result is normal to the plane', () => {
    const hex = (a: number): Mat3 => [
      [a, 0, 0],
      [-a / 2, (a * Math.sqrt(3)) / 2, 0],
      [0, 0, 15],
    ];
    const first: Structure = { lattice: hex(2.5), species: ['C'], frac: [[0, 0, 0.5]] };
    // second: an AB pair with in-plane offset (1/3, 2/3), and a tilted c
    const tilted = hex(2.46);
    const second: Structure = {
      lattice: [tilted[0], tilted[1], [0.4, 0.2, 14]],
      species: ['B', 'N'],
      frac: [
        [0, 0, 0.4],
        [1 / 3, 2 / 3, 0.6],
      ],
    };
    const r = stackPhases(first, second, { gap: 3.3, vacuum: 12 });
    const p = latticeParameters(r.structure.lattice);
    close(p.alpha, 90, 1e-9);
    close(p.beta, 90, 1e-9);
    close(p.gamma, 120, 1e-9);
    const [b, nAt] = [r.structure.frac[1]!, r.structure.frac[2]!];
    // the in-plane offset of N from B in fractions of a and b, including the tilt of the second cell's c
    // (0.2 of its c between the two layers, whose in-plane part is (0.4, 0.2) A in the second cell's frame)
    const tiltFrac = [(0.2 * (0.4 + 0.2 / Math.sqrt(3))) / 2.46, (0.2 * (0.2 / (Math.sqrt(3) / 2))) / 2.46];
    const d = [nAt[0] - b[0], nAt[1] - b[1]].map((x, k) => x - (1 / 3) * (k ? 2 : 1) - tiltFrac[k]!);
    for (const x of d) close(x - Math.round(x), 0, 1e-9);
    const h = heights(r.structure);
    close(h[2]! - h[1]!, 0.2 * 14, 1e-9);
  });
  it('refuses a negative gap and an empty phase', () => {
    expect(() => stackPhases(A, B, { gap: -1, vacuum: 10 })).toThrow(/gap/);
    expect(() => stackPhases(A, { ...B, species: [], frac: [] }, { gap: 2, vacuum: 10 })).toThrow(/atoms/);
  });
});
