// @source S-183 (least-squares plane), S-036 (cubic (111) normal along [111]; d_111 = a / sqrt 3)
// Reference values are closed forms: points on a plane give zero deviation; the four points (+-1, 0, h), (0, +-1, -h)
// have the centroid at the origin, a diagonal scatter matrix diag(2, 2, 4h^2), so the plane is z = 0 and every point
// lies h from it.
import { describe, expect, it } from 'vitest';
import { bestFitPlane, millerOfNormal, planePatch, symmetricEigen3 } from './planeFit';
import type { Mat3, Vec3 } from './types';

describe('symmetric 3x3 eigenvalues', () => {
  it('diagonalises a matrix with known eigenvalues 1, 2 and 4', () => {
    // [[3, 1, 0], [1, 3, 0], [0, 0, 1]]: 2 along (1, -1, 0), 4 along (1, 1, 0), 1 along z
    const e = symmetricEigen3([
      [3, 1, 0],
      [1, 3, 0],
      [0, 0, 1],
    ]);
    expect(e.values[0]).toBeCloseTo(1, 12);
    expect(e.values[1]).toBeCloseTo(2, 12);
    expect(e.values[2]).toBeCloseTo(4, 12);
    expect(Math.abs(e.vectors[0][2])).toBeCloseTo(1, 12);
    expect(Math.abs(e.vectors[2][0] + e.vectors[2][1]) / Math.SQRT2).toBeCloseTo(1, 12);
  });
});

describe('best plane through atoms', () => {
  it('finds z = 2 through points on it, with no deviation', () => {
    const f = bestFitPlane([
      [0, 0, 2],
      [3, 0, 2],
      [0, 5, 2],
      [1, 1, 2],
    ]);
    expect(f.normal[2]).toBeCloseTo(1, 12);
    expect(f.offset).toBeCloseTo(2, 12);
    expect(f.rms).toBeCloseTo(0, 12);
  });

  it('gives the RMS distance h for the points (+-1, 0, h), (0, +-1, -h)', () => {
    const h = 0.1;
    const f = bestFitPlane([
      [1, 0, h],
      [-1, 0, h],
      [0, 1, -h],
      [0, -1, -h],
    ]);
    expect(Math.abs(f.normal[2])).toBeCloseTo(1, 12);
    expect(f.rms).toBeCloseTo(h, 12);
    expect(f.maxDev).toBeCloseTo(h, 12);
  });

  it('refuses fewer than three atoms or atoms on one line', () => {
    expect(() =>
      bestFitPlane([
        [0, 0, 0],
        [1, 0, 0],
      ]),
    ).toThrow();
    expect(() =>
      bestFitPlane([
        [0, 0, 0],
        [1, 1, 1],
        [2, 2, 2],
      ]),
    ).toThrow(/one line/);
  });

  it('finds (111) of a cubic cell through the three face-diagonal corners, a / sqrt 3 from the origin', () => {
    const a = 4;
    const L: Mat3 = [
      [a, 0, 0],
      [0, a, 0],
      [0, 0, a],
    ];
    const pts: Vec3[] = [
      [a, 0, 0],
      [0, a, 0],
      [0, 0, a],
    ];
    const f = bestFitPlane(pts);
    expect(f.offset).toBeCloseTo(a / Math.sqrt(3), 12);
    const m = millerOfNormal(L, f.normal);
    expect(m.hkl).toEqual([1, 1, 1]);
    expect(m.angleDeg).toBeCloseTo(0, 6);
    expect(planePatch(f, pts, 0.5)).toHaveLength(4);
  });

  it('names a hexagonal basal plane (001) and a prism plane (100)', () => {
    const L: Mat3 = [
      [3, 0, 0],
      [-1.5, 1.5 * Math.sqrt(3), 0],
      [0, 0, 5],
    ];
    expect(millerOfNormal(L, [0, 0, 1]).hkl).toEqual([0, 0, 1]);
    // the (100) normal is along b1, perpendicular to a2 and c: in the a1 direction rotated by 30 degrees
    expect(millerOfNormal(L, [Math.sqrt(3) / 2, 0.5, 0]).hkl).toEqual([1, 0, 0]);
  });
});
