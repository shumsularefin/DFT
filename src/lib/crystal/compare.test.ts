import { describe, expect, it } from 'vitest';

import { displacements, wignerSeitz } from './compare';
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

describe('Wigner-Seitz defect analysis (S-186)', () => {
  const fcc: Structure = {
    lattice: cubic(3.6),
    species: ['Cu', 'Cu', 'Cu', 'Cu'],
    frac: [
      [0, 0, 0],
      [0.5, 0.5, 0],
      [0.5, 0, 0.5],
      [0, 0.5, 0.5],
    ],
  };

  it('a perfect crystal, also strained, has no defects', () => {
    const w = wignerSeitz(fcc, { ...fcc, lattice: cubic(3.7) });
    expect(w.vacancies).toEqual([]);
    expect(w.interstitials).toEqual([]);
    expect(w.antisites).toEqual([]);
    expect(w.occupancy).toEqual([1, 1, 1, 1]);
  });

  it('a missing atom is a vacancy, an added one an interstitial, a moved one both (a Frenkel pair)', () => {
    expect(
      wignerSeitz(fcc, { ...fcc, species: fcc.species.slice(1), frac: fcc.frac.slice(1) }).vacancies,
    ).toEqual([0]);
    // an extra atom near site 1, off the octahedral hole so the nearest site is clear
    const extra = wignerSeitz(fcc, {
      ...fcc,
      species: [...fcc.species, 'Cu'],
      frac: [...fcc.frac, [0.5, 0.4, 0.1]],
    });
    expect(extra.interstitials).toEqual([4]);
    expect(extra.occupancy[1]).toBe(2);
    const moved = wignerSeitz(fcc, { ...fcc, frac: [[0.5, 0.4, 0.1], ...fcc.frac.slice(1)] });
    expect(moved.vacancies).toEqual([0]);
    expect(moved.interstitials).toEqual([1]);
  });

  it('two swapped elements are two antisites', () => {
    const ref: Structure = { ...fcc, species: ['Cu', 'Cu', 'Au', 'Au'] };
    const w = wignerSeitz(ref, { ...fcc, species: ['Au', 'Cu', 'Cu', 'Au'] });
    expect(w.antisites).toEqual([0, 2]);
    expect(w.vacancies).toEqual([]);
  });
});
