import { describe, expect, it } from 'vitest';
import {
  centroid,
  clashes,
  defaultBondLength,
  mirrorThrough,
  openDirection,
  placeBonded,
  rotateAbout,
  snapFrac,
  translate,
} from './buildOps';
import type { Mat3, Vec3 } from './types';

const close = (a: readonly number[], b: readonly number[], digits = 12) =>
  a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, digits));

describe('Builder editing geometry (D-176)', () => {
  it('rotates a quarter turn about z by the right-hand rule', () => {
    const [p] = rotateAbout([[1, 0, 0]], [0, 0, 0], [0, 0, 2], 90);
    close(p!, [0, 1, 0]);
  });
  it('rotates about an axis through the centroid, which stays put', () => {
    const pts: Vec3[] = [
      [1, 0, 0],
      [3, 0, 0],
    ];
    const c = centroid(pts);
    close(c, [2, 0, 0]);
    const r = rotateAbout(pts, c, [0, 1, 0], 180);
    close(r[0]!, [3, 0, 0]);
    close(r[1]!, [1, 0, 0]);
    close(centroid(r), c);
  });
  it('a full turn and two mirrors give the start back', () => {
    const p: Vec3[] = [[0.3, -1.2, 2.5]];
    close(rotateAbout(p, [1, 1, 1], [1, 2, 3], 360)[0]!, p[0]!);
    const m = mirrorThrough(mirrorThrough(p, [0, 0, 1], [0, 1, 1]), [0, 0, 1], [0, 1, 1]);
    close(m[0]!, p[0]!);
  });
  it('mirrors through the plane z = 1', () => {
    close(mirrorThrough([[2, 3, 4]], [0, 0, 1], [0, 0, 5])[0]!, [2, 3, -2]);
  });
  it('translates', () => {
    close(translate([[1, 1, 1]], [0.5, 0, -1])[0]!, [1.5, 1, 0]);
  });
  it('snaps fractional coordinates to a grid and keeps them in the cell', () => {
    close(snapFrac([0.249, 0.51, 0.999999], 4), [0.25, 0.5, 0]);
    close(snapFrac([0.3333, -0.17, 1.4], 12), [4 / 12, 10 / 12, 5 / 12]);
    expect(() => snapFrac([0, 0, 0], 0)).toThrow();
  });
  it('default bond length is the sum of Cordero covalent radii (S-021: C 0.76, O 0.66, Si 1.11)', () => {
    expect(defaultBondLength('C', 'O')).toBeCloseTo(1.42, 12);
    expect(defaultBondLength('Si', 'O')).toBeCloseTo(1.77, 12);
    expect(defaultBondLength('C', 'Xx')).toBeNull();
  });
  it('places an atom at a distance along a direction', () => {
    close(placeBonded([1, 1, 1], [0, 0, 3], 1.5), [1, 1, 2.5]);
    expect(() => placeBonded([0, 0, 0], [0, 0, 0], 1)).toThrow();
    expect(() => placeBonded([0, 0, 0], [1, 0, 0], 0)).toThrow();
  });
  it('points a new bond away from the existing neighbours', () => {
    close(openDirection([0, 0, 0], [[1, 0, 0]]), [-1, 0, 0]);
    close(
      openDirection(
        [0, 0, 0],
        [
          [1, 0, 0],
          [-1, 0, 0],
        ],
        [0, 2, 0],
      ),
      [0, 1, 0],
    );
    close(openDirection([0, 0, 0], []), [0, 0, 1]);
  });
  it('finds overlaps through the periodic boundary', () => {
    const L: Mat3 = [
      [4, 0, 0],
      [0, 4, 0],
      [0, 0, 4],
    ];
    const hits = clashes(
      [[0.98, 0, 0]],
      [
        [0.02, 0, 0],
        [0.5, 0.5, 0.5],
      ],
      L,
      0.5,
    );
    expect(hits).toHaveLength(1);
    expect(hits[0]!.other).toBe(0);
    expect(hits[0]!.distance).toBeCloseTo(0.16, 12);
  });
});
