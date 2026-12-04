import { describe, expect, it } from 'vitest';

import { distortion, polyhedronOf, type Polyhedron } from './distortion';
import type { Structure, Vec3 } from './types';

const poly = (vs: Vec3[]): Polyhedron => ({
  centre: 0,
  ligands: vs.map((v, j) => ({ j, v, len: Math.hypot(...v) })),
});
const deg = (c: number) => (Math.acos(c) * 180) / Math.PI;

describe('polyhedron distortion (S-188, S-189)', () => {
  it('a regular octahedron: no distortion, volume 4/3 r^3', () => {
    const r = 2;
    const d = distortion(
      poly([
        [r, 0, 0],
        [-r, 0, 0],
        [0, r, 0],
        [0, -r, 0],
        [0, 0, r],
        [0, 0, -r],
      ]),
    );
    expect(d.n).toBe(6);
    expect(d.volume).toBeCloseTo((4 / 3) * r ** 3, 12);
    expect(d.elongation).toBeCloseTo(1, 12);
    expect(d.angleVariance).toBeCloseTo(0, 12);
    expect(d.baur).toBeCloseTo(0, 12);
  });

  it('an octahedron stretched along z: elongation (4a^2 + 2c^2) / (6 (a^2 c)^(2/3)), right angles kept', () => {
    const a = 2;
    const c = 2.4;
    const d = distortion(
      poly([
        [a, 0, 0],
        [-a, 0, 0],
        [0, a, 0],
        [0, -a, 0],
        [0, 0, c],
        [0, 0, -c],
      ]),
    );
    expect(d.volume).toBeCloseTo((4 / 3) * a * a * c, 12);
    expect(d.elongation).toBeCloseTo((4 * a * a + 2 * c * c) / (6 * Math.cbrt(a * a * c) ** 2), 12);
    expect(d.angleVariance).toBeCloseTo(0, 12);
    // mean (4a + 2c)/6; Baur's index is the mean |l - mean| over the mean
    const m = (4 * a + 2 * c) / 6;
    expect(d.baur).toBeCloseTo((4 * Math.abs(a - m) + 2 * Math.abs(c - m)) / 6 / m, 12);
  });

  it('a regular tetrahedron has elongation 1; a flattened one has the bond-angle variance of its two angles', () => {
    const tet = (s: number) =>
      distortion(
        poly([
          [1, 1, s],
          [-1, -1, s],
          [1, -1, -s],
          [-1, 1, -s],
        ]),
      );
    const reg = tet(1);
    expect(reg.elongation).toBeCloseTo(1, 12);
    expect(reg.angleVariance).toBeCloseTo(0, 12);
    const s = 0.8;
    const t0 = deg(-1 / 3);
    // two edges (1-2, 3-4) at cos = (s^2 - 2)/(s^2 + 2), four at cos = -s^2/(s^2 + 2)
    const ta = deg((s * s - 2) / (s * s + 2));
    const tb = deg(-(s * s) / (s * s + 2));
    expect(tet(s).angleVariance).toBeCloseTo((2 * (ta - t0) ** 2 + 4 * (tb - t0) ** 2) / 5, 10);
    expect(tet(s).volume).toBeCloseTo((8 * s) / 3, 12);
  });

  it('finds the six O around Ni in rock salt NiO, over periodic images', () => {
    const s: Structure = {
      lattice: [
        [4.18, 0, 0],
        [0, 4.18, 0],
        [0, 0, 4.18],
      ],
      species: ['Ni', 'Ni', 'Ni', 'Ni', 'O', 'O', 'O', 'O'],
      frac: [
        [0, 0, 0],
        [0.5, 0.5, 0],
        [0.5, 0, 0.5],
        [0, 0.5, 0.5],
        [0.5, 0, 0],
        [0, 0.5, 0],
        [0, 0, 0.5],
        [0.5, 0.5, 0.5],
      ],
    };
    const p = polyhedronOf(s, 0, 0.2, 'O');
    expect(p.ligands).toHaveLength(6);
    expect(p.ligands[0]!.len).toBeCloseTo(2.09, 12);
    expect(distortion(p).elongation).toBeCloseTo(1, 12);
  });
});
