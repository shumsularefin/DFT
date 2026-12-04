// @source S-050 (Madelung constants referred to the nearest-neighbour distance: NaCl 1.747565, CsCl 1.762675,
// zinc blende 1.6381), S-068 (erfc(1) = 0.1572992)
import { describe, expect, it } from 'vitest';
import { erfc, ewaldEnergy, madelungConstant } from './ewald';
import type { Mat3, Vec3 } from './types';

const cubic = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

describe('erfc', () => {
  it('matches tabulated values', () => {
    expect(erfc(0)).toBeCloseTo(1, 7);
    expect(erfc(1)).toBeCloseTo(0.1572992, 6);
    expect(erfc(-1)).toBeCloseTo(1.8427008, 6);
  });
});

describe('Ewald sum and Madelung constants', () => {
  it('rock salt: alpha = 1.747565', () => {
    const frac: Vec3[] = [
      [0, 0, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
      [0.5, 0.5, 0.5],
      [0.5, 0, 0],
      [0, 0.5, 0],
      [0, 0, 0.5],
    ];
    const q = [1, 1, 1, 1, -1, -1, -1, -1];
    const e = ewaldEnergy(cubic(5.64), frac, q);
    expect(madelungConstant(cubic(5.64), frac, q, e.energy)).toBeCloseTo(1.747565, 5);
    expect(e.background).toBe(0);
    expect(e.perAtom.reduce((a, b) => a + b, 0)).toBeCloseTo(e.energy, 8);
  });
  it('CsCl: alpha = 1.762675, and the same with charges +-2', () => {
    const frac: Vec3[] = [
      [0, 0, 0],
      [0.5, 0.5, 0.5],
    ];
    const e1 = ewaldEnergy(cubic(4.12), frac, [1, -1]);
    expect(madelungConstant(cubic(4.12), frac, [1, -1], e1.energy)).toBeCloseTo(1.762675, 5);
    const e2 = ewaldEnergy(cubic(4.12), frac, [2, -2]);
    expect(e2.energy).toBeCloseTo(4 * e1.energy, 6);
    expect(madelungConstant(cubic(4.12), frac, [2, -2], e2.energy)).toBeCloseTo(1.762675, 5);
  });
  it('zinc blende: alpha = 1.6381', () => {
    const fcc: Vec3[] = [
      [0, 0, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.5, 0.5, 0],
    ];
    const frac: Vec3[] = [...fcc, ...fcc.map((f) => f.map((x) => x + 0.25) as unknown as Vec3)];
    const q = [2, 2, 2, 2, -2, -2, -2, -2];
    const e = ewaldEnergy(cubic(5.41), frac, q);
    expect(madelungConstant(cubic(5.41), frac, q, e.energy)).toBeCloseTo(1.6381, 4);
  });
  // erfc is good to about 1e-7 relative, so energies agree to about 1e-5 eV
  it('does not depend on the cell chosen: a 2 x 1 x 1 supercell of CsCl has twice the energy', () => {
    const e1 = ewaldEnergy(
      cubic(4.12),
      [
        [0, 0, 0],
        [0.5, 0.5, 0.5],
      ],
      [1, -1],
    );
    const L: Mat3 = [
      [8.24, 0, 0],
      [0, 4.12, 0],
      [0, 0, 4.12],
    ];
    const e2 = ewaldEnergy(
      L,
      [
        [0, 0, 0],
        [0.25, 0.5, 0.5],
        [0.5, 0, 0],
        [0.75, 0.5, 0.5],
      ],
      [1, -1, 1, -1],
    );
    expect(e2.energy).toBeCloseTo(2 * e1.energy, 4);
  });
  it('reports a charged cell and gives no Madelung constant for it', () => {
    const e = ewaldEnergy(cubic(4), [[0, 0, 0]], [1]);
    expect(e.netCharge).toBe(1);
    expect(e.background).toBeLessThan(0);
    expect(madelungConstant(cubic(4), [[0, 0, 0]], [1], e.energy)).toBeNull();
  });
});
