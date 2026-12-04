import { describe, expect, it } from 'vitest';

import { cnaAll, localStructure } from './cna';
import type { Structure, Vec3 } from './types';

const cube = (a: number) =>
  [
    [a, 0, 0],
    [0, a, 0],
    [0, 0, a],
  ] as const;

describe('adaptive common neighbour analysis (S-191, S-192)', () => {
  it('fcc copper, bcc iron and ideal hcp magnesium are recognised, also strained a little', () => {
    const fcc: Structure = {
      lattice: cube(3.61),
      species: ['Cu', 'Cu', 'Cu', 'Cu'],
      frac: [
        [0, 0, 0],
        [0.5, 0.5, 0],
        [0.5, 0, 0.5],
        [0, 0.5, 0.5],
      ],
    };
    expect(cnaAll(fcc).counts.FCC).toBe(4);
    const bcc: Structure = {
      lattice: cube(2.87),
      species: ['Fe', 'Fe'],
      frac: [
        [0, 0, 0],
        [0.5, 0.5, 0.5],
      ],
    };
    expect(cnaAll(bcc).counts.BCC).toBe(2);
    const a = 3.2;
    const hcp: Structure = {
      lattice: [
        [a, 0, 0],
        [-a / 2, (a * Math.sqrt(3)) / 2, 0],
        [0, 0, a * Math.sqrt(8 / 3)],
      ],
      species: ['Mg', 'Mg'],
      frac: [
        [1 / 3, 2 / 3, 0.25],
        [2 / 3, 1 / 3, 0.75],
      ],
    };
    expect(cnaAll(hcp).counts.HCP).toBe(2);
    // a 1% shift of one atom keeps the type (the cutoff adapts)
    expect(localStructure({ ...fcc, frac: [[0.01, 0, 0], ...fcc.frac.slice(1)] }, 1)).toBe('FCC');
  });

  it('simple cubic and diamond are neither', () => {
    const sc: Structure = { lattice: cube(2.5), species: ['Po'], frac: [[0, 0, 0]] };
    expect(localStructure(sc, 0)).toBe('Other');
    const d: Structure = {
      lattice: cube(5.43),
      species: Array(8).fill('Si') as string[],
      frac: [
        [0, 0, 0],
        [0.5, 0.5, 0],
        [0.5, 0, 0.5],
        [0, 0.5, 0.5],
        [0.25, 0.25, 0.25],
        [0.75, 0.75, 0.25],
        [0.75, 0.25, 0.75],
        [0.25, 0.75, 0.75],
      ],
    };
    expect(cnaAll(d).counts.Other).toBe(8);
  });

  it('the centre of a 13-atom icosahedron is icosahedral', () => {
    // the 12 vertices (0, +-1, +-phi) and cyclic, radius sqrt(1 + phi^2); in a large box
    const phi = (1 + Math.sqrt(5)) / 2;
    const v: Vec3[] = [[0, 0, 0]];
    for (const s1 of [-1, 1])
      for (const s2 of [-1, 1]) {
        v.push([0, s1, s2 * phi]);
        v.push([s1, s2 * phi, 0]);
        v.push([s2 * phi, 0, s1]);
      }
    const box = 30;
    const s: Structure = {
      lattice: cube(box),
      species: Array(13).fill('Ar') as string[],
      frac: v.map((x) => x.map((c) => 0.5 + (1.5 * c) / box) as unknown as Vec3),
    };
    expect(localStructure(s, 0)).toBe('ICO');
    expect(localStructure(s, 1)).toBe('Other');
  });

  it.todo('Q-085: the adaptive cutoffs and per-atom types match OVITO on heated fcc and bcc supercells');
});
