import { describe, expect, it } from 'vitest';

import type { Mat3, Vec3 } from '../crystal/types';

import { baderPartition, voronoiPartition } from './partition';
import { cellIntegral, type Grid3 } from './volumeTools';

const L: Mat3 = [
  [4, 0, 0],
  [0, 4, 0],
  [0, 0, 4],
];
const g: Grid3 = [10, 10, 10];
const atoms: Vec3[] = [
  [0, 0, 0],
  [0.5, 0, 0],
];

/** Gaussians of height h on each atom (nearest image), sigma in Å. */
function field(h: [number, number], sigma = 0.5): Float64Array {
  const v = new Float64Array(g[0] * g[1] * g[2]);
  for (let k = 0; k < g[2]; k++)
    for (let j = 0; j < g[1]; j++)
      for (let i = 0; i < g[0]; i++) {
        let s = 0;
        atoms.forEach((a, n) => {
          const d = [i / g[0] - a[0], j / g[1] - a[1], k / g[2] - a[2]].map((x) => (x - Math.round(x)) * 4);
          s += h[n]! * Math.exp(-(d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2) / (2 * sigma * sigma));
        });
        v[i + g[0] * (j + g[1] * k)] = s;
      }
  return v;
}

describe('charge partitions on a grid (S-029, S-084)', () => {
  it('a uniform density shares out by volume (Voronoi)', () => {
    const v = new Float64Array(1000).fill(2);
    const p = voronoiPartition(v, g, L, atoms);
    // by the mirror x -> 0.5 - x each atom owns half of the 64 Å³ cell
    expect(p.volume[0]).toBeCloseTo(32, 10);
    expect(p.volume[1]).toBeCloseTo(32, 10);
    expect(p.charge[0]).toBeCloseTo(64, 10);
  });

  it('two equal atoms get half each, by either partition', () => {
    const v = field([1, 1]);
    const total = cellIntegral(v, g, L);
    for (const p of [voronoiPartition(v, g, L, atoms), baderPartition(v, g, L, atoms)]) {
      expect(p.charge[0]).toBeCloseTo(total / 2, 10);
      expect(p.charge[1]).toBeCloseTo(total / 2, 10);
    }
    const b = baderPartition(v, g, L, atoms);
    expect(b.maxima).toBe(2);
    expect(b.maxDist).toBe(0);
  });

  it('the bigger atom takes more by Bader than by Voronoi, and nothing is lost', () => {
    const v = field([3, 1], 0.6);
    const total = cellIntegral(v, g, L);
    const vor = voronoiPartition(v, g, L, atoms);
    const bad = baderPartition(v, g, L, atoms);
    expect(bad.charge[0]! + bad.charge[1]!).toBeCloseTo(total, 10);
    expect(bad.volume[0]! + bad.volume[1]!).toBeCloseTo(64, 10);
    expect(bad.charge[0]).toBeGreaterThan(vor.charge[0]!);
  });

  it('a skewed cell is shared out whole (Voronoi over the nearby images)', () => {
    const H: Mat3 = [
      [3, 0, 0],
      [-1.5, 2.598076211353316, 0],
      [0, 0, 5],
    ];
    const v = new Float64Array(1000).fill(1);
    const at: Vec3[] = [
      [1 / 3, 2 / 3, 0.25],
      [2 / 3, 1 / 3, 0.75],
    ];
    const p = voronoiPartition(v, g, H, at);
    expect(p.volume[0]! + p.volume[1]!).toBeCloseTo(3 * 2.598076211353316 * 5, 9);
    // the owner of every point agrees with a search over all images two cells around
    for (let k = 0; k < 10; k++)
      for (let j = 0; j < 10; j++)
        for (let i = 0; i < 10; i++) {
          const d2 = at.map((x) => {
            let m = Infinity;
            for (let u = -2; u <= 2; u++)
              for (let w = -2; w <= 2; w++)
                for (let z = -2; z <= 2; z++) {
                  const f = [i / 10 - x[0] + u, j / 10 - x[1] + w, k / 10 - x[2] + z];
                  const c = [0, 1, 2].map((q) => f[0]! * H[0][q]! + f[1]! * H[1][q]! + f[2]! * H[2][q]!);
                  m = Math.min(m, c[0]! ** 2 + c[1]! ** 2 + c[2]! ** 2);
                }
            return m;
          });
          // the atom it went to is a nearest one (ties may go either way)
          expect(d2[p.owner[i + 10 * (j + 10 * k)]!]!).toBeCloseTo(Math.min(...d2), 9);
        }
  });
});
