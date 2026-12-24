// The performance scene shows the numbers of the work-split library for each state.
import { describe, expect, it } from 'vitest';
import { splitWork, toySpeedup } from '../../physics/workSplit';
import { withDefaults } from '../types';
import { CORES_PER_NODE, PERF_SYSTEMS, scenes, tiling, workInput, type Tile } from './m07b';

const def = scenes['m07b-parallel']!;

describe('m07b-parallel', () => {
  it('the default state is the worked example of the topic: 3.20 GB of wavefunctions', () => {
    expect(PERF_SYSTEMS.page).toMatchObject({ npw: 20000, nbands: 500, nk: 10, nspin: 2 });
    const f = def.build(withDefaults(def));
    expect(f.describe).toMatch(/3\.20 GB in all/);
  });

  it('draws one tile per k-point, band group and NCORE slice on every face of the block', () => {
    const p = { ...withDefaults(def), system: 'bulk', nodes: 2, kpar: '4', ncore: '2' };
    const l = splitWork(workInput(p));
    const f = def.build(p);
    const tilesOf = (g: string) =>
      f.layers
        .filter((x) => x.group === g && x.kind === 'mesh')
        .reduce((a, x) => a + (x as { indices: number[] }).indices.length / 6, 0);
    expect(l.npar).toBe(4);
    // two faces of each kind: bands by k-points, k-points by slices, bands by slices
    expect(tilesOf('blocks') + tilesOf('rank0')).toBe(2 * (l.npar * 56 + 56 * 2 + l.npar * 2));
    expect(f.layers.filter((x) => x.group === 'blocks').length).toBe(4);
  });

  it('tiles and cuts cover the block exactly once and face outwards', () => {
    const area = (t: Tile) => {
      const [a, b] = [t.u, t.v].map((q) => q.map((x, i) => x - t.o[i]!)) as [number[], number[]];
      return [0, 1, 2].map((i) => a[(i + 1) % 3]! * b[(i + 2) % 3]! - a[(i + 2) % 3]! * b[(i + 1) % 3]!);
    };
    const { tiles, cuts, bundle } = tiling(4, [0, 1, 0, 1], 2);
    expect(bundle).toBe(1);
    const max = [0, 1, 2].map((i) => Math.max(...tiles.map((t) => Math.max(t.o[i]!, t.u[i]!, t.v[i]!))));
    for (const t of tiles) {
      const n = area(t);
      const k = n.findIndex((x) => Math.abs(x) > 1e-9);
      expect(Math.sign(n[k]!)).toBe(t.o[k]! > max[k]! / 2 ? 1 : -1);
    }
    const sum = (ts: readonly Tile[]) => ts.reduce((s, t) => s + Math.hypot(...area(t)), 0);
    const [x, y, z] = max as [number, number, number];
    const whole = 2 * (x * y + y * z + z * x);
    expect(sum(tiles)).toBeLessThan(whole);
    // cuts cross each other, so together they may count a crossing twice, never leave a hole
    expect(sum(tiles) + sum(cuts)).toBeGreaterThanOrEqual(whole - 1e-9);
    expect(sum(tiles) + sum(cuts)).toBeLessThan(whole * 1.01);
  });

  it('many band groups are drawn in bundles, and the text says so', () => {
    const f = def.build({ ...withDefaults(def), system: 'bulk', nodes: 8, kpar: '1', ncore: '1' });
    expect(f.describe).toMatch(/Each column drawn stands for 8 band groups/);
  });

  it('shows the NBANDS rounding when there are more band groups than bands', () => {
    const p = { ...withDefaults(def), system: 'bulk', nodes: 8, kpar: '1', ncore: '1' };
    expect(workInput(p).ranks).toBe(8 * CORES_PER_NODE);
    const f = def.build(p);
    expect(f.describe).toMatch(/rounded up from 32 to 128/);
    expect(f.layers.some((x) => x.group === 'padding')).toBe(true);
  });

  it('readouts carry the toy speed-up of the library', () => {
    const p = { ...withDefaults(def), nodes: 2, kpar: '2', serial: 0.1 };
    const w = workInput(p);
    const t = toySpeedup(w, splitWork(w), 0.1);
    const f = def.build(p);
    expect(f.readouts!.at(-1)!.value).toBe(`${t.speedup.toFixed(1)} x, ${(t.efficiency * 100).toFixed(0)} %`);
  });

  it('an impossible layout is reported, not drawn', () => {
    const f = def.build({ ...withDefaults(def), nodes: 1, kpar: '8', ncore: '4' });
    expect(f.describe).toMatch(/not valid/);
    expect(f.layers.some((x) => x.group === 'blocks')).toBe(false);
  });
});
