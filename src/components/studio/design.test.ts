import { describe, expect, it } from 'vitest';
import type { Mat3, Vec3 } from '../../lib/crystal/types';
import { dSpacing, dope, planePolygons, rattle, rng, strainLattice } from './design';

const cubic = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

describe('design tools (D-129)', () => {
  it('d-spacing of a cubic cell is a / sqrt(h^2 + k^2 + l^2) (S-050)', () => {
    expect(dSpacing(cubic(4), [1, 0, 0])).toBeCloseTo(4, 12);
    expect(dSpacing(cubic(4), [1, 1, 0])).toBeCloseTo(4 / Math.SQRT2, 12);
    expect(dSpacing(cubic(4), [1, 1, 1])).toBeCloseTo(4 / Math.sqrt(3), 12);
    expect(dSpacing(cubic(4), [2, 0, 0])).toBeCloseTo(2, 12);
  });

  it('d-spacing of a hexagonal cell follows 1/d^2 = 4(h^2 + hk + k^2)/(3a^2) + l^2/c^2 (S-050)', () => {
    const a = 3.2;
    const c = 5.1;
    const L: Mat3 = [
      [a, 0, 0],
      [-a / 2, (a * Math.sqrt(3)) / 2, 0],
      [0, 0, c],
    ];
    for (const [h, k, l] of [
      [1, 0, 0],
      [1, 1, 0],
      [1, 0, 1],
      [0, 0, 2],
    ] as Vec3[]) {
      const inv = (4 * (h * h + h * k + k * k)) / (3 * a * a) + (l * l) / (c * c);
      expect(dSpacing(L, [h, k, l])).toBeCloseTo(1 / Math.sqrt(inv), 10);
    }
  });

  it('(111) planes cut a cube in two triangles; (100) in squares; (222) has the mid-cell hexagon', () => {
    const p = planePolygons([1, 1, 1]);
    expect(p.map((x) => x.n)).toEqual([1, 2]);
    expect(p.map((x) => x.corners.length)).toEqual([3, 3]);
    const q = planePolygons([1, 0, 0]);
    expect(q.map((x) => [x.n, x.corners.length])).toEqual([
      [0, 4],
      [1, 4],
    ]);
    // 2x + 2y + 2z = n for n = 1..5: x + y + z = 0.5, 1, 1.5 (the hexagon through the centre), 2, 2.5
    expect(planePolygons([2, 2, 2]).map((x) => x.corners.length)).toEqual([3, 3, 6, 3, 3]);
  });

  it('strain scales each vector and keeps the angles', () => {
    const L = strainLattice(cubic(4), [1, -2, 0]);
    expect(L[0][0]).toBeCloseTo(4.04, 12);
    expect(L[1][1]).toBeCloseTo(3.92, 12);
    expect(L[2][2]).toBeCloseTo(4, 12);
  });

  it('doping changes exactly the requested number of host sites, the same for the same seed', () => {
    const sp = ['La', 'La', 'La', 'La', 'Mn', 'Mn', 'Mn', 'Mn'];
    const a = dope(sp, 'La', 'Sr', 1, 7);
    const b = dope(sp, 'La', 'Sr', 1, 7);
    expect(a).toEqual(b);
    expect(a.species.filter((x) => x === 'Sr')).toHaveLength(1);
    expect(a.species.slice(4)).toEqual(['Mn', 'Mn', 'Mn', 'Mn']);
    expect(() => dope(sp, 'La', 'Sr', 5, 1)).toThrow(/between 1 and 4/);
    expect(() => dope(sp, 'Ba', 'Sr', 1, 1)).toThrow(/No Ba/);
  });

  it('rattle moves each atom by at most the amplitude in each Cartesian direction', () => {
    const L = cubic(5);
    const f: Vec3[] = [
      [0, 0, 0],
      [0.5, 0.5, 0.5],
    ];
    const g = rattle(f, L, 0.1, 3);
    g.forEach((p, i) =>
      p.forEach((x, k) => {
        expect(Math.abs((x - f[i]![k]!) * 5)).toBeLessThanOrEqual(0.1 + 1e-12);
      }),
    );
    expect(rattle(f, L, 0.1, 3)).toEqual(g);
    expect(() => rattle(f, L, 0, 3)).toThrow();
  });

  it('the generator is deterministic and in [0, 1)', () => {
    const r = rng(42);
    const xs = Array.from({ length: 1000 }, r);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(Array.from({ length: 5 }, rng(42))).toEqual(xs.slice(0, 5));
  });
});
