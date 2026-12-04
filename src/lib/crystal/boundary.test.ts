// @source S-036 (d_hkl of a cubic cell is a / sqrt(h^2 + k^2 + l^2); hexagonal d_001 = c)
import { describe, expect, it } from 'vitest';
import { bondSearch, distanceAlong, insideCutoff, planeSpacing, type Image } from './boundary';
import type { Mat3, Vec3 } from './types';

const cubic = (a: number): Mat3 => [
  [a, 0, 0],
  [0, a, 0],
  [0, 0, a],
];

describe('cutoff planes', () => {
  it('gives d_hkl of a cubic cell as a / sqrt(h^2 + k^2 + l^2)', () => {
    expect(planeSpacing(cubic(4), 1, 0, 0)).toBeCloseTo(4, 10);
    expect(planeSpacing(cubic(4), 1, 1, 1)).toBeCloseTo(4 / Math.sqrt(3), 10);
    expect(planeSpacing(cubic(4), 2, 0, 0)).toBeCloseTo(2, 10);
  });

  it('gives d_001 = c for a hexagonal cell', () => {
    const hex: Mat3 = [
      [3, 0, 0],
      [-1.5, 1.5 * Math.sqrt(3), 0],
      [0, 0, 5],
    ];
    expect(planeSpacing(hex, 0, 0, 1)).toBeCloseTo(5, 10);
    expect(planeSpacing(hex, 1, 0, 0)).toBeCloseTo(1.5 * Math.sqrt(3), 10);
  });

  it('measures the distance from the origin along the plane normal', () => {
    // the body centre of a cube of side 4 lies sqrt(3) * 2 from the origin along [111]
    expect(distanceAlong(cubic(4), { h: 1, k: 1, l: 1 }, [0.5, 0.5, 0.5])).toBeCloseTo(2 * Math.sqrt(3), 10);
    expect(distanceAlong(cubic(4), { h: 0, k: 0, l: 1 }, [0.3, 0.9, 0.25])).toBeCloseTo(1, 10);
    expect(() => planeSpacing(cubic(4), 0, 0, 0)).toThrow();
  });

  it('keeps the atoms on the origin side of every plane', () => {
    const planes = [{ h: 1, k: 1, l: 1, dist: 3 }];
    expect(insideCutoff(cubic(4), planes, [0.5, 0.5, 0.5])).toBe(false); // 2 sqrt 3 = 3.46 A, beyond 3 A
    expect(insideCutoff(cubic(4), planes, [0.25, 0.25, 0.25])).toBe(true); // 1.73 A
    expect(insideCutoff(cubic(4), planes, [-0.5, 0.5, 0.5])).toBe(true); // 1.15 A
    expect(insideCutoff(cubic(4), [], [9, 9, 9])).toBe(true);
  });
});

describe('bond search beyond the boundary', () => {
  // H2 in a 10 A box, split across the a face: H at x = 0.97 and x = 0.04 (0.7 A apart through the face)
  const L = cubic(10);
  const frac: Vec3[] = [
    [0.97, 0.5, 0.5],
    [0.04, 0.5, 0.5],
  ];
  const isBond = (_a: number, _b: number, d: number) => d < 1;
  const start: Image[] = [
    { i: 0, n: [0, 0, 0] },
    { i: 1, n: [0, 0, 0] },
  ];

  it('adds nothing when the search stops at the boundary', () => {
    expect(bondSearch(L, frac, start, isBond, 1, 'boundary').added).toEqual([]);
  });

  it('adds the bond partner of each atom across the face, one step', () => {
    const r = bondSearch(L, frac, start, isBond, 1, 'once');
    expect(r.added).toEqual(
      expect.arrayContaining([
        { i: 1, n: [1, 0, 0] },
        { i: 0, n: [-1, 0, 0] },
      ]),
    );
    expect(r.added).toHaveLength(2);
    expect(r.capped).toBe(false);
  });

  it('completes a molecule from one atom and stops when it is whole', () => {
    // a bent triatomic split over a corner of the cell: O at the corner, H atoms through two faces
    const tri: Vec3[] = [
      [0.01, 0.01, 0.5],
      [0.98, 0.02, 0.5],
      [0.02, 0.98, 0.5],
    ];
    const r = bondSearch(
      L,
      tri,
      [{ i: 0, n: [0, 0, 0] }],
      (a, b, d) => (a === 0 || b === 0) && d < 1,
      1,
      'molecule',
    );
    expect(r.added).toEqual(
      expect.arrayContaining([
        { i: 1, n: [-1, 0, 0] },
        { i: 2, n: [0, -1, 0] },
      ]),
    );
    expect(r.added).toHaveLength(2);
    expect(r.capped).toBe(false);
  });

  it('stops at the cap for a framework that never ends', () => {
    // simple cubic, every atom bonded to its six neighbours at 2.5 A
    const r = bondSearch(
      cubic(2.5),
      [[0, 0, 0]],
      [{ i: 0, n: [0, 0, 0] }],
      (_a, _b, d) => d < 2.6,
      2.6,
      'molecule',
      100,
    );
    expect(r.capped).toBe(true);
    expect(r.added.length).toBe(99);
    const once = bondSearch(
      cubic(2.5),
      [[0, 0, 0]],
      [{ i: 0, n: [0, 0, 0] }],
      (_a, _b, d) => d < 2.6,
      2.6,
      'once',
    );
    expect(once.added).toHaveLength(6);
  });
});
