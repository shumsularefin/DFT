import { describe, expect, it } from 'vitest';

import { displacements } from './compare';
import type { Structure } from './types';

const cubic = (a: number): Structure['lattice'] => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

describe('displacements (S-186)', () => {
  const ref: Structure = {
    lattice: cubic(4),
    species: ['Na', 'Cl'],
    frac: [
      [0, 0, 0],
      [0.5, 0.5, 0.5],
    ],
  };

  it('gives the Cartesian shift of each atom in the current cell', () => {
    const cur: Structure = {
      ...ref,
      frac: [
        [0.025, 0, 0],
        [0.5, 0.5, 0.45],
      ],
    };
    const r = displacements(ref, cur);
    expect(r.rows[0]!.d[0]).toBeCloseTo(0.1, 12);
    expect(r.rows[1]!.d[2]).toBeCloseTo(-0.2, 12);
    expect(r.maxLen).toBeCloseTo(0.2, 12);
    expect(r.meanLen).toBeCloseTo(0.15, 12);
    expect(r.rmsLen).toBeCloseTo(Math.sqrt((0.01 + 0.04) / 2), 12);
    expect(r.cellChange).toBe(0);
  });

  it('takes an atom that crossed the cell edge to its nearest image', () => {
    const cur: Structure = {
      ...ref,
      frac: [
        [0.99, 0, 0],
        [0.5, 0.5, 0.5],
      ],
    };
    const r = displacements(ref, cur);
    expect(r.rows[0]!.d[0]).toBeCloseTo(-0.04, 12);
  });

  it('does not count a uniform strain of the cell as a displacement', () => {
    const cur: Structure = { ...ref, lattice: cubic(4.2) };
    const r = displacements(ref, cur);
    expect(r.maxLen).toBe(0);
    expect(r.cellChange).toBeCloseTo(0.2, 12);
  });

  it('refuses structures that do not match atom for atom', () => {
    expect(() => displacements(ref, { ...ref, species: ['Na'], frac: [[0, 0, 0]] })).toThrow(/one to one/);
    expect(() => displacements(ref, { ...ref, species: ['Cl', 'Na'] })).toThrow(/same order/);
  });
});
