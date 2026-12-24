// Shared drawing helpers of the scenes (M18): cut landscapes, draped paths, colour maps by meaning, context groups.
import { describe, expect, it } from 'vitest';
import { basinLayers, drape } from './kit';
import { colormap } from './palette3d';
import { shownGroups } from './stageView';

describe('basinLayers', () => {
  const f = (x: number, y: number) => x * x + y * y;
  it('keeps the surface below the cap and ends it on a rim at the cap', () => {
    const [mesh, rim] = basinLayers(f, [-2, 2], [-2, 2], 40, 1);
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y, z] = mesh.positions.slice(i, i + 3) as [number, number, number];
      expect(z).toBeLessThanOrEqual(1 + 1e-9);
      // a point of the grid is exact; one on a cut edge lies between two grid points (step 0.1)
      expect(Math.abs(z - f(x, y))).toBeLessThan(0.0051);
    }
    expect(rim.segments.length).toBeGreaterThan(20);
    for (const s of rim.segments)
      for (const p of s) {
        expect(p[2]).toBeCloseTo(1, 9);
        expect(Math.hypot(p[0], p[1])).toBeCloseTo(1, 1);
      }
  });
  it('scales the drawn height but colours by the value', () => {
    const [mesh] = basinLayers(f, [-2, 2], [-2, 2], 20, 1, { zScale: 0.5 });
    expect(Math.max(...mesh.positions.filter((_, i) => i % 3 === 2))).toBeCloseTo(0.5, 9);
    expect(Math.max(...mesh.values!)).toBeCloseTo(1, 9);
  });
});

describe('drape', () => {
  it('lays every piece of the path on the surface and keeps its corners', () => {
    const z = (x: number, y: number) => x * y;
    const out = drape(
      [
        [0, 1, 1],
        [2, 1, 2],
        [2, 3, 6],
      ],
      z,
      4,
    );
    expect(out).toHaveLength(9);
    for (const p of out.slice(1)) expect(p[2]).toBeCloseTo(z(p[0], p[1]), 12);
    expect(out[4]!.slice(0, 2)).toEqual([2, 1]);
    expect(out[8]!.slice(0, 2)).toEqual([2, 3]);
  });
});

describe('colour maps by meaning', () => {
  const light = (c: Float32Array, i: number) => c[3 * i]! + c[3 * i + 1]! + c[3 * i + 2]!;
  it('density and amount deepen with the value, energy is deepest at its lowest', () => {
    for (const kind of ['density', 'amount'] as const) {
      const c = colormap([0, 0.5, 1], kind);
      expect(light(c, 0)).toBeGreaterThan(light(c, 1));
      expect(light(c, 1)).toBeGreaterThan(light(c, 2));
    }
    const e = colormap([0, 0.5, 1], 'energy');
    expect(light(e, 0)).toBeLessThan(light(e, 1));
    expect(light(e, 1)).toBeLessThan(light(e, 2));
  });
});

describe('shownGroups', () => {
  it('adds the context of the scene to the listed groups, once, and shows all when none is listed', () => {
    expect(shownGroups({ context: ['cell'] }, ['a', 'cell'])).toEqual(['a', 'cell']);
    expect(shownGroups({ context: ['cell'] }, ['a'])).toEqual(['a', 'cell']);
    expect(shownGroups({ context: ['cell'] }, undefined)).toBeNull();
  });
});
