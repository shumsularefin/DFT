import { describe, expect, it } from 'vitest';

import { eigenSym3, ellipsoid, probabilityScale, symopRotation, uCartesian, uFromB, type Sym6 } from './adp';
import type { Mat3 } from './types';

const near = (a: Mat3, b: Mat3, d = 12) =>
  a.forEach((r, i) => r.forEach((x, j) => expect(x).toBeCloseTo(b[i]![j]!, d)));

describe('displacement parameters (S-195, S-196, S-197)', () => {
  it('orthogonal cells: U_cart is the diagonal of U_cif whatever the edges', () => {
    const L: Mat3 = [
      [3, 0, 0],
      [0, 5, 0],
      [0, 0, 7],
    ];
    near(uCartesian(L, [0.01, 0.02, 0.03, 0, 0, 0]), [
      [0.01, 0, 0],
      [0, 0.02, 0],
      [0, 0, 0.03],
    ]);
  });

  it('hexagonal: U11 = U22 = U33 = u and U12 = u/2 (gamma* = 60 deg) is isotropic, U_cart = u 1', () => {
    const a = 3.2;
    const L: Mat3 = [
      [a, 0, 0],
      [-a / 2, (a * Math.sqrt(3)) / 2, 0],
      [0, 0, 5.2],
    ];
    const u = 0.012;
    near(uCartesian(L, [u, u, u, u / 2, 0, 0]), [
      [u, 0, 0],
      [0, u, 0],
      [0, 0, u],
    ]);
  });

  it('an operation carries the ellipsoid: a fourfold turn swaps U11 and U22', () => {
    const L: Mat3 = [
      [4, 0, 0],
      [0, 4, 0],
      [0, 0, 6],
    ];
    const u: Sym6 = [0.01, 0.02, 0.03, 0, 0, 0];
    const R = symopRotation('-y, x, z+1/2');
    expect(R).toEqual([
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ]);
    near(uCartesian(L, u, R), [
      [0.02, 0, 0],
      [0, 0.01, 0],
      [0, 0, 0.03],
    ]);
    expect(symopRotation('x-y,x,-z')).toEqual([
      [1, -1, 0],
      [1, 0, 0],
      [0, 0, -1],
    ]);
  });

  it('B = 8 pi^2 U', () => {
    expect(uFromB(8 * Math.PI * Math.PI * 0.01)).toBeCloseTo(0.01, 15);
  });

  it('ORTEP probability scales: 1.5382 at 50%, 2.5003 at 90%, 3.3682 at 99%', () => {
    expect(probabilityScale(0.5)).toBeCloseTo(1.5382, 4);
    expect(probabilityScale(0.9)).toBeCloseTo(2.5003, 4);
    expect(probabilityScale(0.99)).toBeCloseTo(3.3682, 4);
  });

  it('eigenvalues of a rotated diagonal matrix, and semi-axes c sqrt(lambda); not positive definite gives null', () => {
    const c = Math.cos(0.3);
    const s = Math.sin(0.3);
    const Q: Mat3 = [
      [c, -s, 0],
      [s, c, 0],
      [0, 0, 1],
    ];
    const D = [0.04, 0.01, 0.09];
    const M = [0, 1, 2].map((i) =>
      [0, 1, 2].map(
        (j) => Q[i]![0]! * D[0]! * Q[j]![0]! + Q[i]![1]! * D[1]! * Q[j]![1]! + Q[i]![2]! * D[2]! * Q[j]![2]!,
      ),
    ) as unknown as Mat3;
    const e = eigenSym3(M);
    expect(e.values[0]).toBeCloseTo(0.01, 14);
    expect(e.values[1]).toBeCloseTo(0.04, 14);
    expect(e.values[2]).toBeCloseTo(0.09, 14);
    expect(Math.abs(e.vectors[1][0] * c + e.vectors[1][1] * s)).toBeCloseTo(1, 12);
    const el = ellipsoid(M, 0.5)!;
    expect(el.radii[2]).toBeCloseTo(1.5381722545 * 0.3, 8);
    expect(
      ellipsoid([
        [0.01, 0, 0],
        [0, -0.001, 0],
        [0, 0, 0.01],
      ]),
    ).toBeNull();
  });
});
